"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { submitInquiry } from "@/app/contact/actions";
import { initialInquiryState, inquiryLabels, type InquiryField } from "@/lib/contact-fields";
import { track } from "@/lib/analytics";

/**
 * お問い合わせフォーム（画面側）。
 * - 送信は Server Action（app/contact/actions.ts）。JS が動かない環境でも送信できる。
 * - React 19 は、フォームの action が終わると入力欄を空に戻す。検査に落ちたときに入力が消えないよう、
 *   サーバーから返ってきた値を defaultValue に入れ、送信のたびに key を変えてフォームを作り直す。
 * - URL に ?topic=<サービスのスラッグ>（または business・multiple・other）が付いていたら、「相談したい工事」をその選択肢にしておく
 *   （サービス・施工事例・コラム・法人向けのページの案内から来たとき。lib/contact-fields.ts の contactHref）。
 *   「相談したい工事」は、フォームの最初に置く（来たページの工事が選ばれていることが、すぐ分かるように）。
 * - 必須は お名前・電話番号・相談したい工事 の3つ。ご相談の内容は任意（ご連絡の際に、くわしくうかがう）。
 * - 送信が成功したら、アクセス解析（GA4）に generate_lead を送る（service＝選んだ工事の短い名前・form_id）。
 *   入力された内容（お名前・連絡先・相談の内容）は送らない。topicKeys は data/services の inquiryTopicKeys。
 */
export function ContactForm({
  topics,
  topicKeys = {},
  note,
  preview = false,
}: {
  topics: string[];
  topicKeys?: Record<string, string>;
  note: string;
  preview?: boolean;
}) {
  const [state, action, pending] = useActionState(submitInquiry, initialInquiryState);
  const formRef = useRef<HTMLFormElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  /** 最後に送った内容のうち、アクセス解析に使うもの（選んだ工事と、迷惑送信の対策の欄に値があったか） */
  const sentRef = useRef({ topic: "", trapped: false });
  /** generate_lead を送った送信の回（同じ送信で二度送らない） */
  const leadRef = useRef(0);
  const v = state.values ?? {};
  const err = state.errors ?? {};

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
  }, [state.attempt, topicKeys]);

  useEffect(() => {
    // 結果が返ってきたら、メッセージの位置まで戻す。
    // 検査に落ちたときは、案内の文と最初の入力欄がヘッダーのすぐ下に来るよう、フォームの先頭に合わせる
    // （フォーム全体は画面より長いので、中央に合わせると、案内の文が画面の上に隠れる）
    if (state.status !== "idle") topRef.current?.scrollIntoView({ behavior: "smooth", block: state.status === "success" ? "center" : "start" });
  }, [state.status, state.attempt]);

  useEffect(() => {
    // 送信が成功したら、アクセス解析に generate_lead を送る（1回の送信につき1回）。
    // 迷惑送信の対策の欄に値が入っていた送信は、サーバーが成功の表示だけを返して何も送らないので、数えない
    if (state.status !== "success" || leadRef.current === state.attempt) return;
    leadRef.current = state.attempt;
    if (sentRef.current.trapped) return;
    track("generate_lead", { service: topicKeys[sentRef.current.topic] ?? "other", form_id: "contact" });
  }, [state.status, state.attempt, topicKeys]);

  if (state.status === "success") {
    return (
      <div ref={topRef} className="rounded-2xl bg-cream px-6 py-5" role="status">
        <p className="text-xl font-bold text-ink">お問い合わせを受け付けました。</p>
        <p className="mt-3 max-w-xl text-[0.9375rem] leading-[1.95]">内容を確認のうえ、担当者よりお電話またはメールでご連絡します。お急ぎの場合は、お電話でもお問い合わせください。</p>
        <Link href="/" className="link-arrow mt-5">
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

  const label = (name: InquiryField, required = false, hint?: string) => (
    <label htmlFor={`f-${name}`} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.9375rem] font-bold text-ink">
      {inquiryLabels[name]}
      <span className={`border px-1.5 py-0.5 text-[0.6875rem] font-bold leading-none ${required ? "border-heat text-heat" : "border-silver-300 text-ink-mute"}`}>{required ? "必須" : "任意"}</span>
      {hint && <span className="text-xs font-normal text-ink-mute">{hint}</span>}
    </label>
  );

  const errorOf = (name: InquiryField) =>
    err[name] ? (
      <p id={`e-${name}`} className="mt-1.5 text-sm font-bold text-heat">
        {err[name]}
      </p>
    ) : null;

  return (
    <div ref={topRef}>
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

      <form
        key={state.attempt}
        ref={formRef}
        action={action}
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          // このページを開いてから送信するまでの時間（ミリ秒）を、送る直前に書き込む。迷惑送信の判定に使う
          // （開いてから3秒未満の送信は、サーバー側で受け付けず、もう一度押すよう案内する）。
          // 時刻そのものは送らない：端末の時計とサーバーの時計を比べると、時計が進んでいる端末からの送信が
          // 毎回「早すぎる」と判定されて、届かない。経過時間なら、端末の時計のずれに左右されない。
          // 画面側の準備（ハイドレーション）が終わった時点からではなく、ページを開いた時点から測るのも同じ理由
          // （準備が遅い回線で、先に入力を済ませた人が、準備が終わった直後に送ると「早すぎる」になる）
          const elapsed = e.currentTarget.elements.namedItem("elapsed") as HTMLInputElement | null;
          if (elapsed) elapsed.value = String(Math.round(performance.now()));
          // アクセス解析の generate_lead に使う（選んだ工事だけ。入力された内容は送らない）
          const topic = e.currentTarget.elements.namedItem("topic") as HTMLSelectElement | null;
          const trap = e.currentTarget.elements.namedItem("subject") as HTMLInputElement | null;
          sentRef.current = { topic: topic?.value ?? "", trapped: Boolean(trap?.value.trim()) };
        }}
      >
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
          <select required {...field("topic")}>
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
          {label("email", false, "メールでの返信をご希望の方")}
          <input type="email" inputMode="email" autoComplete="email" placeholder="例：name@example.com" {...field("email")} />
          {errorOf("email")}
        </div>

        <div>
          {label("address", false, "市区町村まででもかまいません")}
          <input type="text" autoComplete="street-address" placeholder="例：横浜市戸塚区○○町" {...field("address")} />
          {errorOf("address")}
        </div>

        <div>
          {label("message", false, "空欄でもかまいません")}
          <textarea rows={6} placeholder="例：15年使っている給湯器から、お湯がぬるいことがあります。交換の見積もりをお願いします。" {...field("message")} className="field mt-2 resize-y" />
          {errorOf("message")}
        </div>

        <p className="text-[0.8125rem] leading-[1.9] text-ink-mute">
          ご入力いただいた内容は、お問い合わせへの回答とご連絡のためにのみ使用します。くわしくは
          <Link href="/privacy" className="text-link mx-0.5">
            プライバシーポリシー
          </Link>
          をご覧ください。{note}
        </p>

        <button type="submit" disabled={pending} className="btn btn-primary w-full disabled:cursor-wait disabled:opacity-70 sm:w-auto sm:min-w-[18rem]">
          {pending ? "送信しています…" : "この内容で送信する"}
        </button>
      </form>
    </div>
  );
}
