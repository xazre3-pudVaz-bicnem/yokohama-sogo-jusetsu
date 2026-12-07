import { randomUUID } from "node:crypto";
import { getLocalPosts, mergePosts, parsePost, readBlobPosts, type Post } from "@/lib/blog";
import { LOCKS_PREFIX, POSTS_PREFIX, RUNS_PREFIX, lockPath, parseRunPath, postPath, resumePath, runPath, slugFromPath, vercelBlobOps, type BlobOps, type RunStatus } from "@/lib/blog-blob";
import { auditPost } from "@/lib/blog-generator/audit";
import { loadFactSheet } from "@/lib/blog-generator/facts";
import {
  generatePost,
  REVIEW_MODEL,
  todayJst,
  toMarkdown,
  WRITER_MODEL,
  type ArticleOutput,
  type CallRecord,
  type GenerateMode,
  type GenerateResult,
  type ResumeState,
} from "@/lib/blog-generator/generate";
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
 *   8. 実行の記録 … blog/runs/<日付>/<時刻>-<回>-<結果>[-<題材>].json（不合格は原稿と指摘も）。app/api/cron/daily-post/route.ts が書く
 */
export const LOCK_STALE_MS = 15 * 60 * 1000;
/** 新しく書き始めてよい時間と、API の呼び出しを打ち切る時間（実行の始まりから。関数の上限は 800 秒） */
export const SOFT_BUDGET_MS = 560_000;
export const HARD_BUDGET_MS = 740_000;

export type LockResult = { ok: true; ref: string; reused: boolean } | { ok: false; reason: string };

/** その日の記事（公開・更新）。予備の回の公開の確認と、二重投稿の防止に使う */
export type TodaysPost = { slug: string; title: string; updatedAt: string; source: "blob" | "git" };

const JSON_TYPE = "application/json";

export class BlobPostStore {
  private readonly runId = randomUUID();
  /** ops・localDir は試験用（既定は本物の Vercel Blob と content/blog） */
  constructor(
    private readonly ops: BlobOps = vercelBlobOps(),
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

  /** その日に基準を満たさなかった題材・記事（実行の記録の名前。予備の回はこれを選ばない） */
  async rejectedToday(today: string): Promise<Set<string>> {
    const out = new Set<string>();
    for (const e of await this.ops.list(`${RUNS_PREFIX}${today}/`)) {
      const r = parseRunPath(e.pathname);
      if (r?.status === "draft" && r.topicId) out.add(r.topicId);
    }
    return out;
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

  private async takeLock(today: string): Promise<LockResult> {
    const p = lockPath(today);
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
      return { ok: false, reason: "今日の自動投稿が実行中です" };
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

  /** 実行の記録を置く（失敗しても本体は止めない） */
  async record(today: string, time: string, slot: string, status: RunStatus, topicId: string | undefined, body: unknown) {
    await this.ops.create(runPath(today, time, slot, status, topicId), JSON.stringify(body, null, 2), JSON_TYPE).catch((e) => console.warn("[blog] 実行の記録を残せませんでした", e));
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
export function prePublishCheck(draft: ArticleDraft, markdown: string, posts: Post[], today: string): string[] {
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
  const audit = auditPost(post, all, loadFactSheet());
  problems.push(...audit.errors.map((e) => `点検（blog:audit と同じ検査）：${e}`));
  problems.push(...keywordErrors(all).map((e) => `検索語の取り合い（seo:audit と同じ検査）：${e}`));
  for (const p of all) {
    if (p.slug === post.slug) continue;
    if (p.title === post.title) problems.push(`題名が /blog/${p.slug} と同じです（seo:audit の title の重複）`);
    if (p.description === post.description) problems.push(`説明文が /blog/${p.slug} と同じです（seo:audit の description の重複）`);
  }
  return problems;
}

/** 1回の実行の結果（route.ts が記録と応答に使う） */
export type DailyResult = {
  status: "published" | "skipped" | "draft" | "failed" | "dry-run";
  mode?: GenerateMode;
  slug?: string;
  title?: string;
  location?: string;
  reason?: string;
  problems?: string[];
  attempts?: number;
  cost?: number;
  durationMs: number;
  model: string;
  reviewModel: string;
  /** API の呼び出しごとの時間と量 */
  calls?: CallRecord[];
  /** 関数の時間の上限で止めた（resumeSaved なら、その日の次の回が続きから直す） */
  timedOut?: boolean;
  resumeSaved?: boolean;
  /** 前の回の続きから書いた */
  resumed?: boolean;
  log?: string[];
  /** 不合格の日の原稿（Markdown。人が読んで直せるように、記録に残す） */
  article?: string;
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
  /** 試験用：時間の上限（既定 560 秒・740 秒） */
  softBudgetMs?: number;
  hardBudgetMs?: number;
  /** 試験用：generatePost の代わり（時間の上限で止まった回の扱いを、API を呼ばずに確かめる） */
  generate?: typeof generatePost;
};

/** 1回の実行。鍵を取り、書いて検査し、通れば Blob に置く。鍵は必ず消す */
export async function runDailyPost(opts: DailyOptions = {}): Promise<DailyResult> {
  const started = Date.now();
  const today = opts.today ?? todayJst();
  const store = opts.store ?? new BlobPostStore();
  const done = (r: Omit<DailyResult, "durationMs" | "model" | "reviewModel">): DailyResult => ({ ...r, durationMs: Date.now() - started, model: WRITER_MODEL, reviewModel: REVIEW_MODEL });

  if (!opts.fixtures && !process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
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
    const avoid = auto && !resume && opts.slot === "backup" ? await store.rejectedToday(today).catch(() => new Set<string>()) : undefined;

    const result: GenerateResult = await (opts.generate ?? generatePost)({
      posts: existing,
      today,
      dryRun: Boolean(opts.dryRun),
      topic: opts.topic,
      refresh: opts.refresh,
      mode: opts.mode,
      force: forced,
      fixtures: opts.fixtures,
      resume: resume ?? undefined,
      avoid,
      deadline: started + (opts.hardBudgetMs ?? HARD_BUDGET_MS),
      softDeadline: started + (opts.softBudgetMs ?? SOFT_BUDGET_MS),
      gate: (draft, markdown) => prePublishCheck(draft, markdown, existing, today),
      store: { save: (draft, markdown) => store.save(markdown, draft.slug, today, forced) },
    });

    const resumed = resume ? true : undefined;
    // 続きの状態の片付け：時間で止めた回は置き直し、それ以外（公開・不合格・見送り）は消す
    let resumeSaved: boolean | undefined;
    if (auto) {
      if (result.status === "rejected" && result.timedOut && result.resume) {
        resumeSaved = await store
          .writeResume(result.resume)
          .then(() => true)
          .catch((e) => {
            console.error("[blog] 続きの状態を置けませんでした", e);
            return false;
          });
      } else if (resume || (result.status === "rejected" && result.timedOut)) {
        await store.clearResume(today);
      }
    }

    const common = { log: result.log, resumed };
    switch (result.status) {
      case "published":
        return done({ status: "published", mode: result.mode, slug: result.draft.slug, title: result.draft.title, location: result.file, attempts: result.attempts, cost: result.cost, calls: result.calls, ...common });
      case "dry-run":
        return done({ status: "dry-run", mode: result.mode, slug: result.draft.slug, title: result.draft.title, attempts: result.attempts, cost: result.cost, calls: result.calls, ...common });
      case "skipped":
        // 今日の分が公開済みなら正常。題材切れなど「書くものが無い」は、人の対応が要るので失敗にする（GitHub Actions でも失敗にしていた）
        return done({ status: result.alreadyPosted ? "skipped" : "failed", reason: result.reason, ...common });
      default: {
        // rejected（基準を満たさなかった・時間の上限で止めた）。default にしているのは、try／finally の中の switch の網羅を tsc が読み切れないため
        // 時間の上限で、続きに使える原稿がまだ無いうちに止めた回は失敗（次の回が、はじめから書く）
        const noDraftYet = result.timedOut && !result.resume;
        return done({
          status: noDraftYet ? "failed" : "draft",
          mode: result.mode,
          slug: result.slug,
          title: result.lastDraft?.title,
          reason: result.reason,
          problems: result.problems,
          attempts: result.attempts,
          cost: result.cost,
          calls: result.calls,
          timedOut: result.timedOut,
          resumeSaved,
          article: result.lastDraft ? toMarkdown(result.lastDraft) : undefined,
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
