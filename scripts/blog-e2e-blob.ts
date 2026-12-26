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
 *  10. モデル（2026-12-09）… 偽の API（Anthropic の fetch を差し替え。ネットワークには出ない）で、
 *      最初の原稿（Haiku 5.5）・書き直し（Sonnet 5.5。不合格のあとはすべて）・読み直し（Sonnet 5.5）・題材（Haiku 5.5・effort medium）の
 *      依頼の形と、役割ごとの費用（roles）。別の題材はまた Haiku から。先頭が thinking のブロックの応答の読み方、
 *      max_tokens・refusal で公開しないこと、題材の候補を半分にしたやり直し、400・404 のときだけ安全網のモデル
 *      （最初の原稿・題材 → Sonnet 5.5、読み直し → claude-sonnet-5）で1回やり直すこと（modelFallback）、429・500 ではやり直さないこと、
 *      API の利用上限（usage limits・credit balance・enforced_spend_limit_reached・402）ではやり直さず・別の題材も試さず・
 *      どの題材も不合格にせずに止めること（api-usage-limit）、どの依頼も Opus に行かないこと
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { getLocalPosts, mergePosts, parsePost, readBlobPosts, type Post } from "@/lib/blog";
import { seoPages } from "@/data/seo-keyword-map";
import { getService, servicePath } from "@/data/services";
import { isHandedOverTopic } from "@/data/specialty";
import { AUTO_TOPICS_PATH, DRAFTS_PREFIX, lockPath, memoryBlobOps, parseRunPath, postPath, POSTS_PREFIX, resumePath, RUNS_PREFIX, runPath, TOPICS_LOCK_PATH } from "@/lib/blog-blob";
import { addToPool, allowedFactSections, buildPool, checkCandidate, readAutoTopics, titleLimit, TopicsResponseSchema, type AutoTopic, type TopicsAsk } from "@/lib/blog-generator/auto-topics";
import { BlobPostStore, LOCK_STALE_MS, prePublishCheck, runDailyPost, runTopicsSlot } from "@/lib/blog-generator/daily";
import { loadFactSheet } from "@/lib/blog-generator/facts";
import { ArticleSchema, generatePost, pickTopic, ReviewSchema, Session, type ArticleOutput, type GenerateResult, type ResumeState } from "@/lib/blog-generator/generate";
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
  | { kind: "error"; status: number; type: string; message: string; details?: Record<string, unknown> };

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
      if (r.kind === "error")
        return new Response(JSON.stringify({ type: "error", error: { type: r.type, message: r.message, ...(r.details ? { details: r.details } : {}) } }), { status: r.status, headers: { "content-type": "application/json" } });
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
  // 前の日までに落ちた題材を休ませる（1日だけなら7日・30日のうちに2日落ちたら30日）
  const ops8b = memoryBlobOps();
  const store8b = new BlobPostStore(ops8b, tmp);
  const before = (n: number) => new Date(Date.parse(`${TODAY}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
  const rec = (daysAgo: number, slug: string, status: "failed" | "published" = "failed") => store8b.record(before(daysAgo), "092000", "main", status, slug, { status });
  await rec(3, "failed-once-recently");
  await rec(12, "failed-once-long-ago");
  await rec(18, "failed-twice");
  await rec(23, "failed-twice");
  await rec(41, "failed-twice-before-window");
  await rec(42, "failed-twice-before-window");
  await rec(1, "was-published", "published");
  await rec(0, "failed-today");
  const resting = [...(await store8b.avoidedTopics(TODAY))].sort();
  check("前の日までに落ちた題材を休ませる（1日なら7日・2日なら30日。過ぎたらまた選べる）", resting.join(",") === "failed-once-recently,failed-today,failed-twice", resting.join(" / "));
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

  console.log("10. モデル（2026-12-09：最初の原稿 Haiku 5.5・書き直し Sonnet 5.5・読み直し Sonnet 5.5・題材 Haiku 5.5 medium・定時の仕事に Opus なし。偽の API）");
  const ARTICLE_JSON = JSON.stringify(GOOD);
  const BAD_JSON = JSON.stringify(BAD);
  const PASS_JSON = JSON.stringify({ verdict: "pass", issues: [] });
  const FAIL_JSON = JSON.stringify({ verdict: "fail", issues: [{ quote: "確認用の文", problem: "確認用の指摘（事実シートと合いません）", fix: "確認用の直し" }] });
  // 2026-12-09 の朝、本番で返ってきた文（400 invalid_request_error）
  const LIMIT_MSG = "You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.";
  const limit = (status = 400, type = "invalid_request_error", message = LIMIT_MSG, details?: Record<string, unknown>): FakeReply => ({ kind: "error", status, type, message, details });
  const show = (r: { status: string; reason?: string; log?: string[] }, sent: Sent[]) => JSON.stringify({ status: r.status, reason: r.reason, log: r.log?.slice(-4), sent: sent.map((s) => s.body.model) });
  const models = (sent: Sent[]) => sent.map((s) => s.body.model).join(",");
  // この節で送った依頼すべて（最後に「Opus に行った依頼が無い」を確かめる）
  const sentLists: Sent[][] = [];
  const api = (reply: (body: Body, n: number) => FakeReply) => {
    const f = fakeApi(reply);
    sentLists.push(f.sent);
    return f;
  };
  const fmtOf = (schema: z.ZodType<unknown>) => {
    const f = zodOutputFormat(schema);
    return JSON.parse(JSON.stringify({ type: f.type, schema: f.schema })) as unknown;
  };
  const noCache = (b: Body) => !JSON.stringify(b.system ?? "").includes("cache_control");
  /** system の文だけ（キャッシュの印の有無を除いて比べる） */
  const sysText = (b: Body) => JSON.stringify(((b.system ?? []) as { text?: string }[]).map((x) => x.text));
  const rest = (s: Sent) => {
    const { system: _s, messages: _m, ...r } = s.body;
    void _s;
    void _m;
    return r;
  };
  /** Haiku 5.5 の形：adaptive・effort・64000・ストリーミング・fallbacks なし・ベータでない・キャッシュの印なし・温度などなし */
  const haikuShape = (s: Sent | undefined, effort: string, format: unknown) =>
    !!s &&
    canon(rest(s)) === canon({ model: "claude-haiku-5-5", max_tokens: 64000, thinking: { type: "adaptive" }, output_config: { effort, format }, stream: true }) &&
    !s.url.includes("beta=true") &&
    !s.beta.includes("server-side-fallback") &&
    noCache(s.body) &&
    clean(s.body);
  /** Sonnet 5.5 の形（2026-12-08 までの書く依頼と同じ）：adaptive・effort・64000・ストリーミング・fallbacks（ベータの見出し）・事実シートにキャッシュの印 */
  const sonnetShape = (s: Sent | undefined, effort: string, format: unknown) =>
    !!s &&
    canon(rest(s)) === canon({ model: "claude-sonnet-5-5", max_tokens: 64000, thinking: { type: "adaptive" }, fallbacks: "default", output_config: { effort, format }, stream: true }) &&
    s.url.includes("/v1/messages?beta=true") &&
    s.beta.includes("server-side-fallback-2026-07-01") &&
    cached(s.body) &&
    clean(s.body);
  /** claude-sonnet-5（読み直しの安全網）：Sonnet 5.5 の読み直しの形から fallbacks（とベータ）だけを外したもの */
  const sonnet5Shape = (s: Sent | undefined, format: unknown) =>
    !!s &&
    canon(rest(s)) === canon({ model: "claude-sonnet-5", max_tokens: 64000, thinking: { type: "adaptive" }, output_config: { effort: "high", format }, stream: true }) &&
    !s.url.includes("beta=true") &&
    cached(s.body) &&
    clean(s.body);
  const dump = (s: Sent | undefined) => JSON.stringify({ ...s?.body, system: undefined, messages: undefined, output_config: { effort: s?.body.output_config?.effort }, url: s?.url, beta: s?.beta });

  // 最初の原稿（Haiku 5.5）→ 読み直し（Sonnet 5.5）→ 公開
  const api1 = api((b) => answer(isReview(b) ? PASS_JSON : ARTICLE_JSON));
  const ops15 = memoryBlobOps();
  const pub = await run(ops15, { fixtures: undefined, client: api1.client });
  check("偽の API で、最初の原稿（Haiku 5.5）→ 読み直し（Sonnet 5.5）→ 公開", pub.status === "published" && postsIn(ops15).length === 1 && models(api1.sent) === "claude-haiku-5-5,claude-sonnet-5-5", show(pub, api1.sent));
  check("先頭が考えた内容（thinking）のブロックで、回答が2つの text のブロックに分かれていても、text をつないで読む", pub.status === "published" && pub.slug === TOPIC);
  check("最初の原稿の依頼：claude-haiku-5-5・thinking adaptive・effort high・max_tokens 64000・ストリーミング・fallbacks なし・ベータでない・キャッシュの印なし・温度などなし", haikuShape(api1.sent[0], "high", fmtOf(ArticleSchema)), dump(api1.sent[0]));
  check(
    "読み直しの依頼：claude-sonnet-5-5・thinking adaptive・effort high（Opus 5.5 のときと同じ名前）・64000・ストリーミング・fallbacks・事実シートにキャッシュの印・指示はそのまま",
    sonnetShape(api1.sent[1], "high", fmtOf(ReviewSchema)) && isReview(api1.sent[1].body) && JSON.stringify(api1.sent[1].body.system).includes("1件も無ければ verdict は pass、1件でもあれば fail"),
    dump(api1.sent[1]),
  );
  check(
    "費用は役割ごとのモデルの料金（Haiku 0.005875＋Sonnet 5.5 0.1175 ドル）。roles に役割ごとのモデル・量・費用、calls に役割",
    Math.abs((pub.cost ?? 0) - 0.123375) < 1e-9 &&
      pub.roles?.draft?.model === "claude-haiku-5-5" &&
      Math.abs((pub.roles?.draft?.cost ?? 0) - 0.005875) < 1e-9 &&
      pub.roles?.review?.model === "claude-sonnet-5-5" &&
      Math.abs((pub.roles?.review?.cost ?? 0) - 0.1175) < 1e-9 &&
      pub.roles.review.input === 5000 &&
      pub.roles.review.output === 6000 &&
      pub.roles.review.cacheWrite === 19000 &&
      pub.roles.review.cacheRead === 0 &&
      !pub.roles.rewrite &&
      pub.calls?.[0]?.role === "draft" &&
      pub.calls?.[1]?.role === "review" &&
      !pub.modelFallback &&
      pub.model === "claude-haiku-5-5" &&
      pub.rewriteModel === "claude-sonnet-5-5" &&
      pub.reviewModel === "claude-sonnet-5-5",
    JSON.stringify({ cost: pub.cost, roles: pub.roles, calls: pub.calls }),
  );

  // 読み直しで不合格 → 書き直しは Sonnet 5.5（2026-12-08 までの書く依頼と同じ形）→ 読み直し → 公開
  let reviews2 = 0;
  const api2 = api((b) => (isReview(b) ? answer((reviews2 += 1) === 1 ? FAIL_JSON : PASS_JSON) : answer(ARTICLE_JSON)));
  const ops16 = memoryBlobOps();
  const esc = await run(ops16, { fixtures: undefined, client: api2.client });
  check(
    "読み直しで不合格になったら、書き直しは Sonnet 5.5（Haiku → 読み直し → Sonnet 5.5 の書き直し → 読み直し → 公開）",
    esc.status === "published" && esc.attempts === 2 && models(api2.sent) === "claude-haiku-5-5,claude-sonnet-5-5,claude-sonnet-5-5,claude-sonnet-5-5" && !isReview(api2.sent[2].body),
    show(esc, api2.sent),
  );
  check(
    "書き直しの依頼は、2026-12-08 までの書く依頼とまったく同じ形（Sonnet 5.5・adaptive・effort high・fallbacks・ベータ・64000・事実シートにキャッシュの印）で、指摘を渡す",
    sonnetShape(api2.sent[2], "high", fmtOf(ArticleSchema)) && JSON.stringify(api2.sent[2].body.messages).includes("直してほしい点") && JSON.stringify(api2.sent[2].body.messages).includes("確認用の指摘"),
    dump(api2.sent[2]),
  );
  check("最初の原稿と書き直しの system の文は同じ（違うのはキャッシュの印の有無だけ）", sysText(api2.sent[0].body) === sysText(api2.sent[2].body) && noCache(api2.sent[0].body) && cached(api2.sent[2].body));
  check("2回目の読み直しも同じ前半（指示＋事実シート・キャッシュの印）で、原稿は印のあと（user）", canon(api2.sent[1].body.system) === canon(api2.sent[3].body.system) && cached(api2.sent[3].body));
  check("roles：draft 1・rewrite 1（Sonnet 5.5）・review 2", esc.roles?.draft?.calls === 1 && esc.roles?.rewrite?.calls === 1 && esc.roles.rewrite.model === "claude-sonnet-5-5" && esc.roles?.review?.calls === 2, JSON.stringify(esc.roles));

  // 機械の検査で不合格 → 書き直しは Sonnet 5.5
  const api3 = api((b, n) => (isReview(b) ? answer(PASS_JSON) : answer(n === 1 ? BAD_JSON : ARTICLE_JSON)));
  const ops17 = memoryBlobOps();
  const mech = await run(ops17, { fixtures: undefined, client: api3.client });
  check(
    "機械の検査で不合格になっても、書き直しは Sonnet 5.5（Haiku → Sonnet 5.5 の書き直し → 読み直し → 公開）",
    mech.status === "published" && models(api3.sent) === "claude-haiku-5-5,claude-sonnet-5-5,claude-sonnet-5-5" && sonnetShape(api3.sent[1], "high", fmtOf(ArticleSchema)) && !isReview(api3.sent[1].body) && isReview(api3.sent[2].body),
    show(mech, api3.sent),
  );

  // 同じ回の別の題材は、また Haiku 5.5 から
  const api4 = api((b) => answer(isReview(b) ? PASS_JSON : BAD_JSON));
  const ops18 = memoryBlobOps();
  const again = await run(ops18, { topic: undefined, force: undefined, mode: "new", fixtures: undefined, client: api4.client });
  const per = ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-sonnet-5-5", "claude-sonnet-5-5", "claude-sonnet-5-5"].join(",");
  check(
    "同じ回の別の題材は、また Haiku 5.5 から（題材ごとに 執筆 Haiku 1回＋書き直し Sonnet 5.5 4回。書く回数の上限は5回のまま）",
    again.status === "failed" && again.tried?.length === 3 && models(api4.sent) === [per, per, per].join(","),
    show(again, api4.sent),
  );
  check("roles は試した題材すべての合計（draft 3・rewrite 12）", again.roles?.draft?.calls === 3 && again.roles?.rewrite?.calls === 12 && !again.roles?.review, JSON.stringify(again.roles));

  // 出力が上限（max_tokens）で切れた → その試行は失敗。公開しない・ほかのモデルでやり直さない
  const api5 = api(() => ({ kind: "sse", blocks: [{ type: "thinking", thinking: "…" }, { type: "text", text: ARTICLE_JSON.slice(0, 400) }], stop: "max_tokens" }));
  const ops19 = memoryBlobOps();
  const cutRun = await run(ops19, { fixtures: undefined, client: api5.client });
  check(
    "最初の原稿が max_tokens で切れたら、その題材は失敗（切れた原稿は検査・保存に回さない。公開しない。ほかのモデルでもやり直さない）",
    cutRun.status === "failed" && postsIn(ops19).length === 0 && api5.sent.length === 1 && /max_tokens/.test(cutRun.tried?.[0]?.reason ?? "") && !cutRun.modelFallback && cutRun.calls?.[0]?.stop === "max_tokens",
    show(cutRun, api5.sent),
  );

  // 応答を断られた（refusal）→ 失敗。理由の分類（stop_details.category）を記録する
  const api6 = api(() => ({ kind: "sse", blocks: [], stop: "refusal", stopDetails: { type: "refusal", category: "cyber", explanation: "確認用" } }));
  const ops20 = memoryBlobOps();
  const refused = await run(ops20, { fixtures: undefined, client: api6.client });
  check(
    "refusal は失敗（公開しない・ほかのモデルでやり直さない）。stop_details.category を記録する",
    refused.status === "failed" && postsIn(ops20).length === 0 && api6.sent.length === 1 && /refusal：cyber/.test(refused.tried?.[0]?.reason ?? "") && refused.calls?.[0]?.category === "cyber" && !refused.modelFallback,
    show(refused, api6.sent),
  );

  // 安全網：最初の原稿（Haiku 5.5）が 400 → Sonnet 5.5 の書く形で1回やり直す（Opus には行かない）
  const api7 = api((b) => (b.model === "claude-haiku-5-5" ? { kind: "error", status: 400, type: "invalid_request_error", message: "確認用：この指定は受け付けられません" } : answer(isReview(b) ? PASS_JSON : ARTICLE_JSON)));
  const ops21 = memoryBlobOps();
  const sn = await run(ops21, { fixtures: undefined, client: api7.client });
  check(
    "最初の原稿（Haiku 5.5）が 400 なら、Sonnet 5.5 で1回やり直して公開し、modelFallback を記録する（Opus には行かない）",
    sn.status === "published" &&
      models(api7.sent) === "claude-haiku-5-5,claude-sonnet-5-5,claude-sonnet-5-5" &&
      sn.modelFallback?.step === "試行1（執筆）" &&
      sn.modelFallback.from === "claude-haiku-5-5" &&
      sn.modelFallback.to === "claude-sonnet-5-5" &&
      sn.modelFallback.status === 400 &&
      sn.modelFallback.message.includes("確認用") &&
      (sn.log ?? []).some((l) => l.includes("安全網のモデル claude-sonnet-5-5")),
    show(sn, api7.sent) + JSON.stringify(sn.modelFallback),
  );
  check(
    "やり直しの依頼は Sonnet 5.5 の書く形（adaptive・effort high・fallbacks・ベータ・64000・キャッシュの印）で、指示と題材の依頼は同じ",
    sonnetShape(api7.sent[1], "high", fmtOf(ArticleSchema)) && sysText(api7.sent[1].body) === sysText(api7.sent[0].body) && canon(api7.sent[1].body.messages) === canon(api7.sent[0].body.messages),
    dump(api7.sent[1]),
  );

  // 404 も同じ。やり直したあとは、同じ実行の残りの同じ役割の呼び出しも安全網のモデル。429・500 ではやり直さない
  const dArgs = { model: "claude-haiku-5-5", previous: "claude-sonnet-5-5", role: "draft" as const, system: [{ type: "text" as const, text: "確認用の指示" }], user: "確認用", schema: ArticleSchema, effort: "high" as const, label: "確認用（執筆）", kind: "write" as const };
  const api8 = api((b) => (b.model === "claude-haiku-5-5" ? { kind: "error", status: 404, type: "not_found_error", message: "model: claude-haiku-5-5" } : answer(ARTICLE_JSON)));
  const s8 = new Session(undefined, undefined, api8.client);
  await s8.json(dArgs);
  await s8.json(dArgs);
  check(
    "404 not_found_error も安全網のモデルで1回やり直す。同じ実行の残りの同じ役割の呼び出しは、はじめから安全網のモデル",
    models(api8.sent) === "claude-haiku-5-5,claude-sonnet-5-5,claude-sonnet-5-5" && s8.modelFallback?.status === 404,
    JSON.stringify({ sent: models(api8.sent), fb: s8.modelFallback }),
  );
  for (const [status, type] of [
    [429, "rate_limit_error"],
    [500, "api_error"],
  ] as const) {
    const a = api(() => ({ kind: "error", status, type, message: "確認用" }));
    const s = new Session(undefined, undefined, a.client);
    const err = await s.json(dArgs).then(
      () => null,
      (e: unknown) => e,
    );
    check(`${status}（${type}）ではほかのモデルでやり直さない（これまでどおり、その実行の失敗・予備の回）`, err instanceof Anthropic.APIError && err.status === status && a.sent.length === 1 && !s.modelFallback, JSON.stringify({ sent: a.sent.length, err: String(err) }));
  }

  // 安全網：読み直し（Sonnet 5.5）が 400 → claude-sonnet-5 で1回やり直す。書き直しの役割は替えない
  let reviews9 = 0;
  const api9 = api((b) => {
    if (!isReview(b)) return answer(ARTICLE_JSON);
    if (b.model === "claude-sonnet-5-5") return { kind: "error", status: 400, type: "invalid_request_error", message: "確認用：この指定は受け付けられません" };
    return answer((reviews9 += 1) === 1 ? FAIL_JSON : PASS_JSON);
  });
  const ops22 = memoryBlobOps();
  const rvRun = await run(ops22, { fixtures: undefined, client: api9.client });
  check(
    "読み直し（Sonnet 5.5）が 400 なら claude-sonnet-5 で1回やり直す。書き直しは Sonnet 5.5 のまま、その回の残りの読み直しは claude-sonnet-5（Opus には行かない）",
    rvRun.status === "published" &&
      models(api9.sent) === "claude-haiku-5-5,claude-sonnet-5-5,claude-sonnet-5,claude-sonnet-5-5,claude-sonnet-5" &&
      rvRun.modelFallback?.step === "試行1（読み直し）" &&
      rvRun.modelFallback.from === "claude-sonnet-5-5" &&
      rvRun.modelFallback.to === "claude-sonnet-5" &&
      rvRun.modelFallback.status === 400,
    show(rvRun, api9.sent) + JSON.stringify(rvRun.modelFallback),
  );
  check(
    "claude-sonnet-5 の依頼は、Sonnet 5.5 の読み直しと同じ形から fallbacks だけを外したもの（adaptive・effort high・64000・ストリーミング・キャッシュの印・同じ指示と原稿）",
    sonnet5Shape(api9.sent[2], fmtOf(ReviewSchema)) && canon(api9.sent[2].body.system) === canon(api9.sent[1].body.system) && canon(api9.sent[2].body.messages) === canon(api9.sent[1].body.messages),
    dump(api9.sent[2]),
  );
  check("claude-sonnet-5 の費用も数える（料金表にある）", (rvRun.roles?.review?.cost ?? 0) > 0 && (rvRun.roles?.review?.model ?? "").includes("claude-sonnet-5"), JSON.stringify(rvRun.roles?.review));

  // API の利用上限：その場で止める（ほかのモデルでやり直さない・別の題材を試さない・どの題材も不合格にしない）
  const api10 = api(() => limit());
  const ops23 = memoryBlobOps();
  const lim = await run(ops23, { topic: undefined, force: undefined, mode: "new", fixtures: undefined, client: api10.client });
  check(
    "API の利用上限（400 invalid_request_error「usage limits」。12/9 の朝の文）は、その場で止める：ほかのモデルでやり直さない・fallbacks を外したやり直しもしない・別の題材も試さない（依頼は1回）",
    lim.status === "failed" && lim.stop === "api-usage-limit" && /^api-usage-limit/.test(lim.reason ?? "") && api10.sent.length === 1 && !lim.modelFallback && !lim.tried,
    show(lim, api10.sent),
  );
  check(
    "利用上限の回は、どの題材も不合格にしない（failed-<題材> の記録なし）・鍵は残らない",
    ![...ops23.files.keys()].some((p) => p.startsWith(RUNS_PREFIX) && /-failed-[a-z0-9-]+\.json$/.test(p)) && !ops23.files.has(lockPath(TODAY)),
    [...ops23.files.keys()].join(" / "),
  );
  let avoid23: string[] = ["（呼ばれていません）"];
  const capture23 = (async (o) => {
    avoid23 = [...(o?.avoid ?? [])];
    return { status: "skipped", reason: "確認用", log: [], alreadyPosted: true } satisfies GenerateResult;
  }) as typeof generatePost;
  await run(ops23, { topic: undefined, force: undefined, slot: "backup", generate: capture23 });
  check("予備の回は、利用上限で止めた題材も選べる（避ける題材が無い）", avoid23.length === 0, avoid23.join(" / "));

  const api11 = api((b) => (isReview(b) ? limit() : answer(ARTICLE_JSON)));
  const ops24 = memoryBlobOps();
  const limR = await run(ops24, { fixtures: undefined, client: api11.client });
  check(
    "読み直しで利用上限なら、claude-sonnet-5 でやり直さずに止める（依頼は 執筆＋読み直しの2回）。ここまでの費用と呼び出しは記録に残す",
    limR.status === "failed" && limR.stop === "api-usage-limit" && models(api11.sent) === "claude-haiku-5-5,claude-sonnet-5-5" && !limR.modelFallback && (limR.cost ?? 0) > 0 && limR.roles?.draft?.calls === 1 && postsIn(ops24).length === 0,
    show(limR, api11.sent) + JSON.stringify({ cost: limR.cost, roles: limR.roles }),
  );

  const api12 = api((b) => (isReview(b) ? answer(PASS_JSON) : b.model === "claude-haiku-5-5" ? answer(BAD_JSON) : limit()));
  const ops25 = memoryBlobOps();
  const limW = await run(ops25, { fixtures: undefined, client: api12.client });
  check(
    "書き直し（Sonnet 5.5・fallbacks つき）で利用上限なら、fallbacks を外したやり直しもしない（依頼は2回）",
    limW.status === "failed" && limW.stop === "api-usage-limit" && models(api12.sent) === "claude-haiku-5-5,claude-sonnet-5-5" && api12.sent[1].url.includes("beta=true"),
    show(limW, api12.sent),
  );

  for (const [name, reply] of [
    ["残高不足（400「credit balance」）", limit(400, "invalid_request_error", "Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.")],
    ["使用量の段階の月の上限（429 rate_limit_error・enforced_spend_limit_reached）", limit(429, "rate_limit_error", "確認用：上限", { error_code: "enforced_spend_limit_reached" })],
    ["支払いの問題（402 billing_error）", limit(402, "billing_error", "確認用：支払い")],
  ] as const) {
    const a = api(() => reply);
    const r = await run(memoryBlobOps(), { topic: undefined, force: undefined, mode: "new", fixtures: undefined, client: a.client });
    check(`${name}も、その場で止める（依頼は1回・別の題材を試さない）`, r.status === "failed" && r.stop === "api-usage-limit" && a.sent.length === 1 && !r.tried && !r.modelFallback, show(r, a.sent));
  }

  const ops26 = memoryBlobOps();
  await ops26.create(resumePath(TODAY), JSON.stringify(resumeOf({ out: BAD, attempts: 2, problems: ["前の回の指摘"] })), "application/json");
  const api13 = api(() => limit());
  const limRes = await run(ops26, { topic: undefined, force: undefined, fixtures: undefined, client: api13.client });
  check(
    "続きの回（書き直しから＝Sonnet 5.5）で利用上限なら、続きの状態を消さない（次の回が続きから直す）",
    limRes.stop === "api-usage-limit" && limRes.resumed === true && ops26.files.has(resumePath(TODAY)) && models(api13.sent) === "claude-sonnet-5-5",
    show(limRes, api13.sent),
  );

  // 題材の補充（Haiku 5.5・effort medium）
  const topicsJson = JSON.stringify({ candidates: [GOOD_CAND] });
  const apiT1 = api(() => answer(topicsJson));
  const tr = await runTopicsSlot({ store: new BlobPostStore(memoryBlobOps(), tmp), today: TODAY, curatedTopics: [staticOpen], client: apiT1.client });
  check("題材の補充：偽の API の候補を検査して足す（記録のモデルは claude-haiku-5-5）", tr.status === "added" && tr.accepted.some((t) => t.slug === GOOD_CAND.slug) && tr.model === "claude-haiku-5-5" && !tr.modelFallback, JSON.stringify({ status: tr.status, reason: tr.reason, model: tr.model }));
  check(
    "題材の依頼：claude-haiku-5-5・thinking adaptive・effort medium・max_tokens 64000・ストリーミング・fallbacks なし・ベータでない・キャッシュの印なし・温度などなし",
    haikuShape(apiT1.sent[0], "medium", fmtOf(TopicsResponseSchema)),
    dump(apiT1.sent[0]),
  );
  check(
    "題材の費用は Haiku 5.5 の料金で数える（入力 5000・キャッシュの書き込み 19000・出力 6000 → 0.0059 ドル／回）。roles.topics にモデル・量・費用",
    tr.usage.length >= 1 &&
      tr.usage.every((c) => c.model === "claude-haiku-5-5" && c.stop === "end_turn" && c.role === "topics") &&
      Math.abs(tr.cost - 0.0059 * tr.usage.length) < 0.0001 &&
      tr.roles.topics?.model === "claude-haiku-5-5" &&
      tr.roles.topics.calls === tr.usage.length,
    JSON.stringify({ usage: tr.usage, cost: tr.cost, roles: tr.roles }),
  );

  // 題材：max_tokens で切れたら、候補の数を半分にして1回だけやり直す（残りの呼び出しも半分の数）
  const apiT2 = api((_b, n) => (n === 1 ? { kind: "sse", blocks: [{ type: "thinking", thinking: "…" }, { type: "text", text: '{"candidates":[{"slug":"cut-off' }], stop: "max_tokens", usage: { output_tokens: 64000 } } : answer(topicsJson)));
  const opsHalf = memoryBlobOps();
  const th = await runTopicsSlot({ store: new BlobPostStore(opsHalf, tmp), today: TODAY, curatedTopics: [staticOpen], client: apiT2.client });
  const sys = (i: number) => JSON.stringify(apiT2.sent[i]?.body.system ?? "");
  const userText = (i: number) => JSON.stringify(apiT2.sent[i]?.body.messages ?? "");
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
      apiT2.sent.every((s) => s.body.model === "claude-haiku-5-5") &&
      !th.modelFallback,
    JSON.stringify({ status: th.status, halved: th.halved, calls: th.calls, usage: th.usage.map((u) => [u.label, u.stop]), reason: th.reason }),
  );
  check("やり直したあとの呼び出しも、半分の数で頼む", apiT2.sent.length === 3 && sys(2).includes("candidates に 10 個") && th.calls === 3, JSON.stringify({ sent: apiT2.sent.length, calls: th.calls }));

  // 題材：Haiku 5.5 が依頼を受け付けない（400）→ Sonnet 5.5（effort medium）で1回やり直す（Opus には行かない）
  const apiT3 = api((b) => (b.model === "claude-haiku-5-5" ? { kind: "error", status: 400, type: "invalid_request_error", message: "確認用：この指定は受け付けられません" } : answer(topicsJson)));
  const tf = await runTopicsSlot({ store: new BlobPostStore(memoryBlobOps(), tmp), today: TODAY, curatedTopics: [staticOpen], client: apiT3.client });
  check(
    "題材の依頼が 400 なら、claude-sonnet-5-5（effort medium・fallbacks・キャッシュの印）で1回やり直し、modelFallback を記録する",
    tf.status === "added" &&
      tf.modelFallback?.step === "題材の補充（1回目）" &&
      tf.modelFallback.from === "claude-haiku-5-5" &&
      tf.modelFallback.to === "claude-sonnet-5-5" &&
      tf.modelFallback.status === 400 &&
      models(apiT3.sent) === "claude-haiku-5-5,claude-sonnet-5-5,claude-sonnet-5-5" &&
      sonnetShape(apiT3.sent[1], "medium", fmtOf(TopicsResponseSchema)),
    JSON.stringify({ status: tf.status, fb: tf.modelFallback, sent: models(apiT3.sent), o: dump(apiT3.sent[1]) }).slice(0, 900),
  );

  // 題材：refusal は失敗（やり直さない・足さない）
  const apiT4 = api(() => ({ kind: "sse", blocks: [], stop: "refusal", stopDetails: { type: "refusal", category: "cyber" } }));
  const opsRef = memoryBlobOps();
  const tref = await runTopicsSlot({ store: new BlobPostStore(opsRef, tmp), today: TODAY, curatedTopics: [staticOpen], client: apiT4.client });
  check(
    "題材の呼び出しが refusal なら、その回は失敗（ほかのモデルでやり直さない・題材のファイルを書かない）",
    tref.status === "failed" && apiT4.sent.length === 1 && !tref.modelFallback && tref.usage[0]?.category === "cyber" && !opsRef.files.has(AUTO_TOPICS_PATH) && !opsRef.files.has(TOPICS_LOCK_PATH),
    JSON.stringify({ status: tref.status, reason: tref.reason, sent: apiT4.sent.length }),
  );

  // 題材：利用上限なら、やり直さず次の呼び出しもしない
  const apiT5 = api(() => limit());
  const opsT5 = memoryBlobOps();
  const tl = await runTopicsSlot({ store: new BlobPostStore(opsT5, tmp), today: TODAY, curatedTopics: [staticOpen], client: apiT5.client });
  check(
    "題材の補充で利用上限なら、やり直さず次の呼び出しもしない（依頼は1回・api-usage-limit・題材のファイルを書かない・鍵は残らない）",
    tl.status === "failed" && tl.usageLimit === true && /^api-usage-limit/.test(tl.reason) && apiT5.sent.length === 1 && !tl.modelFallback && !opsT5.files.has(AUTO_TOPICS_PATH) && !opsT5.files.has(TOPICS_LOCK_PATH),
    JSON.stringify({ status: tl.status, reason: tl.reason, sent: apiT5.sent.length }),
  );
  const apiT6 = api(() => limit());
  const opsT6 = memoryBlobOps();
  const inl = await run(opsT6, { topic: undefined, force: undefined, mode: "new", curatedTopics: [], fixtures: undefined, client: apiT6.client });
  check(
    "記事を書く回のその場の補充で利用上限なら、書く呼び出しもせずに止める（依頼は1回）",
    inl.status === "failed" && inl.stop === "api-usage-limit" && apiT6.sent.length === 1 && inl.topics?.status === "failed" && postsIn(opsT6).length === 0 && !opsT6.files.has(lockPath(TODAY)),
    show(inl, apiT6.sent),
  );

  const allModels = sentLists.flat().map((s) => String(s.body.model));
  check("この節のどの依頼も Opus に行っていない（定時の仕事・安全網に Opus なし）", allModels.length > 30 && allModels.every((m) => !/opus/i.test(m)), [...new Set(allModels)].join(","));

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(failed ? `\n×${failed}件の不合格` : "\nすべて合格");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(1);
});
