/**
 * お問い合わせフォームの項目名・表示名・状態の型。
 * ブラウザ側（components/contact/ContactForm.tsx）からも読み込むので、ここには検査用のライブラリやデータを import しない。
 * 入力値の検査は lib/contact.ts（サーバー側）にある。
 */
export const INQUIRY_FIELDS = ["name", "tel", "email", "address", "topic", "message"] as const;
export type InquiryField = (typeof INQUIRY_FIELDS)[number];

export const inquiryLabels: Record<InquiryField, string> = {
  name: "お名前",
  tel: "電話番号",
  email: "メールアドレス",
  address: "ご住所",
  topic: "相談したい工事",
  message: "ご相談の内容",
};

export type InquiryState = {
  status: "idle" | "error" | "success" | "unavailable";
  /** 画面の上部に出すメッセージ */
  message?: string;
  errors?: Partial<Record<InquiryField, string>>;
  /** 入力し直しを防ぐため、検査に落ちたときは入力値を返す */
  values?: Partial<Record<InquiryField, string>>;
  /** 送信の回数（フォームを作り直して入力値を戻すための key に使う） */
  attempt: number;
};

export const initialInquiryState: InquiryState = { status: "idle", attempt: 0 };

/**
 * お問い合わせフォームへのリンク（フォームの位置 #form まで進める）。
 * topic に、サービスのスラッグ（またはサービス以外の選択肢の短い名前：business・multiple・other。data/services の inquiryTopicKeys の値）を
 * 渡すと、フォームの「相談したい工事」を、その工事にしておく（components/contact/ContactForm.tsx が URL の ?topic= を読む）。
 * お問い合わせページの canonical は /contact なので、?topic= の付いた URL が検索結果に別のページとして出ることはない。
 */
export function contactHref(topic?: string): string {
  return topic ? `/contact?topic=${encodeURIComponent(topic)}#form` : "/contact#form";
}
