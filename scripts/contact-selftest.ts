// お問い合わせフォームの試験（ネットにはつながない・メールは送らない）。
//   npx tsx scripts/contact-selftest.ts
// 確かめること：入力の検査（必須は3つだけ・「メールでの返信を希望」のときのメールアドレス）、写真の検査、
// 会社に届くお知らせとお客様への受付の確認の文、受付の確認を送る回数の上限。
import assert from "node:assert/strict";
import { inquiryTopicKeys, inquiryTopics } from "../data/services";
import { checkPhotos, inquirySchema, type Inquiry } from "../lib/contact";
import { CONTACT_PREFS, INQUIRY_FIELDS, PHOTO_RULES, PREF_EMAIL, contactHref, inquiryLabels, messageExampleFor, nextSteps, prepItemsFor } from "../lib/contact-fields";
import { callChecklist, createSendLimiter, customerMail, oneLine, staffMail } from "../lib/contact-mail";
import { lineUrl, primaryPhone, siteConfig } from "../lib/site";

let n = 0;
const tests: [string, () => void | Promise<void>][] = [];
const test = (name: string, fn: () => void | Promise<void>) => tests.push([name, fn]);

const base = { topic: inquiryTopics[0], name: "試験 太郎", tel: "045-000-0000", contactPref: "", message: "", email: "", address: "" };
const errorsOf = (v: Record<string, string>) => {
  const r = inquirySchema.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => String(i.path[0]));
};

/* 1. 入力の検査 */
test("必須は、相談したい工事・お名前・電話番号の3つだけ", () => {
  assert.deepEqual(errorsOf(base), []);
  assert.deepEqual([...new Set(errorsOf({ ...base, topic: "", name: "", tel: "" }))].sort(), ["name", "tel", "topic"]);
});
test("電話番号は、全角・括弧つきでもよい", () => {
  for (const tel of ["０４５－０００－００００", "（０４５）０００−００００", "09000000000", "+81 45-000-0000"]) assert.deepEqual(errorsOf({ ...base, tel }), [], tel);
  for (const tel of ["045", "でんわ", "0000"]) assert.deepEqual(errorsOf({ ...base, tel }), ["tel"], tel);
});
test("ご連絡の方法は、選択肢のどれか（空でもよい）", () => {
  for (const p of CONTACT_PREFS) assert.deepEqual(errorsOf({ ...base, contactPref: p, email: "test@example.com" }), [], p);
  assert.deepEqual(errorsOf({ ...base, contactPref: "夜中に電話" }), ["contactPref"]);
});
test("メールでの返信を希望するときは、メールアドレスが要る", () => {
  assert.deepEqual(errorsOf({ ...base, contactPref: PREF_EMAIL }), ["email"]);
  assert.deepEqual(errorsOf({ ...base, contactPref: PREF_EMAIL, email: "ｔｅｓｔ＠example.com" }), []);
  for (const email of ["まちがい", "a@b", "a@example.com, b@example.com", "名前 <a@example.com>"]) assert.deepEqual(errorsOf({ ...base, email }), ["email"], email);
});
test("お電話の時間帯は、電話の受付時間（lib/site.ts）の中", () => {
  const open = Number(siteConfig.contact.opens.slice(0, 2));
  const close = Number(siteConfig.contact.closes.slice(0, 2));
  for (const p of CONTACT_PREFS) for (const m of p.matchAll(/(\d+)時/g)) assert.ok(Number(m[1]) >= open && Number(m[1]) <= close, `${p}：受付時間は ${open}時〜${close}時`);
});

/* 2. 写真の検査 */
const jpeg = (bytes: number) => {
  const b = new Uint8Array(bytes);
  b.set([0xff, 0xd8, 0xff, 0xe0]);
  return new File([b], "../../evil.php", { type: "text/html" });
};
test("写真：枚数・大きさ・中身を確かめ、名前は付け直す", async () => {
  const none = await checkPhotos([]);
  assert.ok(none.ok && none.photos.length === 0);
  const ok = await checkPhotos([jpeg(2000), jpeg(3000)]);
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual(ok.photos.map((p) => p.filename), ["photo-1.jpg", "photo-2.jpg"]);
  const many = await checkPhotos(Array.from({ length: PHOTO_RULES.maxFiles + 1 }, () => jpeg(1000)));
  assert.ok(!many.ok && many.message.includes("4枚"));
  assert.ok(!(await checkPhotos([jpeg(PHOTO_RULES.maxFileBytes + 1)])).ok);
  assert.ok(!(await checkPhotos([jpeg(1.4 * 1024 * 1024), jpeg(1.4 * 1024 * 1024), jpeg(1.4 * 1024 * 1024)])).ok);
  const pdf = await checkPhotos([new File([new TextEncoder().encode("%PDF-1.7 ....................")], "x.jpg", { type: "image/jpeg" })]);
  assert.ok(!pdf.ok && pdf.message.includes("PDF"));
});

/* 3. 会社に届くお知らせ */
const now = new Date("2026-12-25T05:30:00Z");
const full: Inquiry = { ...base, contactPref: CONTACT_PREFS[1], message: "交換の見積もりをお願いします。", email: "test@example.com", address: "横浜市戸塚区上倉田町" };
test("お知らせに、入力されたすべての項目と、お電話で伺うことが入る", () => {
  const m = staffMail(full, 2, now);
  for (const k of INQUIRY_FIELDS) assert.ok(m.text.includes(`■ ${inquiryLabels[k]}\n${full[k]}`), inquiryLabels[k]);
  assert.ok(m.text.includes("■ 添付の写真\n2枚"));
  assert.ok(m.text.includes("お電話で伺うこと"));
  assert.ok(m.text.includes("2026年12月25日") && m.text.includes("14:30"), m.text);
});
test("メールでの返信を希望した方のお知らせは、はじめにそう書き、電話で伺うとは書かない", () => {
  const m = staffMail({ ...full, contactPref: PREF_EMAIL }, 0, now).text;
  assert.ok(m.split("\n\n")[0].includes("メールでの返信をご希望です。"), m);
  assert.ok(m.includes("メールで伺うこと") && !m.includes("お電話で伺うこと"), m);
});
test("未入力の項目は「（未入力）」・件名に改行が入らない", () => {
  assert.ok(staffMail(base, 0, now).text.includes("■ ご連絡の方法・時間帯\n（未入力）"));
  assert.equal(oneLine("山田\r\nBcc: x@example.com"), "山田 Bcc: x@example.com");
  assert.ok(!/[\r\n]/.test(staffMail({ ...full, name: "山田\r\n太郎" }, 0, now).subject));
});
test("お電話で伺うことは、工事の種類ごとにあり、最後は現地調査の日", () => {
  for (const t of inquiryTopics) {
    const c = callChecklist(t);
    assert.ok(c.length >= 4 && c.length <= 8, `${t}：${c.length}個`);
    assert.ok(c.at(-1)!.includes("現地調査"), t);
    assert.equal(new Set(c).size, c.length, `${t}：重なり`);
  }
});

/* 4. お客様への受付の確認 */
test("受付の確認に、入力された個人の情報・文章・会社の受け取り先が入らない", () => {
  process.env.CONTACT_TO_EMAIL = "to@example.invalid";
  for (const t of inquiryTopics) {
    const m = customerMail({ ...full, topic: t }, 1, now);
    const all = `${m.subject}\n${m.text}`;
    for (const v of [full.name, full.tel, full.email, full.address, full.message, "to@example.invalid", "undefined", "null", "[object"]) assert.ok(!all.includes(v), `${t}：「${v}」が入っています`);
    assert.ok(all.includes(t), t);
    assert.ok(!/[\r\n]/.test(m.subject));
    for (const p of prepItemsFor(inquiryTopicKeys[t] ?? "")) assert.ok(all.includes(p), p);
    for (const s of nextSteps()) assert.ok(all.includes(s.body), s.body);
    // 約束・最上級・急がせる言い方をしない
    for (const b of ["必ず", "絶対", "最安", "No.1", "今だけ", "お早めに", "営業日以内", "時間以内"]) assert.ok(!all.includes(b), `${t}：「${b}」`);
  }
  delete process.env.CONTACT_TO_EMAIL;
});
test("受付の確認に、LINE・お電話・会社名・サイトの URL が入る", () => {
  const all = customerMail(full, 0, now).text;
  for (const v of [lineUrl(), siteConfig.social.lineId, primaryPhone(), siteConfig.name, siteConfig.productionUrl, "送信専用"]) assert.ok(all.includes(v), v);
});
test("メールでの返信を希望した方への流れに、お電話と書かない", () => {
  const step = nextSteps(true)[1].body;
  assert.ok(step.includes("メールで") && !step.includes("お電話"), step);
  assert.ok(customerMail({ ...full, contactPref: PREF_EMAIL }, 0, now).text.includes(step));
  assert.ok(customerMail(full, 0, now).text.includes(nextSteps(false)[1].body));
});

/* 5. 記入例・用意するもの・リンク */
test("記入例と用意するものは、すべての選択肢にあり、金額・約束を書かない", () => {
  for (const t of inquiryTopics) {
    const key = inquiryTopicKeys[t] ?? "";
    assert.ok(messageExampleFor(key).startsWith("例："), t);
    assert.ok(prepItemsFor(key).length >= 2, t);
    for (const s of [messageExampleFor(key), ...prepItemsFor(key)]) assert.ok(!/[0-9０-９,]+\s*(円|万)/.test(s), s);
  }
  // 選択肢に無い名前（URL を書き換えたときなど）でも落ちない
  for (const key of ["", "constructor", "__proto__"]) assert.ok(prepItemsFor(key).length >= 2 && messageExampleFor(key).startsWith("例："), key);
});
test("フォームへのリンクの形", () => {
  assert.equal(contactHref("toilet"), "/contact?topic=toilet#form");
  assert.equal(contactHref(), "/contact#form");
});

/* 6. 送る回数の上限 */
test("同じ相手には、決めた数まで。時間がたてばまた送れる", () => {
  const allow = createSendLimiter(2, 1000);
  assert.deepEqual([allow("a", 0), allow("a", 10), allow("a", 20), allow("b", 20), allow("a", 1500)], [true, true, false, true, true]);
});

void (async () => {
  for (const [name, fn] of tests) {
    try {
      await fn();
      n++;
    } catch (e) {
      console.error(`NG  ${name}\n${e instanceof Error ? e.message : String(e)}`);
      process.exitCode = 1;
    }
  }
  console.log(process.exitCode ? "\nNG があります" : `\nすべて合格（${n}件）`);
})();
