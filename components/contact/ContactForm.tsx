"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { submitInquiry } from "@/app/contact/actions";
import { clearDraft, restoreDraft, saveDraft, SendNotice, useSafeSubmit } from "@/components/contact/form-safety";
import { shrinkPhoto } from "@/components/contact/photo-utils";
import { Chunks } from "@/components/ui/Chunks";
import { LineIcon } from "@/components/ui/LineIcon";
import { CONTACT_PREFS, initialInquiryState, inquiryLabels, messageExampleFor, nextSteps, PHOTO_RULES, prepItemsFor, type InquiryField } from "@/lib/contact-fields";
import { track } from "@/lib/analytics";

/**
 * お問い合わせフォーム（画面側）。
 * - 送信は Server Action（app/contact/actions.ts）。JS が動かない環境でも送信できる（写真の欄だけは送られない）。
 * - React 19 は、フォームの action が終わると入力欄を空に戻す。検査に落ちたときに入力が消えないよう、
 *   サーバーから返ってきた値を defaultValue に入れ、送信のたびに key を変えてフォームを作り直す。
 * - URL に ?topic=<サービスのスラッグ>（または business・multiple・other）が付いていたら、「相談したい工事」をその選択肢にしておく
 *   （サービス・施工事例・コラム・法人向けのページの案内から来たとき。lib/contact-fields.ts の contactHref）。
 *   「相談したい工事」は、フォームの最初に置く（来たページの工事が選ばれていることが、すぐ分かるように）。
 * - 必須は 相談したい工事・お名前・電話番号 の3つ。ご相談の内容は任意（ご連絡の際に、くわしくうかがう）。
 *   「メールでの返信を希望」を選んだときだけ、メールアドレスも要る（lib/contact.ts）。
 * - 写真（任意・4枚まで。2026-12-26 から）：選んだ写真は、この画面で縮めて（撮影場所などの付属の情報も消える）、送信のときに付ける。
 *   JS が動いているときは、送信をこちらで組み立てる（縮めた写真を付けるため）。
 * - 送信の途中で通信が切れても、入力した内容と写真を残す。入力の途中の文字は、このタブの中にだけ残す（2026-12-27。form-safety.tsx）。
 * - 送信が終わった画面には、これからの流れ・用意しておくとよいもの（相談したい工事ごと）・LINE とお電話の案内を出す。
 * - 送信が成功したら、アクセス解析（GA4）に generate_lead を送る（service＝選んだ工事の短い名前・form_id）。
 *   入力された内容（お名前・連絡先・相談の内容）と写真は送らない。topicKeys は data/services の inquiryTopicKeys。
 */
type Picked = { id: string; blob: Blob; url: string };
/** 入力の途中の内容を残す名前と、残さない欄（迷惑送信の対策の欄・時間の欄） */
const DRAFT = "yokoju-contact-draft";
const DRAFT_SKIP = ["subject", "elapsed"];
export type PhoneInfo = { display: string; href: string; hours: string };

export function ContactForm({
  topics,
  topicKeys = {},
  note,
  preview = false,
  lineUrl = "",
  phone,
  autoReply = false,
}: {
  topics: string[];
  topicKeys?: Record<string, string>;
  note: string;
  preview?: boolean;
  lineUrl?: string;
  phone?: PhoneInfo;
  /** 受付の確認のメールを送るか（メールの欄の説明に使う） */
  autoReply?: boolean;
}) {
  const { state, action, pending, slow, lost, send } = useSafeSubmit(submitInquiry, initialInquiryState);
  const formRef = useRef<HTMLFormElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  /** 最後に送った内容のうち、アクセス解析に使うもの（選んだ工事と、迷惑送信の対策の欄に値があったか） */
  const sentRef = useRef({ topic: "", trapped: false });
  /** generate_lead を送った送信の回（同じ送信で二度送らない） */
  const leadRef = useRef(0);
  const v = state.values ?? {};
  const err = state.errors ?? {};
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [photoError, setPhotoError] = useState("");
  const [busy, setBusy] = useState(false);
  /** 入力の途中だった内容を戻したか（お知らせを出す） */
  const [restored, setRestored] = useState(false);
  /** 写真の一時的な URL（ページを離れるときに解放する） */
  const urlsRef = useRef(new Set<string>());

  useEffect(() => {
    const urls = urlsRef.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const release = (url: string) => {
    URL.revokeObjectURL(url);
    urlsRef.current.delete(url);
  };

  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setPhotoError("");
    setBusy(true);
    const next = [...photos];
    let failed = 0;
    for (const file of Array.from(files)) {
      if (next.length >= PHOTO_RULES.maxFiles) {
        setPhotoError(`写真は${PHOTO_RULES.maxFiles}枚までお送りいただけます。`);
        break;
      }
      const blob = await shrinkPhoto(file);
      if (!blob) {
        failed += 1;
        continue;
      }
      const url = URL.createObjectURL(blob);
      urlsRef.current.add(url);
      next.push({ id: `${Date.now()}-${next.length}`, blob, url });
    }
    const total = next.reduce((n, p) => n + p.blob.size, 0);
    if (total > PHOTO_RULES.maxTotalBytes) {
      setPhotoError(`写真の合計の容量が大きすぎます。枚数を減らすか、${lineUrl ? "LINE" : "お電話"}でご相談ください。`);
      next.splice(photos.length).forEach((p) => release(p.url));
    } else if (failed) {
      setPhotoError(`${failed}枚の写真を読み込めませんでした。JPEG か PNG の写真でお試しください。`);
    }
    setPhotos(next);
    setBusy(false);
  };

  const remove = (id: string) => {
    photos.filter((p) => p.id === id).forEach((p) => release(p.url));
    setPhotos(photos.filter((p) => p.id !== id));
    setPhotoError("");
  };

  /** 選んだ工事に合わせて、「ご相談の内容」の記入例を替える（入力の欄の文字は変えない。記入例だけ） */
  const setMessageExample = (topicName: string) => {
    const message = formRef.current?.elements.namedItem("message") as HTMLTextAreaElement | null;
    if (message) message.placeholder = messageExampleFor(topicKeys[topicName] ?? "");
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    // JS が動いているときは、選んだ写真（縮めたもの）を付けて、こちらから送る
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    // このページを開いてから送信するまでの時間（ミリ秒）を、送る直前に書き込む。迷惑送信の判定に使う
    // （開いてから3秒未満の送信は、サーバー側で受け付けず、もう一度押すよう案内する）。
    // 時刻そのものは送らない：端末の時計とサーバーの時計を比べると、時計が進んでいる端末からの送信が
    // 毎回「早すぎる」と判定されて、届かない。経過時間なら、端末の時計のずれに左右されない。
    // 画面側の準備（ハイドレーション）が終わった時点からではなく、ページを開いた時点から測るのも同じ理由
    // （準備が遅い回線で、先に入力を済ませた人が、準備が終わった直後に送ると「早すぎる」になる）
    fd.set("elapsed", String(Math.round(performance.now())));
    fd.delete("photos");
    photos.forEach((p, i) => fd.append("photos", p.blob, `photo-${i + 1}.jpg`));
    // アクセス解析の generate_lead に使う（選んだ工事だけ。入力された内容・写真は送らない）
    sentRef.current = { topic: String(fd.get("topic") ?? ""), trapped: Boolean(String(fd.get("subject") ?? "").trim()) };
    send(fd);
  };

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    // 来たページの工事を、初めから選んでおく（選び直しもできる）。検査に落ちて作り直したときは、入力し直した値を優先する
    const select = form.elements.namedItem("topic") as HTMLSelectElement | null;
    const key = new URLSearchParams(window.location.search).get("topic");
    if (select && !select.value && key) {
      const name = Object.keys(topicKeys).find((t) => topicKeys[t] === key);
      if (name) select.value = name;
    }
    // 入力の途中だった内容があれば、空いている欄に戻す（最初に開いたときだけ）
    if (state.attempt === 0 && restoreDraft(DRAFT, form)) setRestored(true);
    const message = form.elements.namedItem("message") as HTMLTextAreaElement | null;
    if (select && message) message.placeholder = messageExampleFor(topicKeys[select.value] ?? "");
  }, [state.attempt, topicKeys]);

  useEffect(() => {
    // 結果が返ってきたら、メッセージの位置まで戻す。
    // 案内の文と最初の入力欄（送信が終わったときは、受け付けの文）がヘッダーのすぐ下に来るよう、フォームの先頭に合わせる
    // （フォーム全体も、終わった画面も、スマホの画面より長いので、中央に合わせると、案内の文が画面の上に隠れる）
    if (state.status !== "idle") topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [state.status, state.attempt]);

  useEffect(() => {
    // 送信が成功したら、アクセス解析に generate_lead を送る（1回の送信につき1回）。
    // 迷惑送信の対策の欄に値が入っていた送信は、サーバーが成功の表示だけを返して何も送らないので、数えない
    if (state.status !== "success" || leadRef.current === state.attempt) return;
    leadRef.current = state.attempt;
    clearDraft(DRAFT);
    if (sentRef.current.trapped) return;
    track("generate_lead", { service: topicKeys[sentRef.current.topic] ?? "other", form_id: "contact" });
  }, [state.status, state.attempt, topicKeys]);

  if (state.status === "success") {
    const receipt = state.receipt;
    return (
      <div ref={topRef} className="scroll-mt-28">
        <div className="rounded-2xl bg-cream px-6 py-5" role="status">
          <p className="text-xl font-bold text-ink">
            <Chunks parts={["お問い合わせを", "受け付けました。"]} />
          </p>
          <p className="mt-3 max-w-xl text-[0.9375rem] leading-[1.95]">
            内容を確認のうえ、担当者より{receipt?.prefersEmail ? "メールで" : "お電話またはメールで"}ご連絡します。
            {receipt?.autoReply ? "受付の確認のメールを、ご入力のアドレスにお送りします。届かないときは、迷惑メールのフォルダもご確認ください。" : ""}
          </p>
        </div>
        <div className="mt-9 grid gap-9 sm:grid-cols-2">
          <div>
            <h3 className="text-lg font-bold text-ink">これからの流れ</h3>
            <ol className="mt-4 space-y-4">
              {nextSteps(receipt?.prefersEmail).map((s, i) => (
                <li key={s.title} className="flex gap-3.5">
                  <span className="num w-4 shrink-0 text-base font-medium leading-[1.7] text-silver-500">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-[0.9375rem] font-bold text-ink">{s.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h3 className="text-lg font-bold text-ink">
              <Chunks parts={["お手元にあると、", "お話が", "早いもの"]} />
            </h3>
            <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed marker:text-brand-600">
              {prepItemsFor(receipt?.topicKey ?? "").map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </div>
        {(lineUrl || phone) && (
          <div className="card card-line mt-9 px-5 py-5 sm:px-6">
            {lineUrl && (
              <>
                <p className="text-[0.9375rem] leading-[1.9]">写真は、LINE でもお送りいただけます。お名前を添えてください。</p>
                <a href={lineUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm mt-3 w-full sm:w-auto" data-cv="line">
                  <LineIcon className="size-5" />
                  <span>
                    <Chunks parts={["LINE で", "写真を", "送る"]} />
                  </span>
                </a>
              </>
            )}
            {phone && (
              <p className={`text-[0.9375rem] leading-[1.9] ${lineUrl ? "mt-4" : ""}`}>
                お急ぎの場合は、お電話でもお問い合わせください。
                <a href={phone.href} className="num ib font-medium text-navy-900 underline underline-offset-4" data-cv="tel">
                  {phone.display}
                </a>
                {phone.hours && <span className="ib text-sm text-ink-mute">（受付 {phone.hours}）</span>}
              </p>
            )}
          </div>
        )}
        <Link href="/" className="link-arrow mt-7">
          トップページへ戻る
        </Link>
      </div>
    );
  }

  const field = (name: InquiryField) => ({
    id: `f-${name}`,
    name,
    defaultValue: v[name] ?? "",
    "aria-invalid": err[name] ? (true as const) : undefined,
    "aria-describedby": err[name] ? `e-${name}` : undefined,
    className: "field mt-2",
  });

  const badge = (required = false) => (
    <span className={`border px-1.5 py-0.5 text-[0.6875rem] font-bold leading-none ${required ? "border-heat text-heat" : "border-silver-300 text-ink-mute"}`}>{required ? "必須" : "任意"}</span>
  );

  const label = (name: InquiryField, required = false, hint?: string) => (
    <label htmlFor={`f-${name}`} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.9375rem] font-bold text-ink">
      {inquiryLabels[name]}
      {badge(required)}
      {hint && <span className="text-xs font-normal text-ink-mute">{hint}</span>}
    </label>
  );

  const errorOf = (name: InquiryField) =>
    err[name] ? (
      <p id={`e-${name}`} className="mt-1.5 text-sm font-bold text-heat">
        {err[name]}
      </p>
    ) : null;

  const photosFull = photos.length >= PHOTO_RULES.maxFiles;

  return (
    <div ref={topRef} className="scroll-mt-28">
      {preview && (
        <p className="mb-6 rounded-2xl bg-paper-2 px-4 py-3 text-[0.8125rem] leading-relaxed text-ink-mute">
          【確認用の表示】メール送信の設定（RESEND_API_KEY・CONTACT_TO_EMAIL）がまだのため、このフォームから送信しても届きません。本番では、設定が済むまでフォームの代わりに電話の案内が表示されます。
        </p>
      )}
      {state.message && (
        <p role="alert" className="mb-6 border-l-2 border-heat py-1 pl-4 text-[0.9375rem] font-bold leading-relaxed text-heat">
          {state.message}
        </p>
      )}

      {restored && state.status === "idle" && (
        <p role="status" className="mb-6 rounded-2xl bg-cream px-5 py-3 text-sm leading-[1.9]">
          入力の途中だった内容を戻しました。
          <button
            type="button"
            className="text-link ib"
            onClick={() => {
              formRef.current?.reset();
              clearDraft(DRAFT);
              setRestored(false);
            }}
          >
            消して、はじめから入力する
          </button>
        </p>
      )}

      <form key={state.attempt} ref={formRef} action={action} noValidate className="space-y-6" onSubmit={onSubmit} onInput={(e) => saveDraft(DRAFT, e.currentTarget, DRAFT_SKIP)}>
        {/*
          迷惑送信の対策（人には見えない欄）。値が入っていたら送信しない。
          名前は、ブラウザの自動入力が埋めない語にする（website・url・company などにすると、連絡先の自動入力で埋まることがある）。
          app/contact/actions.ts の TRAP_FIELD と同じ名前にする
        */}
        <div aria-hidden="true" className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
          <label>
            このまま空欄にしてください
            <input type="text" name="subject" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>
        {/* 空のまま届いたとき（JS が動かない環境）は、時間の判定をしない */}
        <input type="hidden" name="elapsed" defaultValue="" />

        <div>
          {label("topic", true)}
          <select required {...field("topic")} onChange={(e) => setMessageExample(e.target.value)}>
            <option value="">選んでください</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {errorOf("topic")}
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            {label("name", true)}
            <input type="text" autoComplete="name" required placeholder="例：横浜 太郎" {...field("name")} />
            {errorOf("name")}
          </div>
          <div>
            {label("tel", true)}
            <input type="tel" inputMode="tel" autoComplete="tel" required placeholder="例：045-000-0000" {...field("tel")} />
            {errorOf("tel")}
          </div>
        </div>

        <div>
          {label("contactPref")}
          <select {...field("contactPref")}>
            <option value="">選ばなくても大丈夫です</option>
            {CONTACT_PREFS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-mute">ご希望の時間に添えないこともあります。メールでの返信をご希望のときは、下の「メールアドレス」もご入力ください。</p>
          {errorOf("contactPref")}
        </div>

        <div>
          {label("message", false, "空欄でもかまいません")}
          <textarea rows={5} placeholder={messageExampleFor("")} {...field("message")} className="field mt-2 resize-y" />
          {errorOf("message")}
        </div>

        <div>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.9375rem] font-bold text-ink">
            写真
            {badge()}
            <span className="text-xs font-normal text-ink-mute">
              <Chunks parts={["気になる所・", "設置場所・", "型番のシール・", "ほかの会社の", "見積書など", `（${PHOTO_RULES.maxFiles}枚まで）`]} />
            </span>
          </p>
          <div className="mt-2 rounded-2xl border-2 border-dashed border-silver-300 bg-paper-2 px-4 py-4">
            <label className={`btn btn-outline btn-sm cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-600 ${busy || photosFull ? "pointer-events-none opacity-60" : ""}`}>
              {busy ? "写真を読み込んでいます…" : "写真を選ぶ"}
              {/* name を付けない：写真は、縮めたものを onSubmit で付けて送る（縮める前の写真が、そのまま送られないように） */}
              <input
                type="file"
                accept={PHOTO_RULES.accept}
                multiple
                className="sr-only"
                disabled={busy || photosFull}
                onChange={(e) => {
                  void pick(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <p className="mt-2.5 text-xs leading-[1.8] text-ink-mute">
              写真は、送る前に自動で小さくします（撮影場所などの情報は取り除かれます）。
              {lineUrl ? (
                <>
                  PDF の見積書や、うまく送れない写真は、
                  <a href={lineUrl} target="_blank" rel="noopener noreferrer" className="text-link mx-0.5" data-cv="line">
                    LINE
                  </a>
                  でもお送りいただけます。
                </>
              ) : (
                "PDF の見積書や、うまく送れない写真があるときは、お電話でご相談ください。"
              )}
            </p>
            {photos.length > 0 && (
              <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {photos.map((p, i) => (
                  <li key={p.id} className="relative overflow-hidden rounded-xl border border-silver-300 bg-white">
                    {/* 送る前の確認用の小さな表示（その場で作った画像なので、next/image は使わない） */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`選んだ写真 ${i + 1}`} className="aspect-square w-full object-cover" />
                    <button type="button" onClick={() => remove(p.id)} className="absolute right-1 top-1 grid size-9 place-items-center rounded-full bg-navy-950/80 text-lg leading-none text-white" aria-label={`写真 ${i + 1} を外す`}>
                      ×
                    </button>
                    <p className="num px-2 py-1 text-[0.6875rem] text-ink-mute">{Math.round(p.blob.size / 1024)} KB</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p role="status" className="mt-1.5 text-sm font-bold text-heat empty:hidden">
            {photoError}
          </p>
          {err.photos && (
            <p id="e-photos" className="mt-1.5 text-sm font-bold text-heat">
              {err.photos}
            </p>
          )}
        </div>

        <div>
          {label("email", false, autoReply ? "受付の確認のメールをお送りします" : "メールでの返信をご希望の方")}
          <input type="email" inputMode="email" autoComplete="email" placeholder="例：name@example.com" {...field("email")} />
          {errorOf("email")}
        </div>

        <div>
          {label("address", false, "市区町村まででもかまいません")}
          <input type="text" autoComplete="street-address" placeholder="例：横浜市戸塚区○○町" {...field("address")} />
          {errorOf("address")}
        </div>

        <p className="text-[0.8125rem] leading-[1.9] text-ink-mute">
          ご入力いただいた内容は、お問い合わせへの回答とご連絡のためにのみ使用します。くわしくは
          <Link href="/privacy" className="text-link mx-0.5">
            プライバシーポリシー
          </Link>
          をご覧ください。{note}
        </p>

        <SendNotice slow={slow} lost={lost} phone={phone} lineUrl={lineUrl} />
        <button type="submit" disabled={pending || busy} className="btn btn-primary w-full disabled:cursor-wait disabled:opacity-70 sm:w-auto sm:min-w-[18rem]">
          {pending ? "送信しています…" : "この内容で送信する"}
        </button>
      </form>
    </div>
  );
}
