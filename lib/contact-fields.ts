/**
 * お問い合わせフォームの項目名・表示名・状態の型。
 * ブラウザ側（components/contact/ContactForm.tsx）からも読み込むので、ここには検査用のライブラリやデータを import しない。
 * 入力値の検査は lib/contact.ts（サーバー側）、メールの文は lib/contact-mail.ts にある。
 */
/** 並びは、フォームの上からの順（届くメールの本文も、この順） */
export const INQUIRY_FIELDS = ["topic", "name", "tel", "contactPref", "message", "email", "address"] as const;
export type InquiryField = (typeof INQUIRY_FIELDS)[number];

export const inquiryLabels: Record<InquiryField, string> = {
  name: "お名前",
  tel: "電話番号",
  email: "メールアドレス",
  address: "ご住所",
  topic: "相談したい工事",
  message: "ご相談の内容",
  contactPref: "ご連絡の方法・時間帯",
};

/**
 * ご連絡の方法・時間帯（任意。2026-12-26 から。太陽光発電の専門サイトと同じ決まり）。電話がつながらないまま終わる相談を減らすため。
 * - 時間帯は、電話の受付時間（lib/site.ts の contact.hours：平日 8:00〜18:00）の中だけ。希望どおりに連絡できると約束しない
 *   （画面に「添えないこともあります」と書く）。
 * - 「メールでの返信を希望」を選んだときは、メールアドレスが要る（lib/contact.ts の検査）。
 */
export const PREF_EMAIL = "メールでの返信を希望";
export const CONTACT_PREFS: readonly string[] = ["お電話（いつでもよい）", "お電話（午前8時〜12時ごろ）", "お電話（12時〜15時ごろ）", "お電話（15時〜18時ごろ）", PREF_EMAIL];

/**
 * お手元にあると、お話が早いもの（相談したい工事ごと。キーは data/services の inquiryTopicKeys の値）。
 * 送信が終わった画面と、受付の確認のメールに出す。用意しないと相談できないように読めないこと（どれも「あれば」）。新しい事実・約束を書かない。
 * 内容は、各サービスページの「ご用意いただくとよいもの」と同じにする。
 */
const PREP_BASE = ["気になる所や、設置場所の全体が分かる写真", "機器の型番のシールの写真（機器の交換のとき）", "図面や、前の工事の書類（あれば）"];
const PREP_BY_TOPIC: Record<string, string[]> = {
  "water-heater": ["本体の正面に貼ってある銘板（型番のシール）の写真", "設置場所の全体が分かる写真", "台所や浴室のリモコンの写真"],
  ecocute: ["貯湯タンクに貼ってある銘板（型番のシール）の写真", "設置場所の全体が分かる写真", "分電盤の写真"],
  "air-conditioner": ["取り付ける部屋と、室外機の置き場所が分かる写真", "いまのエアコンの型番（交換のとき）", "分電盤とコンセントの写真"],
  "kitchen-equipment": ["型番のシールの写真（コンロは天板の裏や電池ケースのふた、レンジフードはフィルターを外した内側）", "設置場所の全体が分かる写真"],
  toilet: ["いまの便器とタンクの写真", "トイレの室内の全体が分かる写真"],
  window: ["窓の幅と高さ、窓の数のメモ", "気になる窓の写真"],
  tatami: ["畳の枚数、襖の枚数のメモ", "傷んでいる所の写真"],
  garden: ["木の高さと本数、庭の広さが分かる写真", "作業をする場所までの通り道の写真"],
  "exterior-painting": ["外壁の気になる所と、建物の全体の写真", "前に塗り替えた時期が分かる書類（あれば）", "建物の図面（あれば）"],
  "roof-painting": ["地上やベランダから撮った屋根の写真（屋根には上らないでください）", "前に塗り替えた時期が分かる書類（あれば）", "建物の図面（あれば）"],
  solar: ["毎月の電気料金の明細（できれば1年分）", "屋根と家の外まわりの写真", "建物の図面（あれば）"],
  "storage-battery": ["毎月の電気料金の明細（できれば1年分）", "停電のときに使いたい家電のメモ", "分電盤と、置けそうな場所の写真"],
  reform: ["気になる場所を書き出したメモ", "気になる場所の写真", "間取り図や図面（あれば）"],
  demolition: ["取り外す所の写真", "間取り図や図面（あれば）"],
  business: ["建物の図面や、機器の一覧（あれば）", "現地の写真", "工事をしたい時期のメモ"],
};

/** 相談したい工事の短い名前（inquiryTopicKeys の値）から、用意しておくとよいもの */
export function prepItemsFor(topicKey: string): string[] {
  return (Object.hasOwn(PREP_BY_TOPIC, topicKey) && PREP_BY_TOPIC[topicKey]) || PREP_BASE;
}

/** 「ご相談の内容」の記入例（相談したい工事ごと）。例は書き方の見本だけ（事実・約束・金額を書かない） */
const DEFAULT_MESSAGE_EXAMPLE = "例：水まわりが古くなってきたので、どこから手を付けるとよいか相談したいです。";
const MESSAGE_EXAMPLES: Record<string, string> = {
  "water-heater": "例：15年使っている給湯器から、お湯がぬるいことがあります。交換の見積もりをお願いします。",
  ecocute: "例：エコキュートの交換を考えています。いまのタンクは10年以上使っています。",
  "air-conditioner": "例：2階の寝室のエアコンを交換したいです。室外機はベランダにあります。",
  "kitchen-equipment": "例：ガスコンロの片側に火が付きません。交換の見積もりをお願いします。",
  toilet: "例：20年使っているトイレを交換したいです。床の張り替えも一緒に相談したいです。",
  window: "例：冬に窓の結露がひどいです。内窓を付けられるか相談したいです。",
  tatami: "例：6畳の和室の畳を張り替えたいです。襖も一緒に相談したいです。",
  garden: "例：庭の木が伸びてきたので、剪定を相談したいです。高さは2階の窓くらいです。",
  "exterior-painting": "例：築15年で、外壁を触ると白い粉が付きます。塗り替えの時期か見てほしいです。",
  "roof-painting": "例：屋根の色が落ちてきました。塗装で直せるか、現地で見てほしいです。",
  solar: "例：築20年の2階建てです。屋根に太陽光を載せられるか相談したいです。",
  "storage-battery": "例：停電のときに冷蔵庫と照明を使えるようにしたいです。",
  reform: "例：洗面所とトイレを一緒に新しくしたいです。順番や進め方を相談したいです。",
  demolition: "例：リフォームに合わせて、使っていない棚と間仕切りを取り外したいです。",
  business: "例：店舗の業務用エアコンの交換を考えています。現地を見て見積もりをお願いします。",
  multiple: "例：外壁塗装と給湯器の交換を、まとめて相談したいです。",
};
export function messageExampleFor(topicKey: string): string {
  return (Object.hasOwn(MESSAGE_EXAMPLES, topicKey) && MESSAGE_EXAMPLES[topicKey]) || DEFAULT_MESSAGE_EXAMPLE;
}

/**
 * 送信のあとの流れ（お問い合わせのページの案内・送信が終わった画面・受付の確認のメール）。
 * 「メールでの返信を希望」を選んだ方には、最初の連絡をメールと書く。
 */
export function nextSteps(prefersEmail = false): { title: string; body: string }[] {
  return [
    { title: "内容を確認", body: "ご入力の内容を確認します。" },
    { title: "担当からご連絡", body: `${prefersEmail ? "メール" : "お電話またはメール"}で、くわしい状況をうかがいます。` },
    { title: "現地調査・お見積もり", body: "ご都合のよい日時に現地へうかがい、見積書をお出しします。" },
  ];
}

/**
 * フォームに添えられる写真（気になる所・設置場所・機器の型番のシール・ほかの会社の見積書など。2026-12-26 から）。
 * 給湯器・太陽光発電の専門サイトのフォームと同じ決まり：送る前に画面側で縮めて JPEG にし（撮影場所などの付属の情報も消える）、
 * サーバーは中身が画像かを確かめて、メールの添付として会社に送るだけ（保存しない）。
 */
export const PHOTO_RULES = {
  /** 送れる枚数 */
  maxFiles: 4,
  /** 1枚の上限（バイト）。画面側で縮めたあとの大きさ */
  maxFileBytes: 1.5 * 1024 * 1024,
  /** 合計の上限（バイト）。Vercel の関数が受け取れる上限（4.5MB）と、next.config.ts の bodySizeLimit（4MB）より小さくする */
  maxTotalBytes: 3.5 * 1024 * 1024,
  /** 画面側で縮めるときの、長い辺の上限（px）。型番のシールや見積書の文字が読める大きさ */
  maxEdge: 1600,
  /**
   * 選べる形式。HEIC（iPhone の写真の形式）は入れない：入れないと、選んだときに iPhone が JPEG に変えて渡す。
   * HEIC のまま受け取ると、画面側で縮める処理が、ブラウザによっては読めない（Android・Windows・古い iOS など）
   */
  accept: "image/jpeg,image/png,image/webp",
} as const;

export type InquiryState = {
  status: "idle" | "error" | "success" | "unavailable";
  /** 画面の上部に出すメッセージ */
  message?: string;
  errors?: Partial<Record<InquiryField | "photos", string>>;
  /** 入力し直しを防ぐため、検査に落ちたときは入力値を返す */
  values?: Partial<Record<InquiryField, string>>;
  /** 送信が成功したときに、終わった画面で使うもの（選んだ工事の短い名前・受付の確認のメールを送るか・メールでの返信を希望したか） */
  receipt?: { topicKey: string; autoReply: boolean; prefersEmail: boolean };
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
