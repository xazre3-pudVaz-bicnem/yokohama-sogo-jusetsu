import { z } from "zod";
import { inquiryTopics } from "@/data/services";
import { CONTACT_PREFS, PHOTO_RULES, PREF_EMAIL } from "@/lib/contact-fields";
import { siteConfig } from "@/lib/site";

/**
 * お問い合わせフォームの入力値の検査（サーバー側）。
 * 入力項目は最小限にする（必須は 相談したい工事・お名前・電話番号 の3つ。ご連絡の方法・ご相談の内容・写真・メール・住所は任意）。
 * 例外は1つだけ：「メールでの返信を希望」を選んだときは、メールアドレスが要る（返信先が無いと、連絡できないため）。
 * ご相談の内容は、2026-12-14 から任意（くわしい状況は、ご連絡の際にうかがう。空のときは、通知のメールに「（未入力）」と出る）。
 * 項目名と表示名は lib/contact-fields.ts にある。
 */

/** 全角の英数字・記号を半角にそろえる（電話番号の「（０４５）」、メールの「＿」なども）。長音や全角のハイフンは「-」に */
export function toHalfWidth(s: string): string {
  return s
    .replace(/[０-９Ａ-Ｚａ-ｚ＋＠．（）＿]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/　/g, " ")
    .replace(/[ー－−‐―]/g, "-");
}

/** 返信先に使えるメールアドレスの形（半角の英数字と記号だけ。カンマや「<>」が入ったものは通さない） */
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export const inquirySchema = z
  .object({
    name: z.string().trim().min(1, "お名前を入力してください。").max(60, "お名前は60文字以内で入力してください。"),
    tel: z
      .string()
      .trim()
      .min(1, "電話番号を入力してください。")
      .transform(toHalfWidth)
      .refine((v) => /^[0-9+\-\s()]{10,18}$/.test(v) && v.replace(/[^0-9]/g, "").length >= 10, "電話番号を、市外局番から入力してください（例：045-000-0000）。"),
    email: z
      .string()
      .trim()
      .max(200, "メールアドレスが長すぎます。")
      .transform(toHalfWidth)
      .refine((v) => v === "" || EMAIL_RE.test(v), "メールアドレスの形を確認してください（半角の英数字で入力してください）。"),
    address: z.string().trim().max(200, "ご住所は200文字以内で入力してください。"),
    topic: z.string().refine((v) => inquiryTopics.includes(v), "相談したい工事を選んでください。"),
    message: z.string().trim().max(3000, "ご相談の内容は3,000文字以内で入力してください。"),
    contactPref: z.string().refine((v) => v === "" || CONTACT_PREFS.includes(v), "ご連絡の方法・時間帯を選び直してください。"),
  })
  .superRefine((v, ctx) => {
    if (v.contactPref === PREF_EMAIL && !v.email) ctx.addIssue({ code: "custom", path: ["email"], message: "メールでの返信をご希望のときは、メールアドレスを入力してください。" });
  });

export type Inquiry = z.infer<typeof inquirySchema>;

export type CheckedPhoto = { filename: string; contentBase64: string; bytes: number };

/** ファイルの先頭の並びから、画像の種類を見分ける（拡張子や申告された種類は信用しない） */
export function sniffImage(buf: Uint8Array): "jpg" | "png" | "webp" | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) return "png";
  if (buf.length > 12 && buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return "webp";
  return null;
}

/**
 * 添えられた写真を検査して、メールに付けられる形にする（給湯器・太陽光発電の専門サイトと同じ決まり）。
 * - 枚数・1枚の大きさ・合計の大きさを確かめる
 * - 中身が JPEG / PNG / WebP であることを、ファイルの先頭の並びで確かめる
 * - ファイル名は、こちらで付け直す（送られてきた名前は使わない）
 * 写真は、サーバーにもストレージにも保存しない。メールの添付として会社に届くだけ。
 */
export async function checkPhotos(files: File[]): Promise<{ ok: true; photos: CheckedPhoto[] } | { ok: false; message: string }> {
  const list = files.filter((f) => f && typeof f === "object" && f.size > 0);
  if (list.length === 0) return { ok: true, photos: [] };
  if (list.length > PHOTO_RULES.maxFiles) return { ok: false, message: `写真は${PHOTO_RULES.maxFiles}枚までお送りいただけます。` };
  let total = 0;
  const photos: CheckedPhoto[] = [];
  for (const [i, f] of list.entries()) {
    if (f.size > PHOTO_RULES.maxFileBytes) return { ok: false, message: "写真の容量が大きすぎます。枚数を減らすか、LINE でお送りください。" };
    total += f.size;
    if (total > PHOTO_RULES.maxTotalBytes) return { ok: false, message: "写真の合計の容量が大きすぎます。枚数を減らすか、LINE でお送りください。" };
    const buf = new Uint8Array(await f.arrayBuffer());
    const kind = sniffImage(buf);
    if (!kind) return { ok: false, message: "写真は、JPEG・PNG・WebP の画像でお送りください。PDF の見積書などは、LINE でお送りいただけます。" };
    photos.push({ filename: `photo-${i + 1}.${kind}`, contentBase64: Buffer.from(buf).toString("base64"), bytes: f.size });
  }
  return { ok: true, photos };
}

/**
 * フォームから送信できる状態か（メール送信の設定が済んでいるか）。
 *   RESEND_API_KEY   … Resend の API キー
 *   CONTACT_TO_EMAIL … お問い合わせを受け取るメールアドレス（複数はカンマ区切り）
 */
export function isContactFormEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.CONTACT_TO_EMAIL);
}

/**
 * お問い合わせフォームを画面に出すかどうか（サーバー側でだけ使う）。
 * - メール送信の設定が済んでいれば出す。
 * - 設定前でも、本番（VERCEL_ENV=production）以外では、確認用に出す。
 * 設定前の本番では、フォームを出さない。このとき、サイトの文章とボタンからも「お問い合わせフォーム」の案内を外す
 * （送れないフォームを案内しないため）。Vercel に設定を入れて公開し直せば、自動で元に戻る。
 */
export function isContactFormShown(): boolean {
  return isContactFormEnabled() || process.env.VERCEL_ENV !== "production";
}

/**
 * メールアドレスを入れた方へ、受付の確認のメールを自動で送るか（2026-12-26 から。文は lib/contact-mail.ts）。
 * 入り切りは lib/site.ts の contact.autoReply。公開し直さずに止めたいときは、環境変数 CONTACT_AUTOREPLY を 0 にする。
 */
export function isAutoReplyOn(): boolean {
  return siteConfig.contact.autoReply && process.env.CONTACT_AUTOREPLY !== "0";
}
