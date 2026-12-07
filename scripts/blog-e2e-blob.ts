/**
 * Vercel Cron の自動投稿（lib/blog-generator/daily.ts）を、メモリーの中の Blob で通しで確かめる（npm run blog:e2e-blob）。
 * API は呼ばない（確認用の原稿 scripts/fixtures/blog-good.json・blog-bad.json を使う）。ネットワークにも出ない。
 * 今日の日付にも、content/blog の記事の日付にも左右されない（試験の「今日」は、どの記事の日付とも重ならない日を選ぶ）。
 *
 *   1. 公開 … 記事が blog/posts/<今日>/<slug>.md に置かれ、鍵が残らない。置いた Markdown はサイトと同じ読み方で読める
 *   2. 1日1本 … 2回目は見送り。同時に2つ動かしても公開は1本。新しい鍵があれば見送り（題材を指定した回も奪わない）、15分より古い鍵は引き継ぐ
 *   3. 不合格 … 保存せず、原稿を結果に残す。鍵は消す
 *   4. 時間の上限 … 時間が無ければ API を呼ばずに止める。続きの状態を置き、次の回が続きから直す（書いた回数を引き継ぐ）
 *   5. 合わせ方 … 同じ slug は updatedAt の新しい方（同じ日なら Git）。今日より先の記事は出さない。読めない Blob の記事は外す
 *   6. 実行の記録の名前 … 読み書きが往復する。不合格の題材を、その日の予備の回が避ける
 *   7. 公開の前の点検 … サイトで読めない Markdown・題名の重複を止める
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getLocalPosts, mergePosts, parsePost, readBlobPosts, type Post } from "@/lib/blog";
import { lockPath, memoryBlobOps, parseRunPath, postPath, POSTS_PREFIX, resumePath, runPath } from "@/lib/blog-blob";
import { BlobPostStore, LOCK_STALE_MS, prePublishCheck, runDailyPost } from "@/lib/blog-generator/daily";
import { ArticleSchema, generatePost, pickTopic, type ArticleOutput, type GenerateResult, type ResumeState } from "@/lib/blog-generator/generate";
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
  check("悪い原稿は不合格（draft）になり、保存しない", bad.status === "draft" && postsIn(ops4).length === 0, JSON.stringify({ status: bad.status, reason: bad.reason }));
  check("不合格の原稿と理由を結果に残す", (bad.article ?? "").includes("slug:") && (bad.problems?.length ?? 0) > 0, JSON.stringify({ problems: bad.problems?.slice(0, 3) }));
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
  check("時間の上限で止めた回は、続きの状態を置く（原稿があれば draft）", timed.status === "draft" && !!timed.timedOut && timed.resumeSaved === true && ops5.files.has(resumePath(TODAY)), JSON.stringify({ ...timed, log: undefined }));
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
  await store8.record(TODAY, "092000", "main", "draft", TOPIC, { status: "draft" });
  await store8.record(TODAY, "092100", "main", "published", "other-topic", { status: "published" });
  const rejected = await store8.rejectedToday(TODAY);
  check("その日に不合格だった題材だけを、予備の回が避ける", rejected.has(TOPIC) && !rejected.has("other-topic"), [...rejected].join(" / "));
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

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(failed ? `\n×${failed}件の不合格` : "\nすべて合格");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(1);
});
