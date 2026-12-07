/**
 * Vercel Cron の自動投稿（lib/blog-generator/daily.ts）を、メモリーの中の Blob で通しで確かめる（npm run blog:e2e-blob）。
 * API は呼ばない（確認用の原稿 scripts/fixtures/blog-good.json・blog-bad.json を使う）。ネットワークにも出ない。
 * 今日の日付にも、content/blog の記事の日付にも左右されない（試験の「今日」は、どの記事の日付とも重ならない日を選ぶ）。
 *
 *   1. 公開 … 記事が blog/posts/<今日>/<slug>.md に置かれ、鍵が残らない。置いた Markdown はサイトと同じ読み方で読める
 *   2. 1日1本 … 2回目は見送り。同時に2つ動かしても公開は1本。新しい鍵があれば見送り（題材を指定した回も奪わない）、15分より古い鍵は引き継ぐ
 *   3. 不合格 … 保存しない・下書きにもしない。原稿と指摘は、その題材の実行の記録（failed-<題材>）にだけ残す。鍵は消す
 *   4. 時間の上限 … 時間が無ければ API を呼ばずに止める。続きの状態を置き、次の回が続きから直す（書いた回数を引き継ぐ）
 *   5. 合わせ方 … 同じ slug は updatedAt の新しい方（同じ日なら Git）。今日より先の記事は出さない。読めない Blob の記事は外す
 *   6. 実行の記録の名前 … 読み書きが往復する。不合格の題材を、その日の予備の回が避ける
 *   7. 公開の前の点検 … サイトで読めない Markdown・題名の重複を止める
 *   8. 題材の自動補充 … 候補の検査（重なり・事実・形・使えない言葉）、題材が尽きた回のその場の補充と公開、補充の失敗、
 *      30 件以上なら API を呼ばない、Blob の題材のファイルに足す（消さない）、人が決めた題材が先
 *   9. 別の題材で書き直す … 基準を満たさなければ同じ回で別の題材（3つまで）、時間の決まり、予備の回は同じ日の不合格の題材を避ける
 *  10. モデルの切り替え（2026-12-07 夜）… 偽の API（Anthropic の fetch を差し替え。ネットワークには出ない）で、
 *      書く（Sonnet 5.5）・読み直す（Opus 5.5）・題材（Haiku 5.5）の依頼の形、先頭が thinking のブロックの応答の読み方、
 *      max_tokens・refusal で公開しないこと、題材の候補を半分にしたやり直し、400・404 のときだけ前のモデル（Opus 5.5）と
 *      これまでの依頼の形でやり直す安全網（modelFallback）、429・500 ではやり直さないこと
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { getLocalPosts, mergePosts, parsePost, readBlobPosts, type Post } from "@/lib/blog";
import { seoPages } from "@/data/seo-keyword-map";
import { getService, servicePath } from "@/data/services";
import { isHandedOverTopic } from "@/data/specialty";
import { AUTO_TOPICS_PATH, DRAFTS_PREFIX, lockPath, memoryBlobOps, parseRunPath, postPath, POSTS_PREFIX, resumePath, RUNS_PREFIX, runPath, TOPICS_LOCK_PATH } from "@/lib/blog-blob";
import { addToPool, allowedFactSections, buildPool, checkCandidate, readAutoTopics, titleLimit, TopicsResponseSchema, type AutoTopic, type TopicsAsk } from "@/lib/blog-generator/auto-topics";
import { BlobPostStore, LOCK_STALE_MS, prePublishCheck, runDailyPost, runTopicsSlot } from "@/lib/blog-generator/daily";
import { loadFactSheet } from "@/lib/blog-generator/facts";
import { ArticleSchema, generatePost, pickTopic, Session, type ArticleOutput, type GenerateResult, type ResumeState } from "@/lib/blog-generator/generate";
import { topics, type Topic } from "@/lib/blog-generator/topics";
import type { ArticleDraft } from "@/lib/blog-generator/validate";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ○" : "  ×"} ${name}${!ok && detail ? `\n      ${detail.slice(0, 1500)}` : ""}`);
  if (!ok) failed += 1;
}

// API を呼ばないことを確実にする（確認用の原稿の回は API のキーが無くても動く）
delete process.env.ANTHROPIC_API_KEY;
delete process.env.ANTHROPIC_AUTH_TOKEN;
for (const k of ["DRY_RUN", "DRY_RUN_FIXTURE", "TOPIC", "REFRESH", "FORCE", "BLOG_MODE"]) delete process.env[k];

// 確認用の原稿の題材（blog-selftest と同じ）
const TOPIC = "water-heater-error-first-steps";
const fixture = (name: string): ArticleOutput => ArticleSchema.parse(JSON.parse(fs.readFileSync(path.join(process.cwd(), "scripts", "fixtures", name), "utf8")));
const GOOD = fixture("blog-good.json");
const BAD = fixture("blog-bad.json");

// content/blog の写し（確認用の原稿の題材の記事は外す。外さないと「すでにある題材」になる）
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "yokoju-e2e-"));
for (const f of fs.readdirSync(path.join(process.cwd(), "content", "blog"))) {
  if (f.endsWith(".md") && !f.startsWith("_") && f !== `${TOPIC}.md`) fs.copyFileSync(path.join(process.cwd(), "content", "blog", f), path.join(tmp, f));
}
const local = getLocalPosts(tmp);

// 試験の「今日」：どの記事の公開日・更新日とも重ならない日（重なると「今日の記事がある」になる）
const used = new Set(local.flatMap((p) => [p.publishedAt, p.updatedAt]));
let TODAY = "2027-01-15";
while (used.has(TODAY)) TODAY = new Date(Date.parse(`${TODAY}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

type Ops = ReturnType<typeof memoryBlobOps>;
const postsIn = (ops: Ops) => [...ops.files.keys()].filter((p) => p.startsWith(POSTS_PREFIX));

/* ---------- 偽の API（10. で使う。Anthropic の fetch を差し替える。ネットワークには出ない） ---------- */
type Body = Record<string, unknown> & { model?: string; system?: unknown; messages?: { role: string }[]; thinking?: unknown; output_config?: { effort?: string; format?: { type?: string } } };
type Sent = { url: string; beta: string; body: Body };
type Block = { type: "thinking"; thinking: string } | { type: "text"; text: string };
type FakeReply =
  | { kind: "sse"; blocks: Block[]; stop: string; stopDetails?: Record<string, unknown>; usage?: Partial<Record<"input_tokens" | "output_tokens" | "cache_creation_input_tokens" | "cache_read_input_tokens", number>> }
  | { kind: "error"; status: number; type: string; message: string };

/** ストリーミングの応答（SSE）。text のブロックは2つの差分に分けて送る */
function sseBody(r: Extract<FakeReply, { kind: "sse" }>, model: string): string {
  const u = { input_tokens: 5000, output_tokens: 6000, cache_creation_input_tokens: 19000, cache_read_input_tokens: 0, ...r.usage };
  const ev = (type: string, data: Record<string, unknown>) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  let out = ev("message_start", { message: { id: "msg_e2e", type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { ...u, output_tokens: 1 } } });
  r.blocks.forEach((b, index) => {
    if (b.type === "thinking") {
      out += ev("content_block_start", { index, content_block: { type: "thinking", thinking: "", signature: "" } });
      out += ev("content_block_delta", { index, delta: { type: "thinking_delta", thinking: b.thinking } });
      out += ev("content_block_delta", { index, delta: { type: "signature_delta", signature: "e2e-signature" } });
    } else {
      const mid = Math.floor(b.text.length / 2);
      out += ev("content_block_start", { index, content_block: { type: "text", text: "" } });
      out += ev("content_block_delta", { index, delta: { type: "text_delta", text: b.text.slice(0, mid) } });
      out += ev("content_block_delta", { index, delta: { type: "text_delta", text: b.text.slice(mid) } });
    }
    out += ev("content_block_stop", { index });
  });
  out += ev("message_delta", { delta: { stop_reason: r.stop, stop_sequence: null, ...(r.stopDetails ? { stop_details: r.stopDetails } : {}) }, usage: { output_tokens: u.output_tokens } });
  return out + ev("message_stop", {});
}

/** 偽の API を持つ Anthropic。送った依頼（URL・anthropic-beta・本文）を順に残す */
function fakeApi(reply: (body: Body, n: number) => FakeReply) {
  const sent: Sent[] = [];
  const client = new Anthropic({
    apiKey: "e2e-not-a-real-key",
    maxRetries: 0,
    fetch: async (url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Body;
      sent.push({ url: String(url), beta: new Headers(init?.headers).get("anthropic-beta") ?? "", body });
      const r = reply(body, sent.length);
      if (r.kind === "error") return new Response(JSON.stringify({ type: "error", error: { type: r.type, message: r.message } }), { status: r.status, headers: { "content-type": "application/json" } });
      return new Response(sseBody(r, String(body.model)), { status: 200, headers: { "content-type": "text/event-stream" } });
    },
  });
  return { client, sent };
}

/** 先頭に考えた内容（thinking）のブロック、回答は2つの text のブロックに分けた応答 */
const answer = (text: string, usage?: Extract<FakeReply, { kind: "sse" }>["usage"]): FakeReply => {
  const cut = Math.floor(text.length / 3);
  return { kind: "sse", blocks: [{ type: "thinking", thinking: "考えた内容（確認用）" }, { type: "text", text: text.slice(0, cut) }, { type: "text", text: text.slice(cut) }], stop: "end_turn", usage };
};
const isReview = (b: Body) => JSON.stringify(b.system ?? "").includes("事実確認の担当者");
/** キーの順に左右されない比較用の文字列 */
const canon = (x: unknown): string => JSON.stringify(x, (_k, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) : v));
const SAMPLING = ["temperature", "top_p", "top_k"];
/** 送ってはいけないもの（温度などの指定・thinking の budget_tokens・応答の書き出し（prefill））が無い。最後は user の発言 */
const clean = (b: Body) =>
  SAMPLING.every((k) => !(k in b)) && !JSON.stringify(b.thinking ?? {}).includes("budget_tokens") && b.messages?.length === 1 && b.messages[0].role === "user";
/** 事実シートのブロック（system の最後）にキャッシュの印がある */
const cached = (b: Body) => {
  const sys = b.system as { cache_control?: { type?: string } }[] | undefined;
  return Array.isArray(sys) && sys[sys.length - 1]?.cache_control?.type === "ephemeral";
};
/** 2026-12-07 までの依頼の形（Opus 5.5・fallbacks・thinking なし・effort high・betaZodOutputFormat） */
const oldShape = (b: Body, format: unknown) => {
  const { system: _s, messages: _m, ...rest } = b;
  void _s;
  void _m;
  return canon(rest) === canon({ model: "claude-opus-5-5", max_tokens: 64000, fallbacks: "default", output_config: { effort: "high", format: JSON.parse(JSON.stringify(format)) }, stream: true });
};
const run = (ops: Ops, extra: Parameters<typeof runDailyPost>[0] = {}) =>
  runDailyPost({ store: new BlobPostStore(ops, tmp), today: TODAY, topic: TOPIC, force: false, fixtures: [GOOD], ...extra });

async function main() {
  console.log(`（試験の今日：${TODAY}・記事 ${local.length} 本）`);

  console.log("1. 公開");
  const ops = memoryBlobOps();
  const first = await run(ops);
  const saved = postPath(TODAY, TOPIC);
  check("確認用の良い原稿が公開になる", first.status === "published", JSON.stringify({ ...first, log: first.log?.slice(-6) }));
  check(`記事が ${saved} に置かれる`, ops.files.has(saved) && first.location === saved, [...ops.files.keys()].join(" / "));
  check("鍵が残らない", !ops.files.has(lockPath(TODAY)), [...ops.files.keys()].join(" / "));
  const markdown = ops.files.get(saved)?.body ?? "";
  let post: Post | null = null;
  try {
    post = parsePost(markdown, `${TOPIC}.md`);
  } catch (e) {
    check("置いた Markdown を、サイトと同じ読み方で読める", false, String(e));
  }
  if (post) {
    check("置いた Markdown を、サイトと同じ読み方で読める", post.slug === TOPIC && post.publishedAt === TODAY && post.updatedAt === TODAY, `${post.slug} ${post.publishedAt} ${post.updatedAt}`);
    const listed = await new BlobPostStore(ops, tmp).allPosts(TODAY);
    check("公開した記事が、合わせた一覧に入る", listed.some((p) => p.slug === TOPIC), listed.map((p) => p.slug).join(" / "));
  }

  console.log("2. 1日1本・鍵");
  const second = await run(ops, { topic: undefined, force: undefined, fixtures: [GOOD] });
  check("同じ日の2回目（自動の回）は見送る", second.status === "skipped" && /すでに記事を公開または更新/.test(second.reason ?? ""), JSON.stringify(second));
  check("2回目でも記事は1本のまま", postsIn(ops).length === 1);

  const ops2 = memoryBlobOps();
  const both = await Promise.all([run(ops2), run(ops2)]);
  const statuses = both.map((r) => r.status).sort();
  check("同時に2つ動かしても、公開は1本（もう1つは見送り）", statuses.join(",") === "published,skipped", JSON.stringify(both.map((r) => ({ status: r.status, reason: r.reason }))));
  check("同時に動かしたあとも、記事は1本・鍵は残らない", postsIn(ops2).length === 1 && !ops2.files.has(lockPath(TODAY)), [...ops2.files.keys()].join(" / "));

  const ops3 = memoryBlobOps();
  await ops3.create(lockPath(TODAY), JSON.stringify({ runId: "other", startedAt: new Date().toISOString() }), "application/json");
  ops3.age(lockPath(TODAY), 60_000);
  const fresh = await run(ops3);
  check("新しい鍵（ほかの実行中）があれば見送る", fresh.status === "skipped" && /実行中/.test(fresh.reason ?? ""), JSON.stringify(fresh));
  const forcedRun = await run(ops3, { force: true });
  check("題材を指定した回（force）も、実行中の鍵は奪わない", forcedRun.status === "skipped" && /実行中/.test(forcedRun.reason ?? ""), JSON.stringify(forcedRun));
  check("見送った回は、ほかの実行の鍵を消さない", ops3.files.has(lockPath(TODAY)));
  ops3.age(lockPath(TODAY), LOCK_STALE_MS);
  const stale = await run(ops3);
  check("15分より古い鍵（止まった実行の残り）は引き継いで公開する", stale.status === "published", JSON.stringify({ ...stale, log: stale.log?.slice(-6) }));
  check("引き継いだ鍵も、終われば消す", !ops3.files.has(lockPath(TODAY)));

  console.log("3. 不合格");
  const ops4 = memoryBlobOps();
  const bad = await run(ops4, { fixtures: [BAD] });
  check("悪い原稿は不合格（failed）になり、保存しない", bad.status === "failed" && postsIn(ops4).length === 0, JSON.stringify({ status: bad.status, reason: bad.reason }));
  const badRecord = [...ops4.files.entries()].find(([p]) => p.startsWith(RUNS_PREFIX) && p.endsWith(`-failed-${TOPIC}.json`));
  const badBody = badRecord ? (JSON.parse(badRecord[1].body) as { article?: string; problems?: string[] }) : null;
  check("不合格の原稿と理由は、その題材の実行の記録（failed-<題材>）にだけ残す", !!badBody && (badBody.article ?? "").includes("slug:") && (badBody.problems?.length ?? 0) > 0, [...ops4.files.keys()].join(" / "));
  check("下書き（blog/drafts/）は作らない", ![...ops4.files.keys()].some((p) => p.startsWith(DRAFTS_PREFIX)));
  check("不合格でも鍵は消す", !ops4.files.has(lockPath(TODAY)));

  console.log("4. 時間の上限");
  const resumeOf = (over: Partial<ResumeState>): ResumeState => ({ v: 1, date: TODAY, mode: "new", slug: TOPIC, attempts: 2, out: BAD, problems: ["前の回の指摘"], pendingReview: false, cost: 0.5, log: ["（前の回の記録）"], ...over });
  const noTime = await generatePost({ posts: local, today: TODAY, topic: TOPIC, force: false, deadline: Date.now() + 1_000, dryRun: true });
  check("時間が無ければ、API を呼ばずに止める（原稿が無いので続きの状態も無い）", noTime.status === "rejected" && !!noTime.timedOut && !noTime.resume && noTime.attempts === 0, JSON.stringify({ ...noTime, log: undefined }));
  const carry = await generatePost({ posts: local, today: TODAY, resume: resumeOf({}), deadline: Date.now() + 1_000, dryRun: true });
  check(
    "続きの回でも時間が無ければ、書いた回数と指摘をそのまま引き継いで止める",
    carry.status === "rejected" && !!carry.timedOut && carry.resume?.attempts === 2 && carry.resume.problems[0] === "前の回の指摘" && carry.slug === TOPIC,
    JSON.stringify({ ...carry, log: undefined }),
  );

  const ops5 = memoryBlobOps();
  const fake = (async () => ({ status: "rejected", mode: "new", slug: TOPIC, reason: "関数の時間の上限が近いため止めました", attempts: 2, cost: 0.5, log: ["x"], timedOut: true, resume: resumeOf({}) }) satisfies GenerateResult) as typeof generatePost;
  const timed = await run(ops5, { topic: undefined, force: undefined, generate: fake });
  check("時間の上限で止めた回は、続きの状態を置く（下書きにはしない）", timed.status === "failed" && !!timed.timedOut && timed.resumeSaved === true && ops5.files.has(resumePath(TODAY)), JSON.stringify({ ...timed, log: undefined }));
  check("時間の上限で止めた回も、鍵は消す", !ops5.files.has(lockPath(TODAY)));
  const cont = await run(ops5, { topic: undefined, force: undefined, slot: "backup", fixtures: [GOOD] });
  check("次の回は、続きから直して公開する（書いた回数を引き継ぐ）", cont.status === "published" && cont.resumed === true && cont.attempts === 3 && cont.slug === TOPIC, JSON.stringify({ ...cont, log: cont.log?.slice(-4) }));
  check("前の回の記録も、続きの回の記録に入る", (cont.log ?? []).includes("（前の回の記録）"));
  check("公開したら、続きの状態を消す", !ops5.files.has(resumePath(TODAY)) && postsIn(ops5).length === 1, [...ops5.files.keys()].join(" / "));

  const ops6 = memoryBlobOps();
  await ops6.create(resumePath(TODAY), JSON.stringify(resumeOf({ out: GOOD, attempts: 5, problems: [], pendingReview: true })), "application/json");
  const review = await run(ops6, { topic: undefined, force: undefined, fixtures: [] });
  check("読み直しの前で止めた原稿は、書かずに検査と読み直しから続ける（上限の5回目でも）", review.status === "published" && review.attempts === 5, JSON.stringify({ ...review, log: review.log?.slice(-4) }));
  const ops7 = memoryBlobOps();
  await ops7.create(resumePath("2000-01-01"), JSON.stringify(resumeOf({ date: "2000-01-01" })), "application/json");
  await ops7.create(resumePath(TODAY), JSON.stringify({ ...resumeOf({}), date: "2000-01-01" }), "application/json");
  const other = await new BlobPostStore(ops7, tmp).readResume(TODAY);
  check("ほかの日の続きの状態は使わない", other === null);

  console.log("5. 合わせ方");
  // 記事のデータの見本は、1. で置いた記事（content/blog の記事の有無・日付に左右されない）
  const base = post ?? local[0];
  if (!base) throw new Error("合わせ方の試験に使う記事がありません（1. の公開に失敗しています）");
  const at = (p: Post, title: string, publishedAt: string, updatedAt: string): Post => ({ ...p, title, publishedAt, updatedAt });
  const git = at(base, "git", "2026-10-01", "2026-10-05");
  const newer = mergePosts([git], [at(base, "blob-old", "2026-10-01", "2026-10-03"), at(base, "blob-new", "2026-10-01", "2026-10-09")], TODAY);
  check("同じ slug は updatedAt の新しい方（Blob が新しければ Blob）", newer.length === 1 && newer[0].title === "blob-new", newer.map((p) => p.title).join(" / "));
  const tie = mergePosts([git], [at(base, "blob-tie", "2026-10-01", "2026-10-05")], TODAY);
  check("updatedAt が同じ日なら Git を出す", tie.length === 1 && tie[0].title === "git", tie.map((p) => p.title).join(" / "));
  const tomorrow = new Date(Date.parse(`${TODAY}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const future = mergePosts([], [at(base, "future", tomorrow, tomorrow)], TODAY);
  check("今日より先の日付の記事は出さない", future.length === 0);
  const readable = await readBlobPosts(
    [
      { pathname: postPath(TODAY, TOPIC), etag: "a", uploadedAt: new Date().toISOString(), size: 1 },
      { pathname: postPath(TODAY, "broken"), etag: "b", uploadedAt: new Date().toISOString(), size: 1 },
    ],
    async (e) => (e.pathname.endsWith("broken.md") ? "---\ntitle: 壊れた記事\n---\n本文" : markdown),
  );
  check("読めない Blob の記事は、その1本だけ外す", readable.length === 1 && readable[0].slug === TOPIC, readable.map((p) => p.slug).join(" / "));

  console.log("6. 実行の記録");
  const name = runPath(TODAY, "092000", "main", "draft", TOPIC);
  const parsed = parseRunPath(name);
  check("記録の名前が往復する", parsed?.date === TODAY && parsed.time === "092000" && parsed.slot === "main" && parsed.status === "draft" && parsed.topicId === TOPIC, `${name} → ${JSON.stringify(parsed)}`);
  check("題材に使えない文字は、名前に入れない", parseRunPath(runPath(TODAY, "092000", "main", "failed", "../x y"))?.topicId === undefined);
  const ops8 = memoryBlobOps();
  const store8 = new BlobPostStore(ops8, tmp);
  await store8.record(TODAY, "092000", "main", "failed", TOPIC, { status: "failed" });
  await store8.record(TODAY, "092100", "main", "published", "other-topic", { status: "published" });
  await store8.record(TODAY, "092200", "main", "draft", "legacy-draft-topic", { status: "draft" });
  await store8.record(TODAY, "092300", "main", "failed", undefined, { status: "failed" });
  const rejected = await store8.rejectedToday(TODAY);
  check("その日に不合格だった題材（failed-<題材>・12/7 までの draft-<題材>）だけを避ける", rejected.has(TOPIC) && rejected.has("legacy-draft-topic") && !rejected.has("other-topic") && rejected.size === 2, [...rejected].join(" / "));
  const auto = pickTopic(local);
  const avoided = auto ? pickTopic(local, undefined, new Set([auto.slug])) : null;
  check("避ける題材を渡すと、次の題材を選ぶ", !auto || avoided?.slug !== auto.slug, `${auto?.slug} → ${avoided?.slug}`);

  console.log("7. 公開の前の点検");
  const draft = { slug: TOPIC } as ArticleDraft;
  const okGate = prePublishCheck(draft, markdown, local, TODAY);
  check("良い記事は点検に通る", okGate.length === 0, okGate.join(" / "));
  const brokenGate = prePublishCheck(draft, markdown.replace(/^category: .*$/m, "category: no-such-category"), local, TODAY);
  check("サイトで読めない記事（カテゴリが無い）は止める", brokenGate.length > 0 && /読めません/.test(brokenGate[0]), brokenGate.join(" / "));
  const other1 = local[0];
  const dupGate = other1 ? prePublishCheck(draft, markdown.replace(/^title: .*$/m, `title: ${JSON.stringify(other1.title)}`), local, TODAY) : ["（記事なし）"];
  check("ほかの記事と同じ題名は止める", dupGate.some((p) => p.includes("題名が")), dupGate.join(" / "));

  console.log("8. 題材の自動補充");
  const sheet = loadFactSheet();
  const limits = titleLimit(local.map((p) => p.title));
  const ctx = { sheet, titleLimit: limits.limit, allowedSections: allowedFactSections(sheet), now: "2026-12-07T00:00:00.000Z" };
  console.log(`      （題名の近さ：公開済みの記事 ${limits.titles} 本の題名どうしの最大 ${limits.maxPair} → しきい値 ${limits.limit}）`);
  check("題名の近さのしきい値は、記事の題名どうしの最大値＋0.05 と 0.5 の小さい方", Math.abs(limits.limit - Math.min(0.5, limits.maxPair + 0.05)) < 0.002 && limits.limit > 0.2, JSON.stringify(limits));
  // 合格する候補（確認用。事実シートの文をそのまま抜き出している）
  const GOOD_CAND = {
    slug: "e2e-auto-equipment-trouble-memo",
    cluster: "housing-equipment",
    keyword: "住まい 設備 不具合 伝え方",
    intent: "住まいの設備の不具合を、工事の業者に正しく伝える方法を知りたい",
    searchIntent: "know",
    titleHint: "設備の調子が悪いとき、問い合わせの前に書き留めておくメモ",
    angle: ["型番と症状を書き留める", "症状が出る場面を写真に残す", "連絡の手段を選ぶ"],
    services: ["other"],
    areas: [],
    works: [],
    facts: ["ガス給湯器・エアコンの標準使用期間"],
    factsUsed: ["設計上の標準使用期間は、メーカーが決める値で、保証の期間や寿命を約束するものではない", "お見積もりは無料。現地調査にうかがう。"],
  };
  const staticOpen = topics.find((t) => !local.some((p) => p.slug === t.slug) && !isHandedOverTopic(t.cluster, t.keyword))!;
  const pool0 = () => buildPool(local, []);
  const good = checkCandidate(GOOD_CAND, ctx, pool0());
  check("事実シートの文をそのまま使った、重ならない候補は合格", !!good.topic && good.topic.source === "auto" && good.topic.priority === "P2", good.problems.join(" / "));
  const reject = (name: string, cand: unknown, word: string) => {
    const r = checkCandidate(cand, ctx, pool0());
    check(name, !r.topic && r.problems.some((p) => p.includes(word)), r.problems.join(" / ") || "（合格してしまった）");
  };
  reject("主キーワードが人が決めた題材と同じなら捨てる", { ...GOOD_CAND, keyword: staticOpen.keyword }, "担当しています");
  reject("主キーワードが固定ページの検索語と同じなら捨てる", { ...GOOD_CAND, keyword: seoPages.find((p) => p.url.startsWith("/service/"))!.primaryKeyword }, "担当しています");
  reject("題名が公開済みの記事と近ければ捨てる", { ...GOOD_CAND, titleHint: local[0].title }, "題名が");
  reject("検索意図が公開済みの記事と近ければ捨てる", { ...GOOD_CAND, intent: local[0].intent }, "検索意図が");
  reject("slug が公開済みの記事と同じなら捨てる", { ...GOOD_CAND, slug: local[0].slug }, "slug がすでに");
  reject("事実シートに無い文を factsUsed に書いたら捨てる", { ...GOOD_CAND, factsUsed: ["当社は施工件数が地域でいちばん多い会社です"] }, "factsUsed");
  reject("事実シートに無い節を facts に書いたら捨てる", { ...GOOD_CAND, facts: ["存在しない節"] }, "facts に書けない節");
  reject("年度で変わる制度の節は facts に使わせない", { ...GOOD_CAND, facts: ["給湯省エネ2026事業"] }, "facts に書けない節");
  reject("題材の指示に、使える節に無い数値があれば捨てる", { ...GOOD_CAND, angle: ["交換の目安は15年", "型番を書き留める", "写真を残す"] }, "数値");
  reject("形が違う候補（項目が足りない）は捨てる", { slug: "e2e-broken-shape", keyword: "確認 用" }, "形が正しくありません");
  reject("使えない表現（徹底解説）があれば捨てる", { ...GOOD_CAND, titleHint: "住まいの設備の不具合の伝え方を徹底解説" }, "使えない表現");
  reject("時期・価格の語（キャンペーン・相場）があれば捨てる", { ...GOOD_CAND, angle: ["交換の相場を知る", "型番を書き留める", "写真を残す"] }, "時期・価格");
  reject("専門サイトが書く題材（給湯器）は捨てる", { ...GOOD_CAND, keyword: "給湯器 不具合 伝え方" }, "専門サイト");
  reject("専門サイトが書く工事を主なサービスにしたら捨てる", { ...GOOD_CAND, services: ["air-conditioner"] }, "専門サイト");
  reject("補助金のカテゴリは自動では足さない", { ...GOOD_CAND, cluster: "subsidy" }, "補助金");
  reject("存在しないサービスは捨てる", { ...GOOD_CAND, services: ["no-such-service"] }, "サービスが一覧に");
  const pool8 = buildPool(local, []);
  const first8 = checkCandidate(GOOD_CAND, ctx, pool8);
  if (first8.topic) addToPool(pool8, first8.topic);
  const twin = checkCandidate({ ...GOOD_CAND, slug: "e2e-auto-equipment-trouble-memo-2" }, ctx, pool8);
  check("同じ回のほかの候補と主キーワードが同じなら捨てる", !!first8.topic && !twin.topic && twin.problems.some((p) => p.includes("担当しています")), twin.problems.join(" / "));

  // 題材が尽きた回：その場で補充し、足した題材で書いて公開する
  const AUTO_ARTICLE: ArticleOutput = {
    ...GOOD,
    body: `${GOOD.body}\n\n設備ごとの工事の案内は、[サービス一覧](/service)と[その他住宅設備工事のページ](${servicePath(getService("other")!)})にまとめています。`,
  };
  let asked = 0;
  const mockAsk: TopicsAsk = async () => {
    asked += 1;
    return {
      candidates: [
        GOOD_CAND,
        { ...GOOD_CAND, slug: "e2e-auto-dup-keyword", keyword: staticOpen.keyword },
        { ...GOOD_CAND, slug: "e2e-auto-unknown-fact", keyword: "確認 用 事実 無し", factsUsed: ["事実シートに無い文をここに書きました"] },
        { slug: "e2e-auto-bad-shape" },
        { ...GOOD_CAND, slug: "e2e-auto-banned-word", keyword: "確認 用 使えない 言葉", titleHint: "設備の困りごとの連絡を徹底解説するまとめ" },
      ],
    };
  };
  const ops9 = memoryBlobOps();
  const filled = await run(ops9, { topic: undefined, force: undefined, mode: "new", curatedTopics: [], topicsAsk: mockAsk, fixtures: [AUTO_ARTICLE] });
  const saved9 = await readAutoTopics(ops9);
  check("題材が尽きた回は、その場で1回だけ補充する（候補を出させる呼び出しは1回）", asked === 1 && filled.topics?.status === "added" && filled.topics.added === 1 && filled.topics.rejected === 4, JSON.stringify({ asked, topics: filled.topics }));
  check(`合格した題材だけを ${AUTO_TOPICS_PATH} に足す`, saved9.length === 1 && saved9[0].slug === GOOD_CAND.slug && saved9[0].source === "auto" && saved9[0].factsUsed.length === 2, JSON.stringify(saved9.map((t) => t.slug)));
  check("足した題材で記事を書き、公開する（人が決めた題材と同じ検査を通る）", filled.status === "published" && filled.slug === GOOD_CAND.slug && ops9.files.has(postPath(TODAY, GOOD_CAND.slug)), JSON.stringify({ ...filled, log: filled.log?.slice(-6) }));
  const topicsRecords9 = [...ops9.files.keys()].filter((p) => /-topics-added\.json$/.test(p));
  const rec9 = topicsRecords9[0] ? (JSON.parse(ops9.files.get(topicsRecords9[0])!.body) as { accepted?: unknown[]; rejected?: { problems: string[] }[]; titleLimit?: unknown }) : null;
  check("補充の記録（<時刻>-topics-added.json）に、足した題材と捨てた候補の理由を残す", topicsRecords9.length === 1 && rec9?.accepted?.length === 1 && rec9.rejected?.length === 4 && rec9.rejected.every((r) => r.problems.length > 0) && !!rec9.titleLimit, topicsRecords9.join(" / "));
  check("補充の鍵と日の鍵は残らない", !ops9.files.has(TOPICS_LOCK_PATH) && !ops9.files.has(lockPath(TODAY)), [...ops9.files.keys()].join(" / "));

  // 補充の失敗：記事は書かない・公開しない。鍵は残らない。記録は failed
  const ops10 = memoryBlobOps();
  const broken = await run(ops10, {
    topic: undefined,
    force: undefined,
    mode: "new",
    curatedTopics: [],
    topicsAsk: async () => {
      throw new Error("確認用の誤り（API の障害）");
    },
    fixtures: [AUTO_ARTICLE],
  });
  check("補充で誤りが起きたら、その回は失敗（記事は書かない・公開しない）", broken.status === "failed" && postsIn(ops10).length === 0 && broken.topics?.status === "failed", JSON.stringify({ status: broken.status, reason: broken.reason, topics: broken.topics }));
  check("補充の失敗の記録（topics-failed）を残し、鍵は残らない", [...ops10.files.keys()].some((p) => /-topics-failed\.json$/.test(p)) && !ops10.files.has(TOPICS_LOCK_PATH) && !ops10.files.has(lockPath(TODAY)), [...ops10.files.keys()].join(" / "));

  // 題材の補充の回：30 件以上あれば API を呼ばない
  const base8 = staticOpen;
  const plenty: Topic[] = Array.from({ length: 30 }, (_, i) => ({ ...base8, slug: `e2e-open-topic-${i}`, keyword: `確認用 題材 番号${i}`, intent: `確認用の検索意図その${i}について知りたい` }));
  let calls30 = 0;
  const spy: TopicsAsk = async () => {
    calls30 += 1;
    return { candidates: [] };
  };
  const ops11 = memoryBlobOps();
  const enough = await runTopicsSlot({ store: new BlobPostStore(ops11, tmp), today: TODAY, curatedTopics: plenty, ask: spy });
  check("使える題材が 30 件以上なら、API を呼ばずに skipped", enough.status === "skipped" && calls30 === 0 && enough.before >= 30, JSON.stringify({ status: enough.status, before: enough.before, reason: enough.reason }));
  check("見送った回は、補充の鍵を作らない・題材のファイルも書かない", !ops11.files.has(TOPICS_LOCK_PATH) && !ops11.files.has(AUTO_TOPICS_PATH));

  // 30 件未満なら補充する。前からある項目（読めない形のものも）は消さない
  const ops12 = memoryBlobOps();
  const older: AutoTopic = { ...good.topic!, slug: "e2e-older-auto-topic", keyword: "確認 用 古い 題材", intent: "確認用の古い自動の題材の検索意図を知りたい", titleHint: "確認用の古い自動の題材の題名", createdAt: "2026-01-01T00:00:00.000Z" };
  await ops12.create(AUTO_TOPICS_PATH, JSON.stringify({ version: 1, topics: [older, { slug: "e2e-unknown-shape", note: "形の違う項目" }] }), "application/json");
  const few = await runTopicsSlot({ store: new BlobPostStore(ops12, tmp), today: TODAY, curatedTopics: [staticOpen], ask: mockAsk });
  const raw12 = JSON.parse(ops12.files.get(AUTO_TOPICS_PATH)?.body ?? "{}") as { version?: number; topics?: { slug?: string }[] };
  check("使える題材が 30 件未満なら補充する（API は最大2回）", few.status === "added" && few.calls >= 1 && few.calls <= 2 && few.accepted.some((t) => t.slug === GOOD_CAND.slug), JSON.stringify({ status: few.status, calls: few.calls, accepted: few.accepted.map((t) => t.slug), reason: few.reason }));
  check("題材のファイルは足すだけ（前からある項目・読めない形の項目も残す）", raw12.version === 1 && ["e2e-older-auto-topic", "e2e-unknown-shape", GOOD_CAND.slug].every((x) => raw12.topics?.some((t) => t.slug === x)), JSON.stringify(raw12.topics?.map((t) => t.slug)));
  const held = memoryBlobOps();
  await held.create(TOPICS_LOCK_PATH, JSON.stringify({ runId: "other" }), "application/json");
  let heldCalls = 0;
  const busy = await runTopicsSlot({
    store: new BlobPostStore(held, tmp),
    today: TODAY,
    curatedTopics: [],
    ask: async () => {
      heldCalls += 1;
      return { candidates: [] };
    },
  });
  check("ほかの実行が補充中（新しい鍵がある）なら、API を呼ばずに見送る", busy.status === "skipped" && heldCalls === 0 && held.files.has(TOPICS_LOCK_PATH), JSON.stringify({ status: busy.status, reason: busy.reason }));

  // 選ぶ順：人が決めた題材が先。自動の題材は古い順
  const newerAuto: AutoTopic = { ...older, slug: "e2e-newer-auto-topic", keyword: "確認 用 新しい 題材", intent: "確認用の新しい自動の題材の検索意図を知りたい", createdAt: "2026-06-01T00:00:00.000Z" };
  check("人が決めた題材が残っていれば、そちらを先に選ぶ", pickTopic(local, undefined, undefined, [newerAuto, older], [staticOpen])?.slug === staticOpen.slug);
  check("人が決めた題材を使い切ったら、自動の題材を古い順に選ぶ", pickTopic(local, undefined, undefined, [newerAuto, older], [])?.slug === older.slug);
  check(
    "自動の題材も、その日に基準を満たさなかったもの・記事の副キーワードと重なったものは選ばない",
    pickTopic(local, undefined, new Set([older.slug]), [newerAuto, older], [])?.slug === newerAuto.slug &&
      pickTopic([...local, { ...local[0], slug: "e2e-dummy-post", intent: "まったく別の検索意図のダミーです", keywords: ["ダミー 主", older.keyword] }], undefined, undefined, [older], [])?.slug === undefined,
  );

  console.log("9. 別の題材で書き直す（下書きにしない）");
  const ops13 = memoryBlobOps();
  const three = await run(ops13, { topic: undefined, force: undefined, mode: "new", fixtures: [BAD] });
  const failedRecords = [...ops13.files.keys()].filter((p) => p.startsWith(RUNS_PREFIX) && /-main-failed-[a-z0-9-]+\.json$/.test(p));
  check(
    "基準を満たさなければ、同じ回の中で別の題材を試す（3つまで。どれも公開しない）",
    three.status === "failed" && three.tried?.length === 3 && new Set(three.tried.map((t) => t.slug)).size === 3 && postsIn(ops13).length === 0,
    JSON.stringify({ status: three.status, tried: three.tried?.map((t) => t.slug), reason: three.reason }),
  );
  check("試した題材ごとに、原稿と指摘を実行の記録に残す（下書きは作らない）", failedRecords.length === 3 && failedRecords.every((p) => (JSON.parse(ops13.files.get(p)!.body) as { article?: string }).article?.includes("slug:")) && ![...ops13.files.keys()].some((p) => p.startsWith(DRAFTS_PREFIX)), failedRecords.join(" / "));
  check("鍵は残らない", !ops13.files.has(lockPath(TODAY)) && !ops13.files.has(TOPICS_LOCK_PATH));
  const ops14 = memoryBlobOps();
  const tight = await run(ops14, { topic: undefined, force: undefined, mode: "new", fixtures: [BAD], runBudgetMs: 60_000 });
  check("「経過＋1.3×最長の題材＋60秒 ＜ 1回の時間」でなければ、次の題材を始めない", tight.status === "failed" && tight.tried?.length === 1 && (tight.log ?? []).some((l) => l.includes("別の題材は試しません")), JSON.stringify({ tried: tight.tried?.map((t) => t.slug), log: tight.log?.slice(0, 2) }));
  let seenAvoid: string[] = [];
  const capture = (async (o) => {
    seenAvoid = [...(o?.avoid ?? [])];
    return { status: "skipped", reason: "確認用", log: [], alreadyPosted: true } satisfies GenerateResult;
  }) as typeof generatePost;
  await run(ops13, { topic: undefined, force: undefined, slot: "backup", generate: capture });
  check("予備の回は、その日に基準を満たさなかった題材を選ばない", (three.tried ?? []).every((t) => seenAvoid.includes(t.slug)) && seenAvoid.length >= 3, `${seenAvoid.join(" / ")}`);
  const manualOne = await run(memoryBlobOps(), { fixtures: [BAD] });
  check("題材を指定した回は、別の題材を試さない（1つだけ）", manualOne.status === "failed" && manualOne.tried?.length === 1, JSON.stringify({ tried: manualOne.tried?.map((t) => t.slug) }));

  console.log("10. モデルの切り替え（偽の API。依頼の形・応答の読み方・安全網）");
  const ARTICLE_JSON = JSON.stringify(GOOD);
  const PASS_JSON = JSON.stringify({ verdict: "pass", issues: [] });
  const show = (r: { status: string; reason?: string; log?: string[] }, sent: Sent[]) => JSON.stringify({ status: r.status, reason: r.reason, log: r.log?.slice(-4), sent: sent.map((s) => s.body.model) });

  // 書く（Sonnet 5.5）→ 読み直す（Opus 5.5）→ 公開
  const api1 = fakeApi((b) => answer(isReview(b) ? PASS_JSON : ARTICLE_JSON));
  const ops15 = memoryBlobOps();
  const pub = await run(ops15, { fixtures: undefined, client: api1.client });
  const [w1, r1] = api1.sent.map((s) => s.body);
  check("偽の API で書いて読み直し、公開する", pub.status === "published" && postsIn(ops15).length === 1 && api1.sent.length === 2, show(pub, api1.sent));
  check("先頭が考えた内容（thinking）のブロックで、回答が2つの text のブロックに分かれていても、text をつないで読む", pub.status === "published" && pub.slug === TOPIC);
  check(
    "書く依頼：claude-sonnet-5-5・thinking adaptive・effort high・max_tokens 64000・ストリーミング・fallbacks（ベータの見出し）",
    w1?.model === "claude-sonnet-5-5" &&
      canon(w1.thinking) === canon({ type: "adaptive" }) &&
      w1.output_config?.effort === "high" &&
      w1.output_config?.format?.type === "json_schema" &&
      w1.max_tokens === 64000 &&
      w1.stream === true &&
      w1.fallbacks === "default" &&
      api1.sent[0].url.includes("/v1/messages?beta=true") &&
      api1.sent[0].beta.includes("server-side-fallback-2026-07-01"),
    JSON.stringify({ ...w1, system: undefined, messages: undefined, output_config: { effort: w1?.output_config?.effort }, url: api1.sent[0]?.url, beta: api1.sent[0]?.beta }),
  );
  check("書く依頼に、温度などの指定・budget_tokens・応答の書き出しが無い。事実シートにキャッシュの印", !!w1 && clean(w1) && cached(w1), JSON.stringify(Object.keys(w1 ?? {})));
  check(
    "読み直しの依頼は、これまでと同じ（claude-opus-5-5・thinking を送らない・effort high・fallbacks）",
    r1?.model === "claude-opus-5-5" && !("thinking" in r1) && r1.output_config?.effort === "high" && r1.fallbacks === "default" && r1.max_tokens === 64000 && r1.stream === true && clean(r1) && cached(r1) && isReview(r1),
    JSON.stringify({ ...r1, system: undefined, messages: undefined, output_config: undefined }),
  );
  check(
    "呼び出しごとに、モデル・終わり方・キャッシュの量を記録し、費用はモデルごとの料金で数える（Sonnet 0.1175＋Opus 0.235 ドル）",
    pub.calls?.length === 2 &&
      pub.calls[0].model === "claude-sonnet-5-5" &&
      pub.calls[1].model === "claude-opus-5-5" &&
      pub.calls.every((c) => c.stop === "end_turn" && c.cacheWrite === 19000 && c.input === 5000 && c.output === 6000) &&
      Math.abs((pub.cost ?? 0) - 0.3525) < 1e-9 &&
      !pub.modelFallback,
    JSON.stringify({ calls: pub.calls, cost: pub.cost }),
  );

  // 出力が上限（max_tokens）で切れた → その試行は失敗。公開しない・前のモデルでやり直さない
  const api2 = fakeApi(() => ({ kind: "sse", blocks: [{ type: "thinking", thinking: "…" }, { type: "text", text: ARTICLE_JSON.slice(0, 400) }], stop: "max_tokens" }));
  const ops16 = memoryBlobOps();
  const cutRun = await run(ops16, { fixtures: undefined, client: api2.client });
  check(
    "書く呼び出しが max_tokens で切れたら、その題材は失敗（切れた原稿は検査・保存に回さない。公開しない。前のモデルでもやり直さない）",
    cutRun.status === "failed" && postsIn(ops16).length === 0 && api2.sent.length === 1 && /max_tokens/.test(cutRun.tried?.[0]?.reason ?? "") && !cutRun.modelFallback && cutRun.calls?.[0]?.stop === "max_tokens",
    show(cutRun, api2.sent),
  );

  // 応答を断られた（refusal）→ 失敗。理由の分類（stop_details.category）を記録する
  const api3 = fakeApi(() => ({ kind: "sse", blocks: [], stop: "refusal", stopDetails: { type: "refusal", category: "cyber", explanation: "確認用" } }));
  const ops17 = memoryBlobOps();
  const refused = await run(ops17, { fixtures: undefined, client: api3.client });
  check(
    "refusal は失敗（公開しない・前のモデルでやり直さない）。stop_details.category を記録する",
    refused.status === "failed" && postsIn(ops17).length === 0 && api3.sent.length === 1 && /refusal：cyber/.test(refused.tried?.[0]?.reason ?? "") && refused.calls?.[0]?.category === "cyber" && !refused.modelFallback,
    show(refused, api3.sent),
  );

  // 安全網：Sonnet 5.5 が依頼を受け付けない（400 invalid_request_error）→ その段階を1回、Opus 5.5 とこれまでの依頼の形でやり直す
  const api4 = fakeApi((b) =>
    b.model === "claude-sonnet-5-5" ? { kind: "error", status: 400, type: "invalid_request_error", message: "確認用：この指定は受け付けられません" } : answer(isReview(b) ? PASS_JSON : ARTICLE_JSON),
  );
  const ops18 = memoryBlobOps();
  const saved18 = await run(ops18, { fixtures: undefined, client: api4.client });
  const [s4, o4] = api4.sent.map((s) => s.body);
  check(
    "書く依頼が 400 なら、Opus 5.5 でやり直して公開し、modelFallback を記録する",
    saved18.status === "published" &&
      postsIn(ops18).length === 1 &&
      api4.sent.map((s) => s.body.model).join(",") === "claude-sonnet-5-5,claude-opus-5-5,claude-opus-5-5" &&
      saved18.modelFallback?.step === "試行1（執筆）" &&
      saved18.modelFallback.from === "claude-sonnet-5-5" &&
      saved18.modelFallback.to === "claude-opus-5-5" &&
      saved18.modelFallback.status === 400 &&
      saved18.modelFallback.message.includes("確認用") &&
      (saved18.log ?? []).some((l) => l.includes("前のモデル claude-opus-5-5")),
    show(saved18, api4.sent) + JSON.stringify(saved18.modelFallback),
  );
  check(
    "やり直しの依頼は、2026-12-07 までとまったく同じ形（Opus 5.5・thinking なし・fallbacks・ベータの見出し・同じ指示と原稿の依頼）",
    !!o4 && oldShape(o4, betaZodOutputFormat(ArticleSchema)) && api4.sent[1].beta.includes("server-side-fallback-2026-07-01") && canon(o4.system) === canon(s4?.system) && canon(o4.messages) === canon(s4?.messages),
    JSON.stringify({ ...o4, system: undefined, messages: undefined }).slice(0, 600),
  );

  // 404（モデルが見つからない）も同じ。やり直したあとは、同じ実行の残りの呼び出しも前のモデルで行う。429・500 ではやり直さない
  const sArgs = { model: "claude-sonnet-5-5", previous: "claude-opus-5-5", system: [{ type: "text" as const, text: "確認用の指示" }], user: "確認用", schema: ArticleSchema, effort: "high" as const, label: "確認用（執筆）", kind: "write" as const };
  const api5 = fakeApi((b) => (b.model === "claude-sonnet-5-5" ? { kind: "error", status: 404, type: "not_found_error", message: "model: claude-sonnet-5-5" } : answer(ARTICLE_JSON)));
  const s5 = new Session(undefined, undefined, api5.client);
  await s5.json(sArgs);
  await s5.json(sArgs);
  check(
    "404 not_found_error も前のモデルでやり直す。同じ実行の残りの呼び出しは、はじめから前のモデル",
    api5.sent.map((s) => s.body.model).join(",") === "claude-sonnet-5-5,claude-opus-5-5,claude-opus-5-5" && s5.modelFallback?.status === 404,
    JSON.stringify({ sent: api5.sent.map((s) => s.body.model), fb: s5.modelFallback }),
  );
  for (const [status, type] of [
    [429, "rate_limit_error"],
    [500, "api_error"],
  ] as const) {
    const api = fakeApi(() => ({ kind: "error", status, type, message: "確認用" }));
    const s = new Session(undefined, undefined, api.client);
    const err = await s.json(sArgs).then(
      () => null,
      (e: unknown) => e,
    );
    check(`${status}（${type}）では前のモデルでやり直さない（これまでどおり、その実行の失敗・予備の回）`, err instanceof Anthropic.APIError && err.status === status && api.sent.length === 1 && !s.modelFallback, JSON.stringify({ sent: api.sent.length, err: String(err) }));
  }
  const api6 = fakeApi((b, n) => (n === 1 ? { kind: "error", status: 400, type: "invalid_request_error", message: "確認用" } : answer(PASS_JSON)));
  const s6 = new Session(undefined, undefined, api6.client);
  const reviewed = await s6
    .json({ ...sArgs, model: "claude-opus-5-5", previous: undefined, schema: z.object({ verdict: z.enum(["pass", "fail"]), issues: z.array(z.object({ quote: z.string(), problem: z.string(), fix: z.string() })) }), label: "確認用（読み直し）", kind: "review" })
    .catch((e: unknown) => {
      console.error(e);
      return null;
    });
  check(
    "読み直し（Opus 5.5）は、ほかのモデルに替えない（400 でも、これまでどおり fallbacks の指定を外して同じモデルで1回やり直すだけ）",
    reviewed?.verdict === "pass" && api6.sent.map((s) => s.body.model).join(",") === "claude-opus-5-5,claude-opus-5-5" && !("fallbacks" in api6.sent[1].body) && !api6.sent[1].url.includes("beta=true") && !s6.modelFallback,
    JSON.stringify(api6.sent.map((s) => ({ model: s.body.model, url: s.url, fallbacks: s.body.fallbacks }))),
  );

  // 題材の補充（Haiku 5.5）
  const topicsJson = JSON.stringify({ candidates: [GOOD_CAND] });
  const api7 = fakeApi(() => answer(topicsJson));
  const tr = await runTopicsSlot({ store: new BlobPostStore(memoryBlobOps(), tmp), today: TODAY, curatedTopics: [staticOpen], client: api7.client });
  const t1 = api7.sent[0]?.body;
  check("題材の補充：偽の API の候補を検査して足す（記録のモデルは claude-haiku-5-5）", tr.status === "added" && tr.accepted.some((t) => t.slug === GOOD_CAND.slug) && tr.model === "claude-haiku-5-5" && !tr.modelFallback, JSON.stringify({ status: tr.status, reason: tr.reason, model: tr.model }));
  check(
    "題材の依頼：claude-haiku-5-5・thinking adaptive・effort high・max_tokens 64000・ストリーミング・fallbacks を送らない（ベータでもない）",
    t1?.model === "claude-haiku-5-5" &&
      canon(t1.thinking) === canon({ type: "adaptive" }) &&
      t1.output_config?.effort === "high" &&
      t1.output_config?.format?.type === "json_schema" &&
      t1.max_tokens === 64000 &&
      t1.stream === true &&
      !("fallbacks" in t1) &&
      !api7.sent[0].url.includes("beta=true") &&
      !api7.sent[0].beta.includes("server-side-fallback") &&
      clean(t1) &&
      cached(t1),
    JSON.stringify({ ...t1, system: undefined, messages: undefined, url: api7.sent[0]?.url, beta: api7.sent[0]?.beta }),
  );
  check(
    "題材の費用は Haiku 5.5 の料金で数える（入力 5000・キャッシュの書き込み 19000・出力 6000 → 0.0059 ドル／回）",
    tr.usage.length >= 1 && tr.usage.every((c) => c.model === "claude-haiku-5-5" && c.stop === "end_turn") && Math.abs(tr.cost - 0.0059 * tr.usage.length) < 0.0001,
    JSON.stringify({ usage: tr.usage, cost: tr.cost }),
  );

  // 題材：max_tokens で切れたら、候補の数を半分にして1回だけやり直す（残りの呼び出しも半分の数）
  const api8 = fakeApi((_b, n) => (n === 1 ? { kind: "sse", blocks: [{ type: "thinking", thinking: "…" }, { type: "text", text: '{"candidates":[{"slug":"cut-off' }], stop: "max_tokens", usage: { output_tokens: 64000 } } : answer(topicsJson)));
  const opsHalf = memoryBlobOps();
  const th = await runTopicsSlot({ store: new BlobPostStore(opsHalf, tmp), today: TODAY, curatedTopics: [staticOpen], client: api8.client });
  const sys = (i: number) => JSON.stringify(api8.sent[i]?.body.system ?? "");
  const userText = (i: number) => JSON.stringify(api8.sent[i]?.body.messages ?? "");
  check(
    "題材の呼び出しが max_tokens で切れたら、候補を 20 → 10 個にして1回だけやり直す（切れた候補は使わない）",
    th.halved?.from === 20 &&
      th.halved.to === 10 &&
      sys(0).includes("candidates に 20 個") &&
      sys(1).includes("candidates に 10 個") &&
      userText(1).includes("題材の候補を 10 個出してください。") &&
      th.usage[0]?.stop === "max_tokens" &&
      (th.usage[1]?.label ?? "").includes("候補を半分にしたやり直し") &&
      th.status === "added" &&
      th.accepted.length === 1 &&
      api8.sent.every((s) => s.body.model === "claude-haiku-5-5") &&
      !th.modelFallback,
    JSON.stringify({ status: th.status, halved: th.halved, calls: th.calls, usage: th.usage.map((u) => [u.label, u.stop]), reason: th.reason }),
  );
  check("やり直したあとの呼び出しも、半分の数で頼む", api8.sent.length === 3 && sys(2).includes("candidates に 10 個") && th.calls === 3, JSON.stringify({ sent: api8.sent.length, calls: th.calls }));

  // 題材：Haiku 5.5 が依頼を受け付けない（400）→ Opus 5.5 とこれまでの依頼の形でやり直す
  const api9 = fakeApi((b) => (b.model === "claude-haiku-5-5" ? { kind: "error", status: 400, type: "invalid_request_error", message: "確認用：この指定は受け付けられません" } : answer(topicsJson)));
  const tf = await runTopicsSlot({ store: new BlobPostStore(memoryBlobOps(), tmp), today: TODAY, curatedTopics: [staticOpen], client: api9.client });
  check(
    "題材の依頼が 400 なら、Opus 5.5 とこれまでの依頼の形（fallbacks・thinking なし・ベータ）でやり直し、modelFallback を記録する",
    tf.status === "added" &&
      tf.modelFallback?.step === "題材の補充（1回目）" &&
      tf.modelFallback.from === "claude-haiku-5-5" &&
      tf.modelFallback.to === "claude-opus-5-5" &&
      tf.modelFallback.status === 400 &&
      api9.sent.map((s) => s.body.model).join(",") === "claude-haiku-5-5,claude-opus-5-5,claude-opus-5-5" &&
      oldShape(api9.sent[1].body, betaZodOutputFormat(TopicsResponseSchema)) &&
      api9.sent[1].beta.includes("server-side-fallback-2026-07-01"),
    JSON.stringify({ status: tf.status, fb: tf.modelFallback, sent: api9.sent.map((s) => s.body.model), o: { ...api9.sent[1]?.body, system: undefined, messages: undefined } }).slice(0, 900),
  );

  // 題材：refusal は失敗（やり直さない・足さない）
  const api10 = fakeApi(() => ({ kind: "sse", blocks: [], stop: "refusal", stopDetails: { type: "refusal", category: "cyber" } }));
  const opsRef = memoryBlobOps();
  const tref = await runTopicsSlot({ store: new BlobPostStore(opsRef, tmp), today: TODAY, curatedTopics: [staticOpen], client: api10.client });
  check(
    "題材の呼び出しが refusal なら、その回は失敗（前のモデルでやり直さない・題材のファイルを書かない）",
    tref.status === "failed" && api10.sent.length === 1 && !tref.modelFallback && tref.usage[0]?.category === "cyber" && !opsRef.files.has(AUTO_TOPICS_PATH) && !opsRef.files.has(TOPICS_LOCK_PATH),
    JSON.stringify({ status: tref.status, reason: tref.reason, sent: api10.sent.length }),
  );

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(failed ? `\n×${failed}件の不合格` : "\nすべて合格");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(1);
});
