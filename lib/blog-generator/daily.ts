import { randomUUID } from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { getLocalPosts, mergePosts, parsePost, readBlobPosts, type Post } from "@/lib/blog";
import {
  LOCKS_PREFIX,
  POSTS_PREFIX,
  RUNS_PREFIX,
  TOPICS_LOCK_PATH,
  lockPath,
  parseRunPath,
  postPath,
  resumePath,
  runPath,
  slugFromPath,
  topicsRunPath,
  vercelBlobOps,
  type BlobOps,
  type RunStatus,
  type TopicsRunStatus,
} from "@/lib/blog-blob";
import { auditPost } from "@/lib/blog-generator/audit";
import { INLINE_TOPICS_BUDGET_MS, MAX_TOPIC_CALLS, readAutoTopics, replenishTopics, topicsRecord, TOPICS_THRESHOLD, type TopicsAsk, type TopicsRun } from "@/lib/blog-generator/auto-topics";
import { loadFactSheet } from "@/lib/blog-generator/facts";
import {
  DRAFT_MODEL,
  generatePost,
  pickTopic,
  seasonDeferredTopics,
  REVIEW_MODEL,
  todayJst,
  toMarkdown,
  usageByRole,
  UsageLimitStop,
  WRITER_MODEL,
  type ArticleOutput,
  type CallRecord,
  type GenerateMode,
  type GenerateResult,
  type ModelFallback,
  type ResumeState,
  type Role,
  type RoleUsage,
} from "@/lib/blog-generator/generate";
import type { Topic } from "@/lib/blog-generator/topics";
import type { ArticleDraft } from "@/lib/blog-generator/validate";
import { fullKeywordMap, keywordConflicts } from "@/lib/seo-map";

/**
 * 毎日のコラムの自動投稿を、Vercel の中で行う（2026-12-07 から本番。Vercel Cron → app/api/cron/daily-post → ここ）。
 * 書く・検査・読み直しは、これまでの GitHub Actions と同じ generatePost（lib/blog-generator/generate.ts）。違うのは保存先と前後の手順：
 *
 *   1. 記事の一覧 … content/blog（Git）＋ Vercel Blob（blog/posts/<日付>/<slug>.md）。同じ slug は updatedAt の新しい方（lib/blog.ts の mergePosts）
 *   2. 1日1本 … 今日（日本時間）公開・更新した記事が Git にも Blob にも無いこと（generatePost の判定と同じ）→ その日の鍵 blog/locks/<日付>.json を
 *              「無いときだけ作る」（15分より古い鍵は、止まった実行の残りとして ETag が同じときだけ引き継ぐ）→ 鍵を取ったあと・保存の直前にもう一度確かめる
 *   3. 書く前の自己検査（GitHub Actions では、書く前の blog:selftest が毎日これで止めていた）… 検索語の取り合いが無いこと
 *   4. 公開の前の点検（GitHub Actions の、保存のあとの blog:audit・seo:audit に当たる）… 保存する Markdown をサイトと同じ読み方で読めること（parsePost）、
 *      公開済みの記事の点検（auditPost）に合格すること、検索語の取り合い・題名と説明文の重複が無いこと。
 *      ビルドと site:check は Cron の中では動かせない（記事のページは同じ部品で描かれ、記事ごとの部分は 4 と generatePost の検査で確かめている）
 *   5. 保存 … Blob に「無いときだけ作る」（上書きしない）。見直し（リライト）も、その日のフォルダに同じ slug で置く
 *   6. 関数の時間の上限（800 秒）… 560 秒を過ぎたら新しく書き始めず、740 秒で API の呼び出しを打ち切る。書き直しの途中なら、続きの状態を
 *      blog/state/resume/<日付>.json に置き、その日の次の回（予備の回）が続きから直す（書く回数は合わせて5回まで）
 *   7. 鍵は、公開・見送り・不合格・失敗のどれでも消す（予備の回がすぐやり直せる）
 *   8. 実行の記録 … blog/runs/<日付>/<時刻>-<回>-<結果>[-<題材>].json。app/api/cron/daily-post/route.ts が書く
 *
 * 公開の方針（2026-12-07 から。依頼者「下書きせずにそのまま反映させて」）
 *   - 機械の検査・読み直し・公開の前の点検のすべてに通った記事は、そのまま公開する（人の確認を待つ下書きは作らない）。検査は1つも緩めていない
 *   - 基準を満たさなかった記事は、公開しない・下書きにも残さない。原稿と指摘は、その題材の実行の記録
 *     （<時刻>-<回>-failed-<題材>.json）にだけ残す。その題材は、その日はもう選ばない（次の日はまた選ばれる）
 *   - 同じ回の中で、別の題材で書き直す（1回の実行で MAX_TOPIC_ATTEMPTS＝3 題材まで。題材ごとに、いつもの書き直し）。
 *     新しい題材を始めるのは「経過した時間＋1.3×（いちばん長くかかった題材の時間）＋60秒 ＜ 1回の実行の時間（RUN_BUDGET_MS＝600秒）」のときだけ
 *   - 朝の回が公開できなければ、予備の回がほかの題材でもう一度試す
 *   - 書ける題材が1つも無いときは、その場で題材を1回だけ補充して（lib/blog-generator/auto-topics.ts）、続けて書く
 */
export const LOCK_STALE_MS = 15 * 60 * 1000;
/** 新しく書き始めてよい時間と、API の呼び出しを打ち切る時間（実行の始まりから。関数の上限は 800 秒） */
export const SOFT_BUDGET_MS = 560_000;
export const HARD_BUDGET_MS = 740_000;

/** 基準を満たさなかった題材を休ませる日数（1日だけ落ちた／REJECT_LONG_DAYS 日のうちに2日以上落ちた） */
export const REJECT_REST_DAYS = 7;
export const REJECT_LONG_DAYS = 30;
/** 1回の実行の時間（別の題材を試し始めてよいかの判定に使う。関数の上限 800 秒の中で、600 秒まで） */
export const RUN_BUDGET_MS = 600_000;
/** 1回の実行で試す題材の数の上限 */
export const MAX_TOPIC_ATTEMPTS = 3;

/** 日本時間の時刻（HHmmss。実行の記録の名前に使う） */
export const jstTime = (d: Date) => new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(11, 19).replaceAll(":", "");

export type LockResult = { ok: true; ref: string; reused: boolean } | { ok: false; reason: string };

/** その日の記事（公開・更新）。予備の回の公開の確認と、二重投稿の防止に使う */
export type TodaysPost = { slug: string; title: string; updatedAt: string; source: "blob" | "git" };

const JSON_TYPE = "application/json";

export class BlobPostStore {
  private readonly runId = randomUUID();
  /** ops・localDir は試験用（既定は本物の Vercel Blob と content/blog） */
  constructor(
    readonly ops: BlobOps = vercelBlobOps(),
    private readonly localDir?: string,
  ) {}

  /** 公開中の記事（Git と Blob を合わせた一覧。サイトの getAllPosts と同じ合わせ方。Next.js のキャッシュは通さない） */
  async allPosts(today: string = todayJst()): Promise<Post[]> {
    const fromBlob = await readBlobPosts(await this.ops.list(POSTS_PREFIX), (e) => this.ops.read(e.pathname));
    return mergePosts(getLocalPosts(this.localDir), fromBlob, today);
  }

  /**
   * その日に公開・更新した記事（Blob のその日のフォルダ → 合わせた一覧の順に探す）。
   * Blob のその日のフォルダに物があれば、読めなくても「ある」とみなす（二重投稿にしない）
   */
  async todaysPost(today: string, posts?: Post[]): Promise<TodaysPost | null> {
    const entries = (await this.ops.list(`${POSTS_PREFIX}${today}/`)).filter((e) => e.pathname.endsWith(".md"));
    for (const e of entries) {
      const raw = await this.ops.read(e.pathname).catch(() => null);
      let title = "";
      let updatedAt = today;
      try {
        if (raw) ({ title, updatedAt } = parsePost(raw, `${slugFromPath(e.pathname)}.md`));
      } catch {
        // 読めない記事でも「その日の記事がある」には数える
      }
      return { slug: slugFromPath(e.pathname), title, updatedAt, source: "blob" };
    }
    const list = posts ?? (await this.allPosts(today));
    const p = list.find((x) => x.publishedAt === today || x.updatedAt === today);
    return p ? { slug: p.slug, title: p.title, updatedAt: p.updatedAt, source: "git" } : null;
  }

  /** その日に基準を満たさなかった題材・記事（実行の記録の名前の failed-<題材>。12/7 までの名前 draft-<題材> も読む）。その日の自動の回はこれを選ばない */
  async rejectedToday(today: string): Promise<Set<string>> {
    const out = new Set<string>();
    for (const e of await this.ops.list(`${RUNS_PREFIX}${today}/`)) {
      const r = parseRunPath(e.pathname);
      if ((r?.status === "failed" || r?.status === "draft") && r.topicId) out.add(r.topicId);
    }
    return out;
  }

  /**
   * 前の日までに基準を満たさなかった題材・記事（実行の記録の名前から数える）。しばらく選ばず、ほかの題材に回す：
   * 1日だけ落ちたものは REJECT_REST_DAYS 日、REJECT_LONG_DAYS 日のうちに2日以上落ちたものは、その日数のあいだ選ばない。
   * （給湯器の専門サイトで、同じ題材を毎日選び、毎日同じ所で落ちて、何日も記事が出なかった。同じ止まり方をしないように 2026-12-26 に足した）
   */
  async restingTopics(today: string): Promise<Set<string>> {
    const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
    const failedOn = new Map<string, Set<string>>();
    for (const e of await this.ops.list(RUNS_PREFIX)) {
      const r = parseRunPath(e.pathname);
      if ((r?.status !== "failed" && r?.status !== "draft") || !r.topicId) continue;
      const ago = day(today) - day(r.date);
      if (ago <= 0 || ago > REJECT_LONG_DAYS) continue;
      failedOn.set(r.topicId, (failedOn.get(r.topicId) ?? new Set()).add(r.date));
    }
    const out = new Set<string>();
    for (const [slug, days] of failedOn) {
      const last = Math.min(...[...days].map((d) => day(today) - day(d)));
      if (days.size >= 2 || last <= REJECT_REST_DAYS) out.add(slug);
    }
    return out;
  }

  /** いま選ばない題材・記事（その日に落ちたもの＋前の日までに落ちて休ませているもの） */
  async avoidedTopics(today: string): Promise<Set<string>> {
    const [a, b] = await Promise.all([this.rejectedToday(today), this.restingTopics(today)]);
    return new Set([...a, ...b]);
  }

  /** その日の鍵を取る。force（題材の指定など）は今日の記事の有無を見ないが、実行中の鍵は奪わない */
  async acquireLock(today: string, force = false): Promise<LockResult> {
    if (!force) {
      const done = await this.todaysPost(today);
      if (done) return { ok: false, reason: `今日（${today}）は、すでに記事を公開または更新しています（${done.slug}）` };
    }
    const lock = await this.takeLock(today);
    if (!lock.ok || force) return lock;
    // 鍵を取る間に、ほかの実行が公開を終えて鍵を消していた場合
    const done = await this.todaysPost(today);
    if (done) {
      await this.release(lock.ref);
      return { ok: false, reason: `今日（${today}）は、すでに記事を公開または更新しています（${done.slug}）` };
    }
    return lock;
  }

  /** 題材の補充の鍵（blog/locks/topics.json。日の鍵と同じ決まり） */
  async acquireTopicsLock(): Promise<LockResult> {
    return this.takeLockAt(TOPICS_LOCK_PATH, "題材の補充が実行中です");
  }

  private takeLock(today: string): Promise<LockResult> {
    return this.takeLockAt(lockPath(today), "今日の自動投稿が実行中です");
  }

  /** 鍵を「無いときだけ作る」。15分より古い鍵は、止まった実行の残りとして ETag が同じときだけ引き継ぐ */
  private async takeLockAt(p: string, busy: string): Promise<LockResult> {
    const body = JSON.stringify({ runId: this.runId, startedAt: new Date().toISOString() });
    if ((await this.ops.create(p, body, JSON_TYPE)) === "created") return { ok: true, ref: p, reused: false };
    const held = await this.ops.head(p);
    if (!held) {
      // ちょうど前の実行が終わって消した
      if ((await this.ops.create(p, body, JSON_TYPE)) === "created") return { ok: true, ref: p, reused: false };
      return { ok: false, reason: "同じ時刻に別の実行が始まったため、こちらは止めました" };
    }
    if (Date.now() - Date.parse(held.uploadedAt) < LOCK_STALE_MS) {
      // 自分が置いた鍵が、送り直しで「すでにある」と返った場合は、自分の鍵
      const raw = await this.ops.read(p, { fresh: true }).catch(() => null);
      if (raw?.includes(this.runId)) return { ok: true, ref: p, reused: false };
      return { ok: false, reason: busy };
    }
    if ((await this.ops.replace(p, body, JSON_TYPE, held.etag)) === "replaced") return { ok: true, ref: p, reused: true };
    return { ok: false, reason: "同じ時刻に別の実行が始まったため、こちらは止めました" };
  }

  /** 記事を Blob に置く（上書きしない）。保存の直前に、その日の記事がほかの実行で公開されていないかをもう一度確かめる */
  async save(markdown: string, slug: string, today: string, force = false): Promise<string> {
    if (!force) {
      const done = (await this.ops.list(`${POSTS_PREFIX}${today}/`)).find((e) => e.pathname.endsWith(".md"));
      if (done) throw new Error(`保存の直前に、同じ日の記事が見つかりました（${done.pathname}）。ほかの実行が先に公開したため、こちらは保存しません`);
    }
    const p = postPath(today, slug);
    if ((await this.ops.create(p, markdown, "text/markdown; charset=utf-8")) === "exists") throw new Error(`同じ名前の記事がすでにあります（${p}）`);
    return p;
  }

  async release(ref: string) {
    if (!ref.startsWith(LOCKS_PREFIX)) return;
    await this.ops.remove(ref).catch((e) => console.warn("[blog] 鍵を消せませんでした（15分たつと、次の実行が古い鍵として引き継ぎます）", e));
  }

  /** 時間の上限で止めた記事の続き（その日のものだけ。形が違えば無いものとして扱う） */
  async readResume(today: string): Promise<ResumeState | null> {
    const raw = await this.ops.read(resumePath(today), { fresh: true }).catch(() => null);
    if (!raw) return null;
    try {
      const s = JSON.parse(raw) as ResumeState;
      return s && s.v === 1 && s.date === today && typeof s.slug === "string" && typeof s.attempts === "number" && s.out ? s : null;
    } catch {
      return null;
    }
  }

  async writeResume(state: ResumeState) {
    const p = resumePath(state.date);
    const body = JSON.stringify(state);
    const cur = await this.ops.head(p);
    const r = cur ? await this.ops.replace(p, body, JSON_TYPE, cur.etag) : await this.ops.create(p, body, JSON_TYPE);
    if (r !== "created" && r !== "replaced") throw new Error(`続きの状態を置けませんでした（${p}：${r}）`);
  }

  async clearResume(today: string) {
    const p = resumePath(today);
    if (await this.ops.head(p).catch(() => null)) await this.ops.remove(p).catch((e) => console.warn("[blog] 続きの状態を消せませんでした", e));
  }

  /** 実行の記録を置く（失敗しても本体は止めない）。置いた場所を返す（置けなければ undefined） */
  async record(today: string, time: string, slot: string, status: RunStatus, topicId: string | undefined, body: unknown): Promise<string | undefined> {
    const p = runPath(today, time, slot, status, topicId);
    return this.ops
      .create(p, JSON.stringify(body, null, 2), JSON_TYPE)
      .then((r) => (r === "created" ? p : undefined))
      .catch((e) => {
        console.warn("[blog] 実行の記録を残せませんでした", e);
        return undefined;
      });
  }

  /** 題材の補充の記録を置く（blog/runs/<日付>/<時刻>-topics-<結果>.json） */
  async recordTopics(today: string, time: string, status: TopicsRunStatus, body: unknown) {
    await this.ops.create(topicsRunPath(today, time, status), JSON.stringify(body, null, 2), JSON_TYPE).catch((e) => console.warn("[blog] 題材の補充の記録を残せませんでした", e));
  }
}

/** 検索語の取り合い（誤りだけ）。書く前は公開中の一覧で、公開の前は今回の記事を入れた一覧で確かめる（blog:selftest の 7・seo:audit の 3） */
export function keywordErrors(posts: Post[]): string[] {
  return keywordConflicts(fullKeywordMap(posts))
    .filter((c) => c.level === "error")
    .map((c) => c.message);
}

/**
 * 公開の前の点検（GitHub Actions の、保存のあとの「blog:audit」「seo:audit」と、ビルドでの記事の読み込みに当たる）。
 * 今回の記事を入れた一覧で、サイトと同じ読み方で読めること・公開済みの記事の点検に合格すること・
 * 検索語の取り合いが無いこと・題名と説明文がほかの記事と同じでないことを確かめる
 */
export function prePublishCheck(draft: ArticleDraft, markdown: string, posts: Post[], today: string, autoTopics: readonly Topic[] = []): string[] {
  let post: Post;
  try {
    post = parsePost(markdown, `${draft.slug}.md`);
  } catch (e) {
    return [`サイトで記事として読めません：${e instanceof Error ? e.message : String(e)}`];
  }
  const all = mergePosts(
    posts.filter((p) => p.slug !== post.slug),
    [post],
    today,
  );
  if (!all.some((p) => p.slug === post.slug)) return [`公開日（${post.publishedAt}）が今日（${today}）より後のため、サイトに出ません`];
  const problems: string[] = [];
  const audit = auditPost(post, all, loadFactSheet(), autoTopics);
  problems.push(...audit.errors.map((e) => `点検（blog:audit と同じ検査）：${e}`));
  problems.push(...keywordErrors(all).map((e) => `検索語の取り合い（seo:audit と同じ検査）：${e}`));
  for (const p of all) {
    if (p.slug === post.slug) continue;
    if (p.title === post.title) problems.push(`題名が /blog/${p.slug} と同じです（seo:audit の title の重複）`);
    if (p.description === post.description) problems.push(`説明文が /blog/${p.slug} と同じです（seo:audit の description の重複）`);
  }
  return problems;
}

/** 基準を満たさなかった（または時間の上限で止めた）題材1つ分の要約（原稿と指摘の全文は、その題材の実行の記録にある） */
export type AttemptSummary = {
  /** その回の何番目の題材か */
  n: number;
  mode: GenerateMode;
  slug: string;
  status: "failed" | "timed-out";
  title?: string;
  reason: string;
  problems?: string[];
  /** 書いた回数（執筆＋書き直し） */
  attempts: number;
  cost: number;
  seconds: number;
  /** 原稿と指摘を残した実行の記録 */
  record?: string;
};

/** 1回の実行の結果（route.ts が記録と応答に使う） */
export type DailyResult = {
  /** 基準を満たさなかった記事は下書きにしない（failed。原稿と指摘は題材ごとの実行の記録に残す） */
  status: "published" | "skipped" | "failed" | "dry-run";
  mode?: GenerateMode;
  slug?: string;
  title?: string;
  location?: string;
  reason?: string;
  problems?: string[];
  attempts?: number;
  /** この回の費用の合計（試した題材すべてと、題材の補充） */
  cost?: number;
  durationMs: number;
  /** 最初の原稿のモデル（2026-12-09 から claude-haiku-5-5）。書き直しは rewriteModel、読み直しは reviewModel */
  model: string;
  rewriteModel: string;
  reviewModel: string;
  /** 役割ごとの使った量と費用（この回で試した題材すべてと、その場の題材の補充。draft・rewrite・review・topics） */
  roles?: Partial<Record<Role, RoleUsage>>;
  /** API の利用上限で、その回を止めた（どの題材も不合格にしていない。続きの状態も消していない） */
  stop?: "api-usage-limit";
  /** API の呼び出しごとの時間と量（最後に試した題材の分） */
  calls?: CallRecord[];
  /** 関数の時間の上限で止めた（resumeSaved なら、その日の次の回が続きから直す） */
  timedOut?: boolean;
  resumeSaved?: boolean;
  /** 前の回の続きから書いた */
  resumed?: boolean;
  /** 基準を満たさなかった題材（この回で試した順） */
  tried?: AttemptSummary[];
  /** この回の中で行った題材の補充（書ける題材が無かったとき） */
  /** 今日は季節が合わず見送った題材（使わないことにはしていない。季節が来たら選ぶ） */
  seasonDeferred?: { count: number; titles: string[] };
  topics?: { status: TopicsRunStatus; reason: string; added: number; rejected: number; cost: number; modelFallback?: ModelFallback };
  /** 依頼が受け付けられず、安全網のモデル（Opus ではない）でやり直した最初の記録 */
  modelFallback?: ModelFallback;
  log?: string[];
};

export type DailyOptions = {
  slot?: string;
  dryRun?: boolean;
  /** 題材の slug を指定して新しい記事を書く／見直す記事の slug を指定する（今日の記事があっても書く。続きの状態は使わない） */
  topic?: string;
  refresh?: string;
  mode?: GenerateMode;
  /** 今日の記事があっても、もう1本書く。指定しなければ、topic・refresh を指定したときだけ */
  force?: boolean;
  store?: BlobPostStore;
  /** 試験用：今日の日付（既定は日本時間の今日） */
  today?: string;
  /** 試験用：API を呼ばずに、この原稿を順に使う */
  fixtures?: ArticleOutput[];
  /** 試験用：時間の上限（既定 560 秒・740 秒）と、別の題材を試し始めてよい時間（既定 600 秒） */
  softBudgetMs?: number;
  hardBudgetMs?: number;
  runBudgetMs?: number;
  /** 試験用：generatePost の代わり（時間の上限で止まった回の扱いを、API を呼ばずに確かめる） */
  generate?: typeof generatePost;
  /** 試験用：人が決めた題材の代わり（既定は topics.ts）と、題材の補充で API の代わりに候補を返す関数 */
  curatedTopics?: readonly Topic[];
  topicsAsk?: TopicsAsk;
  /** 試験用：API の代わり（偽の fetch を持つ Anthropic。書く・読み直す・題材の補充の依頼の形と、応答の読み方を確かめる） */
  client?: Anthropic;
};

/**
 * 1回の実行。鍵を取り、書いて検査し、通れば Blob に置く。鍵は必ず消す。
 * 自動の回（題材・記事の指定なし）は、基準を満たさなかったら同じ回の中で別の題材を試す（MAX_TOPIC_ATTEMPTS まで）
 */
export async function runDailyPost(opts: DailyOptions = {}): Promise<DailyResult> {
  const started = Date.now();
  const today = opts.today ?? todayJst();
  const store = opts.store ?? new BlobPostStore();
  const slot = opts.slot ?? "main";
  const done = (r: Omit<DailyResult, "durationMs" | "model" | "rewriteModel" | "reviewModel">): DailyResult => ({
    ...r,
    durationMs: Date.now() - started,
    model: DRAFT_MODEL,
    rewriteModel: WRITER_MODEL,
    reviewModel: REVIEW_MODEL,
  });

  if (!opts.fixtures && !opts.client && !process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    // GitHub Actions の旧方式と同じく、キーが無い日は失敗にする（2026-12-02 から。何もしない日が続いても気づけないため）
    return done({ status: "failed", reason: "ANTHROPIC_API_KEY が Vercel の環境変数にないため、記事を書きませんでした" });
  }

  // 題材・記事を指定した実行は、今日の記事があっても書く（GitHub Actions の手動の実行と同じ）
  const manual = Boolean(opts.topic || opts.refresh);
  const forced = opts.force ?? manual;
  let ref: string | null = null;
  if (!opts.dryRun) {
    const lock = await store.acquireLock(today, forced);
    if (!lock.ok) return done({ status: "skipped", reason: lock.reason });
    ref = lock.ref;
  }
  try {
    const existing = await store.allPosts(today);

    // 書く前の自己検査（GitHub Actions では blog:selftest の「検索語の取り合い」で、毎日、書く前に止めていた）
    const conflicts = keywordErrors(existing);
    if (conflicts.length) return done({ status: "failed", reason: `書く前の自己検査で止めました（検索語の取り合い）：${conflicts.slice(0, 5).join(" / ")}`, problems: conflicts });

    // 自動の回だけ、前の回が時間の上限で止めた続きを使う（題材の指定・試し書きの回は使わない・消さない）
    const auto = !manual && !opts.dryRun;
    const resume = auto ? await store.readResume(today) : null;
    // 自動の回は、その日に基準を満たさなかった題材を選ばない（朝の回も予備の回も。同じ日に同じ題材を書き直さない）。
    // 前の日までに落ちた題材も、しばらく休ませる（restingTopics）
    const avoid = auto ? await store.avoidedTopics(today).catch(() => new Set<string>()) : new Set<string>();
    let autoTopics: Topic[] = await readAutoTopics(store.ops);
    const notes: string[] = [];
    let extraCost = 0;
    // 依頼が受け付けられず、安全網のモデルでやり直した最初の記録（この回の記録の modelFallback）
    let modelFallback: ModelFallback | undefined;
    // この回の API の呼び出しすべて（試した題材・その場の題材の補充）。役割ごとの費用（roles）に使う
    const allCalls: CallRecord[] = [];

    // 書ける題材が1つも無ければ、その場で1回だけ補充してから書く（題材の補充の回を待たない）
    let topicsRun: DailyResult["topics"];
    if (auto && !resume && !pickTopic(existing, undefined, avoid, autoTopics, opts.curatedTopics, today)) {
      const r: TopicsRun = await replenishTopics({
        store,
        posts: existing,
        today,
        trigger: "post-run",
        maxCalls: 1,
        threshold: TOPICS_THRESHOLD,
        ask: opts.topicsAsk,
        client: opts.client,
        deadline: started + (opts.hardBudgetMs ?? HARD_BUDGET_MS),
        // 書く＋読み直す時間を残す（最初の1回は必ず呼ぶ。効くのは、出力が上限で切れたときの候補を半分にしたやり直しだけ）
        budgetMs: INLINE_TOPICS_BUDGET_MS,
        curated: opts.curatedTopics,
        avoid,
      });
      await store.recordTopics(today, jstTime(new Date()), r.status, { at: new Date().toISOString(), slot, ...topicsRecord(r) });
      autoTopics = r.topics;
      extraCost += r.cost;
      allCalls.push(...r.usage);
      modelFallback ??= r.modelFallback;
      topicsRun = { status: r.status, reason: r.reason, added: r.accepted.length, rejected: r.rejected.length, cost: r.cost, ...(r.modelFallback ? { modelFallback: r.modelFallback } : {}) };
      notes.push(`書ける題材が残っていなかったため、その場で題材を補充しました（${r.status}・足した題材 ${r.accepted.length} 件）：${r.reason}`);
      // API の利用上限：書く呼び出しもせずに、この回を止める
      if (r.usageLimit) {
        return done({ status: "failed", stop: "api-usage-limit", reason: `api-usage-limit：API の利用上限に達したため、この回は書きません（${r.reason}）`, cost: extraCost || undefined, topics: topicsRun, modelFallback, roles: usageByRole(allCalls), log: notes });
      }
    }

    const runBudget = opts.runBudgetMs ?? RUN_BUDGET_MS;
    const maxTopics = auto ? MAX_TOPIC_ATTEMPTS : 1;
    const tried: AttemptSummary[] = [];
    let longest = 0;
    let result: GenerateResult | undefined;
    let resumeSaved: boolean | undefined;
    let resumed: boolean | undefined;
    // API の利用上限で止めた（別の題材は試さない・この題材を不合格にしない・続きの状態は消さない）
    let usageStop: UsageLimitStop | undefined;

    for (let n = 1; n <= maxTopics; n++) {
      if (n > 1) {
        const elapsed = Date.now() - started;
        if (!(elapsed + 1.3 * longest + 60_000 < runBudget)) {
          notes.push(
            `別の題材は試しません（経過 ${Math.round(elapsed / 1000)} 秒＋最長の題材 ${Math.round(longest / 1000)} 秒×1.3＋60 秒が、1回の実行の時間 ${Math.round(runBudget / 1000)} 秒を超えるため）`,
          );
          break;
        }
        notes.push(`${n}つ目の題材を試します（ここまでに基準を満たさなかった題材：${tried.map((t) => t.slug).join("、")}）`);
      }
      const useResume = n === 1 && resume ? resume : undefined;
      const t0 = Date.now();
      try {
        result = await (opts.generate ?? generatePost)({
          posts: existing,
          today,
          dryRun: Boolean(opts.dryRun),
          topic: opts.topic,
          refresh: opts.refresh,
          mode: opts.mode,
          force: forced,
          fixtures: opts.fixtures,
          resume: useResume,
          avoid,
          autoTopics,
          curatedTopics: opts.curatedTopics,
          deadline: started + (opts.hardBudgetMs ?? HARD_BUDGET_MS),
          softDeadline: started + (opts.softBudgetMs ?? SOFT_BUDGET_MS),
          gate: (draft, markdown) => prePublishCheck(draft, markdown, existing, today, autoTopics),
          store: { save: (draft, markdown) => store.save(markdown, draft.slug, today, forced) },
          client: opts.client,
        });
      } catch (e) {
        if (!(e instanceof UsageLimitStop)) throw e;
        // API の利用上限：その場で止める。この題材の「不合格」の記録（failed-<題材>）は作らず、avoid にも入れない。続きの状態（resume）も残したまま
        usageStop = e;
        allCalls.push(...e.calls);
        if (useResume) resumed = true;
        break;
      }
      const ms = Date.now() - t0;
      longest = Math.max(longest, ms);
      if (useResume) resumed = true;
      if (result.status !== "skipped") {
        modelFallback ??= result.modelFallback;
        allCalls.push(...(result.calls ?? []));
      }

      // 続きの状態の片付け：時間で止めた回は置き直し、それ以外（公開・不合格・見送り）は消す
      if (auto) {
        if (result.status === "rejected" && result.timedOut && result.resume) {
          resumeSaved = await store
            .writeResume(result.resume)
            .then(() => true)
            .catch((e) => {
              console.error("[blog] 続きの状態を置けませんでした", e);
              return false;
            });
        } else if (useResume || (result.status === "rejected" && result.timedOut)) {
          await store.clearResume(today);
        }
      }
      if (result.status !== "rejected") break;

      // 基準を満たさなかった（または時間の上限で止めた）題材。公開しない・下書きにも残さない。
      // 原稿と指摘は、その題材の実行の記録にだけ残す（その日の自動の回は、この題材をもう選ばない）
      const summary: AttemptSummary = {
        n,
        mode: result.mode,
        slug: result.slug,
        status: result.timedOut ? "timed-out" : "failed",
        title: result.lastDraft?.title,
        reason: result.reason,
        problems: result.problems?.slice(0, 20),
        attempts: result.attempts,
        cost: result.cost,
        seconds: Math.round(ms / 1000),
      };
      if (!opts.dryRun) {
        const at = new Date();
        summary.record = await store.record(today, jstTime(at), slot, "failed", result.slug, {
          at: at.toISOString(),
          slot,
          kind: "attempt",
          ...summary,
          timedOut: result.timedOut,
          resumeSaved: result.timedOut ? resumeSaved : undefined,
          model: DRAFT_MODEL,
          rewriteModel: WRITER_MODEL,
          reviewModel: REVIEW_MODEL,
          roles: usageByRole(result.calls ?? []),
          calls: result.calls,
          modelFallback: result.modelFallback,
          log: result.log,
          article: result.lastDraft ? toMarkdown(result.lastDraft) : undefined,
        });
      }
      tried.push(summary);
      avoid.add(result.slug);
      // 時間の上限で止めた：続きは次の回（予備の回）が直す
      if (result.timedOut) break;
    }
    const triedCost = tried.reduce((sum, t) => sum + t.cost, 0);
    const roles = usageByRole(allCalls);
    if (usageStop) {
      // API の利用上限で止めた回（どの題材も不合格にしていない。予備の回・次の日は、同じ題材から書く）
      return done({
        status: "failed",
        stop: "api-usage-limit",
        reason: `api-usage-limit：API の利用上限に達したため、この回を止めました（ほかのモデルでやり直さず、別の題材も試していません）：${usageStop.message}`,
        cost: triedCost + extraCost + usageStop.cost,
        calls: usageStop.calls,
        roles,
        resumed,
        tried: tried.length ? tried : undefined,
        topics: topicsRun,
        modelFallback,
        log: [...notes, ...usageStop.log],
      });
    }
    if (!result) throw new Error("記事を書く処理を1回も行いませんでした");

    const log = [...notes, ...result.log];
    const deferred = seasonDeferredTopics(existing, { avoid, auto: autoTopics, curated: opts.curatedTopics, today });
    const seasonDeferred = { count: deferred.length, titles: deferred.slice(0, 5).map((t) => `${t.title}（${t.words.join("・")}：${t.months.join("・")}月）`) };
    const common = { log, resumed, tried: tried.length ? tried : undefined, topics: topicsRun, modelFallback, seasonDeferred, roles };
    switch (result.status) {
      case "published":
        return done({
          status: "published",
          mode: result.mode,
          slug: result.draft.slug,
          title: result.draft.title,
          location: result.file,
          attempts: result.attempts,
          cost: result.cost + triedCost + extraCost,
          calls: result.calls,
          ...common,
        });
      case "dry-run":
        return done({ status: "dry-run", mode: result.mode, slug: result.draft.slug, title: result.draft.title, attempts: result.attempts, cost: result.cost + triedCost + extraCost, calls: result.calls, ...common });
      case "skipped":
        // 今日の分が公開済みなら正常。題材切れなど「書くものが無い」は、人の対応が要るので失敗にする（GitHub Actions でも失敗にしていた）
        return done({ status: result.alreadyPosted ? "skipped" : "failed", reason: result.reason, cost: triedCost + extraCost || undefined, ...common });
      default: {
        // rejected（試した題材がすべて基準を満たさなかった・時間の上限で止めた）。公開しない・下書きにも残さない。
        // default にしているのは、try／finally の中の switch の網羅を tsc が読み切れないため
        const reason = result.timedOut
          ? `${result.reason}${resumeSaved ? "" : "（続きの状態を置けなかったため、次の回は別の題材から書きます）"}`
          : `${tried.length}つの題材を試しましたが、どれも基準を満たさなかったため、この回は公開しません（下書きは作りません。原稿と指摘は、題材ごとの実行の記録に残しました）`;
        return done({
          status: "failed",
          mode: result.mode,
          slug: result.slug,
          title: result.lastDraft?.title,
          reason,
          problems: result.problems,
          attempts: result.attempts,
          cost: triedCost + extraCost,
          calls: result.calls,
          timedOut: result.timedOut,
          resumeSaved,
          ...common,
        });
      }
    }
  } catch (e) {
    return done({ status: "failed", reason: e instanceof Error ? `${e.name}: ${e.message}` : String(e) });
  } finally {
    if (ref) await store.release(ref);
  }
}

/**
 * 題材の補充の回（Vercel Cron：/api/cron/daily-post?slot=topics。毎日 3:50）。
 * 使える題材が TOPICS_THRESHOLD 件未満なら補充する（API は MAX_TOPIC_CALLS 回まで）。それ以上なら API を呼ばずに見送る
 */
export async function runTopicsSlot(
  opts: { store?: BlobPostStore; today?: string; ask?: TopicsAsk; curatedTopics?: readonly Topic[]; hardBudgetMs?: number; client?: Anthropic } = {},
): Promise<TopicsRun> {
  const started = Date.now();
  const today = opts.today ?? todayJst();
  const store = opts.store ?? new BlobPostStore();
  const posts = await store.allPosts(today);
  return replenishTopics({
    store,
    posts,
    today,
    trigger: "cron",
    maxCalls: MAX_TOPIC_CALLS,
    threshold: TOPICS_THRESHOLD,
    ask: opts.ask,
    client: opts.client,
    curated: opts.curatedTopics,
    deadline: started + (opts.hardBudgetMs ?? HARD_BUDGET_MS),
  });
}
