"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { inquiryTopicKeys } from "@/data/services";
import { checkPhotos, inquirySchema, isAutoReplyOn, isContactFormEnabled, type CheckedPhoto, type Inquiry } from "@/lib/contact";
import { INQUIRY_FIELDS, PREF_EMAIL, type InquiryField, type InquiryState } from "@/lib/contact-fields";
import { createSendLimiter, customerMail, staffMail } from "@/lib/contact-mail";
import { siteConfig, primaryPhone, lineUrl } from "@/lib/site";

/**
 * お問い合わせフォームの送信処理（Server Action）。
 *
 * - 送信先・API キーは環境変数から読む（README の「お問い合わせフォーム」を参照）。
 *     RESEND_API_KEY     … Resend の API キー（必須）
 *     CONTACT_TO_EMAIL   … 受け取るメールアドレス。複数はカンマ区切り（必須）
 *     CONTACT_FROM_EMAIL … 差出人（任意）。未設定なら、本番ドメインの noreply@（下の defaultFrom）。
 *                           Resend で、そのドメインを認証しておくこと（yokohama-sogo-jusetsu.com は 2026-10-09 に認証済み）
 * - 迷惑送信の対策：人には見えない入力欄（honeypot。当たったら成功の表示だけ）と、
 *   ページを開いてから送信までの時間（画面側で測る。早すぎたら、もう一度押してもらう）。
 * - 検査に落ちたときは、入力値をそのまま返す（React 19 のフォームは送信後に入力欄を空にするため）。
 * - 写真（photos。4枚まで。2026-12-26 から）は、画面側で縮めたものが届く。中身が画像かを確かめ、メールの添付として送るだけで、
 *   保存しない（lib/contact.ts の checkPhotos）。
 * - 受付の確認のメール（2026-12-26 から）：メールアドレスを入れた方にだけ、会社へのお知らせが送れたあとで、画面を返してから送る（after）。
 *   送れなくても、お問い合わせは届いている（失敗は記録に残すだけで、画面には出さない）。同じアドレスには1時間に2通まで、
 *   同じ送信元（IP）からは1時間に5通まで（会社へのお知らせは、この上限で止めない）。入り切りは lib/contact.ts の isAutoReplyOn。
 */

/** ページを開いてから、これより早い送信は、人の操作ではないとみなす（ミリ秒）。必須の3項目を、人はこの時間では埋めて送れない */
const MIN_FILL_MS = 3000;

/**
 * 人には見えない入力欄の名前（components/contact/ContactForm.tsx と同じにする）。
 * ブラウザの自動入力が埋める項目（website・url・company・fax など、連絡先カードにある項目）の名前にしない。
 * 自動入力で埋まると、ふつうのお客様の送信が、成功の表示のまま捨てられる。
 */
const TRAP_FIELD = "subject";

const HOUR_MS = 60 * 60 * 1000;
const allowByAddress = createSendLimiter(2, HOUR_MS);
const allowByIp = createSendLimiter(5, HOUR_MS);

export async function submitInquiry(prev: InquiryState, formData: FormData): Promise<InquiryState> {
  const attempt = prev.attempt + 1;
  const raw = Object.fromEntries(INQUIRY_FIELDS.map((k) => [k, String(formData.get(k) ?? "")])) as Record<InquiryField, string>;

  // 迷惑送信 1：人には見えない欄に値がある → 成功したふりをして、何もしない
  if (String(formData.get(TRAP_FIELD) ?? "").trim()) {
    return { status: "success", attempt };
  }

  // 迷惑送信 2：ページを開いてから3秒未満の送信 → 送らずに、もう一度押してもらう。
  // 経過時間（elapsed）は、画面側が送る直前に測った値。空のとき（JS が動かない環境）は、時間の判定をしない。
  // - サーバーの時計（Date.now()）と比べない。端末の時計が進んでいると、ふつうの送信まで「早すぎる」になる
  // - 成功したふりはしない。万一、人の送信がここに当たっても、押し直せば届く（そのときには3秒を過ぎている）
  const elapsedRaw = String(formData.get("elapsed") ?? "").trim();
  const elapsed = Number(elapsedRaw);
  if (elapsedRaw !== "" && Number.isFinite(elapsed) && elapsed < MIN_FILL_MS) {
    return { status: "error", message: "送信を確認できませんでした。お手数ですが、もう一度「この内容で送信する」を押してください。", values: raw, attempt };
  }

  const parsed = inquirySchema.safeParse(raw);
  if (!parsed.success) {
    const errors: Partial<Record<InquiryField, string>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as InquiryField;
      if (key && !errors[key]) errors[key] = issue.message;
    }
    return { status: "error", message: "入力内容をご確認ください。", errors, values: raw, attempt };
  }

  const files = formData.getAll("photos").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);
  const photos = await checkPhotos(files);
  if (!photos.ok) return { status: "error", message: "写真をご確認ください。", errors: { photos: photos.message }, values: raw, attempt };

  const phone = primaryPhone();
  const fallback = `${phone ? `お電話（${phone}）` : "お電話"}${lineUrl() ? "または LINE " : ""}でご連絡ください。`;

  if (!isContactFormEnabled()) {
    return { status: "unavailable", message: `ただいまフォームからの送信を準備しています。お手数ですが、${fallback}`, values: raw, attempt };
  }

  const now = new Date();
  try {
    await sendNotification(parsed.data, photos.photos, now);
  } catch (e) {
    console.error("[contact] 送信に失敗しました", e);
    return { status: "error", message: `送信できませんでした。時間をおいてもう一度お試しいただくか、${fallback}`, values: raw, attempt };
  }

  // ここから先は、お問い合わせが会社に届いたあと。失敗しても成功として返す（もう一度送らせない）
  let autoReply = false;
  try {
    autoReply = await mayAutoReply(parsed.data.email);
    if (autoReply) after(() => sendReceipt(parsed.data, photos.photos.length, now).catch((e) => console.error("[contact] 受付の確認のメールを送れませんでした（お問い合わせは会社に届いています）", e)));
  } catch (e) {
    autoReply = false;
    console.error("[contact] 受付の確認のメールの準備に失敗しました（お問い合わせは会社に届いています）", e);
  }
  return { status: "success", receipt: { topicKey: inquiryTopicKeys[parsed.data.topic] ?? "other", autoReply, prefersEmail: parsed.data.contactPref === PREF_EMAIL }, attempt };
}

/**
 * 差出人の既定。本番ドメイン（lib/site.ts の productionUrl）の noreply@ を使う（www は外す）。
 * 本番ドメインが未定のときは、Resend の試験用アドレス（Resend に登録した本人のアドレスにしか届かない）。
 */
function defaultFrom(): string {
  const url: string = siteConfig.productionUrl;
  const host = url ? new URL(url).hostname.replace(/^www\./, "") : "";
  return host ? `${siteConfig.shortName} お問い合わせフォーム <noreply@${host}>` : "お問い合わせフォーム <onboarding@resend.dev>";
}

/** 受付の確認のメールを送ってよいか（アドレスがある・止めていない・続けて何通も送っていない） */
async function mayAutoReply(email: string): Promise<boolean> {
  if (!isAutoReplyOn() || !email) return false;
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  // 両方を数える（片方で止まっても、もう片方の数は進める）
  const byAddress = allowByAddress(email.toLowerCase());
  const byIp = allowByIp(ip);
  return byAddress && byIp;
}

function postToResend(body: Record<string, unknown>, timeoutMs: number): Promise<Response> {
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.CONTACT_FROM_EMAIL || defaultFrom(), ...body }),
    signal: AbortSignal.timeout(timeoutMs),
  });
}

/** 会社へのお知らせ（返信すると、お客様に届く） */
async function sendNotification(d: Inquiry, photos: CheckedPhoto[], now: Date) {
  const to = (process.env.CONTACT_TO_EMAIL ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const mail = staffMail(d, photos.length, now);
  const send = (withReplyTo: boolean) =>
    postToResend(
      {
        to,
        subject: mail.subject,
        text: mail.text,
        ...(withReplyTo && d.email ? { reply_to: d.email } : {}),
        ...(photos.length ? { attachments: photos.map((p) => ({ filename: p.filename, content: p.contentBase64 })) } : {}),
      },
      15000,
    );
  let res = await send(true);
  // 返信先のアドレスを送信の仕組み（Resend）に断られたときは、返信先なしで送り直す（アドレスは本文に入っている）
  if (!res.ok && d.email && res.status === 422) res = await send(false);
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

/** お客様への受付の確認（1回だけ。送り直さない） */
async function sendReceipt(d: Inquiry, photoCount: number, now: Date) {
  const mail = customerMail(d, photoCount, now);
  const res = await postToResend({ to: [d.email], subject: mail.subject, text: mail.text }, 10000);
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}
