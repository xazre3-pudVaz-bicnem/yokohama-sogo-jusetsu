import { inquiryTopicKeys } from "@/data/services";
import type { Inquiry } from "@/lib/contact";
import { INQUIRY_FIELDS, PREF_EMAIL, inquiryLabels, nextSteps, prepItemsFor } from "@/lib/contact-fields";
import { lineUrl, officeAddressWithPostal, primaryPhone, receptionHours, siteConfig } from "@/lib/site";

/**
 * お問い合わせのメールの文（会社に届くお知らせと、お客様に送る受付の確認）。送る処理は app/contact/actions.ts。
 * ここは文を組み立てるだけ（ネットにつながない・時刻は引数で受け取る）。`npx tsx scripts/contact-selftest.ts` が確かめる。
 * 太陽光発電の専門サイトの lib/contact-mail.ts と同じ考え方（2026-12-26 に、このサイトにも入れた）。
 *
 * - 会社に届くお知らせの「お電話で伺うこと」：最初のお電話で、そのまま順番に聞ける控え。
 *   お知らせへの返信はお客様に届く（reply_to）ので、引用されても困らない言い方だけにする。
 * - お客様への確認のメール：入力された文章・お名前・電話番号・ご住所は入れない（まちがったアドレスに届いても、個人の情報が渡らないように。
 *   第三者のアドレスを入れて、文章を送りつける使い方もできないように）。受け取り先のアドレス（CONTACT_TO_EMAIL）も書かない。
 */
export type Mail = { subject: string; text: string };

/** 1行に入る文字から、改行などの制御文字を除く（件名・差出人に入るもの） */
export function oneLine(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]+/g, " ").trim();
}

export function receivedAt(now: Date): string {
  return now.toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" });
}

/* ------------------------------------------------------------------ */
/* 最初のお電話で伺うこと（相談したい工事ごと）                            */
/* ------------------------------------------------------------------ */

const CALL_BUILDING = "建物のこと（一戸建て・マンション、持ち家・賃貸、築年数）";
const CALL_WHEN = "いつごろまでに工事をしたいか（きっかけも）";
const CALL_COMMON = ["いまの状態と、気になっていること", CALL_BUILDING, CALL_WHEN];
const CALL_SURVEY = "現地調査のご希望の日（2〜3日）と、当日お話を伺う方";
const CALL_WATER = ["いまの症状（お湯が出ない・ぬるい・水漏れ・エラー番号）と、いつからか", "いまの機器の型番と、使っている年数", "設置の場所（屋外の壁・ベランダ・玄関横の扉の中など）", CALL_BUILDING];
const CALL_PAINT = ["前に塗り替えた時期と、建物の階数・築年数", "ひび割れ・はがれ・雨漏りがあるか", "屋根・外壁・雨どいのどこまで考えているか", "ほかに見積もりを取っているか", CALL_WHEN];
const CALL_SOLAR = ["建物のこと（一戸建てか・築年数・階数・屋根材）", "毎月の電気料金と、昼に家で電気を使う時間", "太陽光・蓄電池がすでにあるか（設置した年）", CALL_WHEN];
const CALL_BY_TOPIC: Record<string, string[]> = {
  "water-heater": CALL_WATER,
  ecocute: CALL_WATER,
  "ene-farm": CALL_WATER,
  "air-conditioner": ["取り付け・交換・修理のどれか（症状があれば、いつからか）", "部屋の広さと、室外機の置き場所・台数", "いまの機器の型番と、使っている年数", CALL_BUILDING],
  "exterior-painting": CALL_PAINT,
  "roof-painting": CALL_PAINT,
  solar: CALL_SOLAR,
  "storage-battery": CALL_SOLAR,
  business: ["会社名・店舗名と、ご担当の方", "工事をしたい内容と、場所・台数", "工事ができる時間帯（営業時間・休みの日）", CALL_WHEN],
};

/** 最初のお電話で伺うこと。どの相談でも、最後は現地調査の日を決めるところまで */
export function callChecklist(topicLabel: string): string[] {
  const key = inquiryTopicKeys[topicLabel] ?? "";
  return [...(Object.hasOwn(CALL_BY_TOPIC, key) ? CALL_BY_TOPIC[key] : CALL_COMMON), CALL_SURVEY];
}

/* ------------------------------------------------------------------ */
/* 会社に届くお知らせ                                                    */
/* ------------------------------------------------------------------ */

export function staffMail(d: Inquiry, photoCount: number, now: Date): Mail {
  const byEmail = d.contactPref === PREF_EMAIL;
  const rows = INQUIRY_FIELDS.map((k) => `■ ${inquiryLabels[k]}\n${d[k] || "（未入力）"}`).join("\n\n");
  return {
    subject: `【お問い合わせ】${oneLine(d.topic)}｜${oneLine(d.name)} 様`,
    text: [
      `${siteConfig.name}の公式サイトから、お問い合わせがありました。${byEmail ? "\nメールでの返信をご希望です。" : ""}`,
      rows,
      `■ 添付の写真\n${photoCount ? `${photoCount}枚` : "なし"}`,
      `────────\n${byEmail ? "メールで伺うこと" : "お電話で伺うこと"}\n${callChecklist(d.topic).map((c) => `□ ${c}`).join("\n")}`,
      `────────\n受付日時：${receivedAt(now)}`,
    ].join("\n\n"),
  };
}

/* ------------------------------------------------------------------ */
/* お客様への受付の確認                                                  */
/* ------------------------------------------------------------------ */

export function customerMail(d: Pick<Inquiry, "topic" | "contactPref">, photoCount: number, now: Date): Mail {
  const phone = primaryPhone();
  const line = lineUrl();
  const hours = receptionHours();
  const blocks = [
    `お問い合わせをいただき、ありがとうございます。\n${siteConfig.name}です。\n次の内容で受け付けました。`,
    `■ 相談したい工事\n${d.topic}\n\n■ 受付日時\n${receivedAt(now)}\n\n■ 添付の写真\n${photoCount ? `${photoCount}枚` : "なし"}`,
    `────────\nこれからの流れ\n${nextSteps(d.contactPref === PREF_EMAIL).map((s, i) => `${i + 1}. ${s.title}：${s.body}`).join("\n")}`,
    `お手元にあると、お話が早いもの（なくても、ご相談いただけます）\n${prepItemsFor(inquiryTopicKeys[d.topic] ?? "").map((p) => `・${p}`).join("\n")}`,
    ...(line ? [`写真は、LINE でもお送りいただけます（お名前を添えてください）。\n${line}${siteConfig.social.lineId ? `\nID：${siteConfig.social.lineId}` : ""}`] : []),
    ...(phone ? [`お急ぎの場合は、お電話でもお問い合わせください。\n${phone}${hours ? `（受付 ${hours}）` : ""}`] : []),
    [
      "────────",
      "このメールは、お問い合わせのフォームに入力されたメールアドレスに、自動でお送りしています。",
      "送信専用のアドレスのため、ご返信いただいても届きません。",
      "お心当たりのない場合は、お手数ですが、このメールを破棄してください。",
      "",
      siteConfig.name,
      siteConfig.productionUrl,
      officeAddressWithPostal("totsuka"),
    ].join("\n"),
  ];
  return { subject: `【${siteConfig.name}】お問い合わせを受け付けました`, text: blocks.join("\n\n") };
}

/* ------------------------------------------------------------------ */
/* 受付の確認を送る回数の上限                                             */
/* ------------------------------------------------------------------ */

/**
 * 同じ相手（メールアドレス・送信元）に、続けて何通も送らないための数え方。
 * 覚えておくのはサーバーの1つの実行環境の中だけ（Vercel では、環境が替わると数え直しになる）。会社へのお知らせは、この上限で止めない。
 */
export function createSendLimiter(max: number, windowMs: number): (key: string, now?: number) => boolean {
  const hits = new Map<string, number[]>();
  return (key, now = Date.now()) => {
    if (hits.size > 5000) for (const [k, t] of hits) if (t.every((x) => now - x > windowMs)) hits.delete(k);
    const recent = (hits.get(key) ?? []).filter((t) => now - t <= windowMs);
    if (recent.length >= max) {
      hits.set(key, recent);
      return false;
    }
    hits.set(key, [...recent, now]);
    return true;
  };
}
