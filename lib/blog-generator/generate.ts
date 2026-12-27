import { inSeason, seasonOf, type SeasonInfo } from "@/lib/blog-generator/season-guard";
import { SITE_NEUTRAL_WORDS } from "@/lib/blog-generator/season-config";
import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import matter from "gray-matter";
import { z } from "zod";
import { publishedAreas } from "@/data/areas";
import { fixedKeywordOwners, normalizeKeyword, seoPageFor } from "@/data/seo-keyword-map";
import { servicePath, services } from "@/data/services";
import { isHandedOverTopic } from "@/data/specialty";
import { serviceSlugsWithWorkList, works } from "@/data/works";
import { BLOG_DIR, getAllPosts, getLocalPosts, type Post } from "@/lib/blog";
import { getCluster } from "@/lib/blog-clusters";
import { backlog } from "@/lib/blog-generator/backlog";
import { BASE_SECTIONS, loadFactSheet, type FactSheet } from "@/lib/blog-generator/facts";
import { diceBigram, shingleOverlap } from "@/lib/blog-generator/similarity";
import { topics, type Topic } from "@/lib/blog-generator/topics";
import { BODY_MAX, BODY_MIN, validateArticle, type ArticleDraft } from "@/lib/blog-generator/validate";
import { formatDateJa } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

/**
 * コラムの自動生成（1回の実行で1本。新しい記事を書くか、公開済みの記事を1本見直すか、のどちらか）。
 *
 * 新しい記事を書く日と、見直す日
 *   - 公開済みの記事に「見直す理由」があるとき、BLOG_REFRESH_RATIO（既定 0.3）の割合の日を、見直しに使う。
 *     どの日が見直しの日になるかは、日付から決まる（ランダムではない。同じ日に実行し直しても同じ結果になる）。
 *   - 見直す理由（refreshReasons）：事実シートの節が確認し直された／親ページ・主なサービスページ・施工事例への
 *     リンクが本文に無い。理由のある記事が無ければ、新しい記事を書く。
 *   - 見直しでは、理由に対応した変更が本文に入ったときだけ保存し、updatedAt を今日にする。
 *     日付だけを新しくする更新はしない（変更が入らなければ、保存しない）。
 *
 * 新しい記事の流れ
 *   1. 題材を選ぶ（lib/blog-generator/topics.ts。優先度の高い順に、既存の記事・固定ページと重ならないもの。
 *      それを使い切ったら、自動で足した題材（Vercel Blob の blog/state/topics-auto.json。lib/blog-generator/auto-topics.ts）を古い順に）
 *   2. 書く … Claude に、事実シート（docs/VERIFIED_FACTS.md）と題材を渡して原稿を書かせる
 *   3. 機械の検査 … lib/blog-generator/validate.ts（決まり文句・数値・リンク・重複）
 *   4. 読み直し … 別の呼び出しで、原稿の主張を事実シートと1つずつ照らし合わせる
 *   5. 3 と 4 の両方に通ったときだけ保存する。保存先は、毎日の自動投稿（2026-12-07 から Vercel Cron。lib/blog-generator/daily.ts）は
 *      Vercel Blob の blog/posts/<日付>/<slug>.md、手で動かす npm run blog:generate は content/blog/<slug>.md（どちらも同じ形）
 *      通らなければ、指摘を渡して書き直させる（最大 MAX_ATTEMPTS 回）。それでも通らなければ、その日は公開しない
 *
 * 「毎日かならず公開する」より「基準を満たした日だけ公開する」を優先している。
 *
 * 環境変数
 *   ANTHROPIC_API_KEY       … 必須（DRY_RUN_FIXTURE を使うときは不要）
 *   ANTHROPIC_DRAFT_MODEL   … 最初の原稿（執筆）を書くモデル（既定 claude-haiku-5-5。2026-12-09 から）
 *   ANTHROPIC_MODEL         … 書き直すモデル（既定 claude-sonnet-5-5。2026-12-09 から、検査か読み直しで不合格になったあとの書き直しだけ）
 *   ANTHROPIC_REVIEW_MODEL  … 読み直すモデル（既定 claude-sonnet-5-5。2026-12-09 まで claude-opus-5-5）
 *   ANTHROPIC_TOPICS_MODEL  … 題材の候補を出すモデル（既定 claude-haiku-5-5。lib/blog-generator/auto-topics.ts）
 *   ANTHROPIC_FALLBACKS     … "off" にすると、モデルが応答を断ったときの代替モデルへの切り替えを使わない
 *   TOPIC                   … 題材の slug を指定して書かせる（省略時は自動で選ぶ）
 *   BLOG_MODE               … "new"（新しい記事）か "refresh"（見直し）に固定する（省略時は日付から決める）
 *   BLOG_REFRESH_RATIO      … 見直しに使う日の割合（0〜1。既定 0.3）
 *   REFRESH                 … 見直す記事の slug を指定する（BLOG_MODE=refresh と合わせて使う）
 *   DRY_RUN=1               … 保存しない（生成と検査だけ行い、結果を表示する）
 *   DRY_RUN_FIXTURE=<path>  … API を呼ばず、JSON ファイルの原稿を検査に通す（仕組みの確認用）
 *   FORCE=1                 … 今日の記事がすでにあっても、もう1本書く
 */
/**
 * 役割ごとのモデル（2026-12-09 から。依頼者「opus5.5で費用がかさみすぎ　考えて」「1日の API 代が大きいサイトはちゃんと公開されてAPI代が下がる方法を探して」。
 * 定時の仕事（毎日・予備の回・題材の補充・安全網）では Opus を使わない）
 *   最初の原稿（執筆）… claude-haiku-5-5（考える adaptive・effort high。fallbacks は送らない。2026-12-07〜08 は claude-sonnet-5-5）
 *   書き直す … claude-sonnet-5-5（その記事が、機械の検査か読み直しで1回でも不合格になったあと。2026-12-08 までと同じ依頼の形）
 *   読み直す（事実確認）… claude-sonnet-5-5（考える adaptive・effort high のまま。2026-12-08 まで claude-opus-5-5。指示・合格の線・回数は変えない）
 *   題材の候補を出す … claude-haiku-5-5（effort medium。high は指示の重いサイトで考える分だけで 64000 を使い切ったため）
 */
export const DRAFT_MODEL = process.env.ANTHROPIC_DRAFT_MODEL || "claude-haiku-5-5";
export const WRITER_MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
export const REVIEW_MODEL = process.env.ANTHROPIC_REVIEW_MODEL || "claude-sonnet-5-5";
export const TOPICS_MODEL = process.env.ANTHROPIC_TOPICS_MODEL || "claude-haiku-5-5";
/**
 * 安全網（Session.json）：新しい形の依頼が受け付けられなかったとき（400 invalid_request_error・404 not_found_error）だけ、その段階を1回、別のモデルでやり直す。
 * Opus には戻さない。最初の原稿（Haiku 5.5）→ 書き直しと同じ Sonnet 5.5 の依頼の形／読み直し（Sonnet 5.5）→ claude-sonnet-5（同じ形。fallbacks だけ外す）／
 * 題材（Haiku 5.5）→ Sonnet 5.5（effort は同じ medium）。API の利用上限（usage limits・credit balance）のときは、やり直さずにその回を止める（UsageLimitStop）
 */
export const REVIEW_FALLBACK_MODEL = "claude-sonnet-5";
export const TOPICS_FALLBACK_MODEL = "claude-sonnet-5-5";
/**
 * 書く回数の上限（最初の執筆＋書き直し）。2026-12-07 に 4 → 5（書き直しを 3 → 4 回に。Vercel Cron へ移すときの方針で、書き直しの回数を 4 回にそろえた）。
 * Vercel の関数の時間の上限（800 秒）があるため、1回の実行で書き切れないときは、続きを次の回（予備の回）が引き継ぐ（合わせて5回まで）
 */
const MAX_ATTEMPTS = 5;
const MAX_TOKENS = 64000;
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** モデルに返させる原稿の形（slug・カテゴリ・日付などは、こちらで決めて足す） */
export const ArticleSchema = z.object({
  title: z.string().describe("記事の題名。全角22〜34字。検索する人の言葉を入れる。記号で飾らない"),
  description: z.string().describe("検索結果に出る説明文。70〜115字。記事で分かることを具体的に書く"),
  keywords: z.array(z.string()).describe("検索キーワード。3〜5個"),
  body: z.string().describe("本文（Markdown）。最初は導入の段落、見出しは ## から。# は使わない"),
  faq: z.array(z.object({ q: z.string(), a: z.string() })).describe("この記事に関する質問と答え。3個。本文と同じ事実だけで答える"),
  relatedArticles: z.array(z.string()).describe("関連する既存の記事の slug。0〜3個。渡された一覧にあるものだけ"),
  sources: z.array(z.string()).describe("本文で使った事実の出典 URL。事実シートの「出典」にある URL だけ。数値や制度に触れたら必ず入れる"),
});
export type ArticleOutput = z.infer<typeof ArticleSchema>;

export const ReviewSchema = z.object({
  verdict: z.enum(["pass", "fail"]).describe("issues が1件も無ければ pass"),
  issues: z
    .array(
      z.object({
        quote: z.string().describe("問題のある文（原稿からそのまま抜き出す）"),
        problem: z.string().describe("何が問題か（事実シートのどこと食い違うか、何が確認できないか）"),
        fix: z.string().describe("どう直すか（削る／事実シートのこの記述に合わせる、など）"),
      }),
    )
    .describe("直すべき点。問題が無ければ空"),
});
type ReviewOutput = z.infer<typeof ReviewSchema>;

export type GenerateMode = "new" | "refresh";

/**
 * API の呼び出し1回の記録（かかった時間と量。Vercel の関数の時間の上限の見積もりと、実行の記録に使う）。
 * cacheRead・cacheWrite はキャッシュの読み出し・書き込みの量（cache_read_input_tokens・cache_creation_input_tokens）。
 * stop は終わり方（stop_reason）、category は応答を断られたときの理由の分類（stop_details.category）。
 * role は役割（draft＝最初の原稿・rewrite＝書き直し・review＝読み直し・topics＝題材の候補）、cost はその呼び出しの費用（USD。PRICES から）
 */
export type CallRecord = { label: string; role?: Role; model: string; ms: number; input: number; output: number; cacheRead: number; cacheWrite: number; cost?: number; stop?: string; category?: string };

/** 呼び出しの役割（モデルの選び方・安全網・費用の内訳の単位） */
export type Role = "draft" | "rewrite" | "review" | "topics";

/** 役割ごとの使った量と費用（実行の記録・Vercel の Logs の blog.daily／blog.topics の roles） */
export type RoleUsage = { model: string; calls: number; input: number; output: number; cacheRead: number; cacheWrite: number; cost: number };

export function usageByRole(calls: readonly CallRecord[]): Partial<Record<Role, RoleUsage>> {
  const out: Partial<Record<Role, RoleUsage>> = {};
  for (const c of calls) {
    const role: Role = c.role ?? (/読み直し/.test(c.label) ? "review" : /題材/.test(c.label) ? "topics" : /書き直し/.test(c.label) ? "rewrite" : "draft");
    const r = (out[role] ??= { model: c.model, calls: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 });
    // 安全網でモデルが替わった回は「claude-haiku-5-5+claude-sonnet-5-5」のように並べる
    if (!r.model.split("+").includes(c.model)) r.model += `+${c.model}`;
    r.calls += 1;
    r.input += c.input;
    r.output += c.output;
    r.cacheRead += c.cacheRead;
    r.cacheWrite += c.cacheWrite;
    r.cost = Math.round((r.cost + (c.cost ?? 0)) * 1e6) / 1e6;
  }
  return out;
}

/**
 * 関数の時間の上限（Vercel の maxDuration）が近くて、書き直しの途中で止めた記事の状態。
 * 次の回（予備の回など）が、ここから続きを直す（書き直しの回数は合わせて MAX_ATTEMPTS まで）。lib/blog-generator/daily.ts が Vercel Blob に置く
 */
export type ResumeState = {
  v: 1;
  /** 始めた日（日本時間）。別の日には使わない */
  date: string;
  mode: GenerateMode;
  /** 題材の slug（新しい記事）か、見直す記事の slug */
  slug: string;
  /** 書いた回数（執筆・書き直しの呼び出しの数） */
  attempts: number;
  /** 最後に書いた原稿 */
  out: ArticleOutput;
  /** その原稿への指摘（pendingReview のときは空） */
  problems: string[];
  /** 機械の検査には通ったが、読み直しの前で止まった */
  pendingReview: boolean;
  cost: number;
  log: string[];
};

/**
 * 依頼が受け付けられず（400・404）、安全網のモデル（Opus ではない。DRAFT → WRITER_MODEL、読み直し → REVIEW_FALLBACK_MODEL、題材 → TOPICS_FALLBACK_MODEL）で
 * やり直した記録。実行の記録に modelFallback として残す。step は段階の名前（「試行1（執筆）」など）、from は受け付けなかったモデル、to はやり直したモデル
 */
export type ModelFallback = { step: string; from: string; to: string; status: number; message: string };

export type GenerateResult =
  | { status: "published"; mode: GenerateMode; slug: string; draft: ArticleDraft; file: string; attempts: number; cost: number; log: string[]; calls: CallRecord[]; modelFallback?: ModelFallback }
  | { status: "dry-run"; mode: GenerateMode; slug: string; draft: ArticleDraft; file: string; attempts: number; cost: number; log: string[]; calls: CallRecord[]; modelFallback?: ModelFallback }
  /** alreadyPosted：今日の分は公開・更新済み（正常）。それ以外の skipped は「書くものが無かった」（題材切れなど。ワークフローは失敗にして知らせる） */
  | { status: "skipped"; reason: string; log: string[]; alreadyPosted?: boolean }
  /**
   * 基準を満たさなかった（公開しない）。problems は最後の指摘。
   * timedOut は、関数の時間の上限が近くて途中で止めたもの（resume に続きの状態。基準の不合格ではない）
   */
  | {
      status: "rejected";
      mode: GenerateMode;
      slug: string;
      reason: string;
      attempts: number;
      cost: number;
      log: string[];
      lastDraft?: ArticleDraft;
      problems?: string[];
      calls?: CallRecord[];
      timedOut?: boolean;
      resume?: ResumeState;
      modelFallback?: ModelFallback;
    };

/* ------------------------------------------------------------------ */
/* 題材選び                                                            */
/* ------------------------------------------------------------------ */
const PRIORITY_ORDER = { P0: 0, P1: 1, P2: 2 } as const;

type TopicPost = Pick<Post, "slug" | "intent" | "category" | "keywords">;

/**
 * いま書ける題材を、書く順に並べたもの（先頭が次に書く題材）。
 *   1. 人が決めた題材（topics.ts）… これまでどおり、優先度 → 記事の少ないカテゴリ → 配列の順
 *   2. 自動で足した題材（auto。Vercel Blob の blog/state/topics-auto.json）… 1 を使い切ったあとに、足した日の古い順
 * どちらも、すでに記事がある題材、主キーワードが公開済みの記事・固定ページと同じ題材、検索意図が近い題材は選ばない
 * （同じ検索意図の記事を2本作らない。内容を足したいときは、既存の記事を見直す）。
 * 自動の題材は、さらに、公開済みの記事の副キーワードと同じ主キーワードのものも選ばない（足したあとに記事が増えて、重なった場合）。
 * curated は試験用（既定は topics.ts の題材）
 */
export function availableTopics(existing: TopicPost[], opts: { avoid?: ReadonlySet<string>; auto?: readonly Topic[]; curated?: readonly Topic[]; today?: string; includeOffSeason?: boolean } = {}): Topic[] {
  const curatedList = opts.curated ?? topics;
  const count = new Map<string, number>();
  for (const p of existing) count.set(p.category, (count.get(p.category) ?? 0) + 1);
  const taken = new Set(existing.map((e) => normalizeKeyword(e.keywords[0] ?? "")));
  const fixed = fixedKeywordOwners();
  const open = (t: Topic) =>
    !existing.some((e) => e.slug === t.slug) &&
    // その日に基準を満たさなかった題材（同じ日に同じ題材を書き直さない。次の日はまた選ばれる）
    !opts.avoid?.has(t.slug) &&
    // 給湯器の題材と、太陽光・蓄電池の一般的な題材と、エアコンの題材は、同じ会社の専門サイトの自動投稿が書く
    // （2つのサイトで同じ検索語を取り合わないため。data/specialty.ts）
    !isHandedOverTopic(t.cluster, t.keyword) &&
    !taken.has(normalizeKeyword(t.keyword)) &&
    !fixed.has(normalizeKeyword(t.keyword)) &&
    !existing.some((e) => diceBigram(e.intent, t.intent) >= 0.78) &&
    // 季節の合わない題材は、その日は選ばない（使わないことにはしない。季節が来たら、古い順の位置のまま選ばれる）。today を渡さない呼び出しは判定しない
    (opts.includeOffSeason || !opts.today || topicInSeason(t, opts.today));
  const curated = curatedList.map((t, index) => ({ t, index })).filter(({ t }) => open(t));
  curated.sort(
    (a, b) => PRIORITY_ORDER[a.t.priority] - PRIORITY_ORDER[b.t.priority] || (count.get(a.t.cluster) ?? 0) - (count.get(b.t.cluster) ?? 0) || a.index - b.index,
  );
  const anyKeyword = new Set(existing.flatMap((e) => e.keywords.map(normalizeKeyword)));
  const curatedSlugs = new Set(curatedList.map((t) => t.slug));
  const createdAt = (t: Topic) => (t as Topic & { createdAt?: string }).createdAt ?? "";
  const auto = (opts.auto ?? [])
    .map((t, index) => ({ t, index }))
    .filter(({ t }) => !curatedSlugs.has(t.slug) && open(t) && !anyKeyword.has(normalizeKeyword(t.keyword)));
  auto.sort((a, b) => createdAt(a.t).localeCompare(createdAt(b.t)) || a.index - b.index);
  return [...curated.map((x) => x.t), ...auto.map((x) => x.t)];
}

/** 題材の季節（題名の方向＋主キーワード。長い説明は読まない）。この会社は季節の営業ではないので、季節の言葉は足さない（地名などの除外だけ） */
export function topicSeason(t: Pick<Topic, "keyword" | "titleHint">): SeasonInfo {
  return seasonOf(`${t.titleHint} ${t.keyword}`, { extraNeutral: SITE_NEUTRAL_WORDS });
}
export const topicInSeason = (t: Pick<Topic, "keyword" | "titleHint">, today: string) => inSeason(topicSeason(t).months, today, 14);

/** 今日は季節が合わず見送る題材（ほかの条件は満たしている題材）。記録の seasonDeferred 用 */
export function seasonDeferredTopics(existing: TopicPost[], opts: { avoid?: ReadonlySet<string>; auto?: readonly Topic[]; curated?: readonly Topic[]; today: string }): { slug: string; title: string; words: string[]; months: number[] }[] {
  const all = availableTopics(existing, { ...opts, includeOffSeason: true });
  return all.filter((t) => !topicInSeason(t, opts.today)).map((t) => ({ slug: t.slug, title: t.titleHint, ...topicSeason(t) }));
}

/** slug の題材（人が決めた題材 → 自動で足した題材の順に探す） */
export function findTopic(slug: string, auto: readonly Topic[] = [], curated: readonly Topic[] = topics): Topic | undefined {
  return curated.find((t) => t.slug === slug) ?? auto.find((t) => t.slug === slug);
}

/** 次に書く題材（availableTopics の先頭）。override は題材の slug の指定 */
export function pickTopic(existing: TopicPost[], override?: string, avoid?: ReadonlySet<string>, auto: readonly Topic[] = [], curated?: readonly Topic[], today?: string): Topic | null {
  if (override) return findTopic(override, auto, curated) ?? null;
  return availableTopics(existing, { avoid, auto, curated, today })[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* 見直し（リライト）                                                  */
/* ------------------------------------------------------------------ */
/** 日付から 0〜1 の値を決める（同じ日は同じ値。日ごとに均等に散らばる）。見直しの日かどうかの判定に使う */
export function dayFraction(iso: string): number {
  const days = Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
  return (days * 0.6180339887) % 1;
}

/** 今日は、新しい記事を書く日か、見直しの日か */
export function decideMode(today: string, hasRefreshTarget: boolean, hasTopic: boolean): GenerateMode {
  const forced = process.env.BLOG_MODE;
  if (forced === "new" || forced === "refresh") return forced;
  if (!hasRefreshTarget) return "new";
  if (!hasTopic) return "refresh";
  // 変数が空のとき（GitHub Actions で未設定のとき）は既定の 0.3。0 を指定すると、見直しをしない
  const raw = Number(process.env.BLOG_REFRESH_RATIO || "0.3");
  const ratio = Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 0.3;
  return dayFraction(today) < ratio ? "refresh" : "new";
}

export type RefreshReason = {
  /** 何を直すか（モデルへの指示にも、記録にも使う） */
  instruction: string;
  /** 直した原稿で、この理由が解消されたか */
  resolved: (draft: ArticleDraft) => boolean;
};

/**
 * 公開済みの記事を見直す理由。1つも無ければ、その記事は見直さない（日付だけを新しくしない）。
 *   1. 記事が出典にしている事実シートの節が、記事の更新日より後に確認し直された
 *   2. カテゴリの親ページへのリンクが、本文に無い（親ページが分かれた・替わったとき）
 *   3. 主なサービスページへのリンクが、本文に無い
 *   4. そのサービスの施工事例があるのに、本文から1件もリンクしていない
 */
export function refreshReasons(post: Post, sheet: FactSheet): RefreshReason[] {
  const out: RefreshReason[] = [];
  const hasLink = (body: string, href: string) => body.includes(`](${href})`) || body.includes(`](${href}#`);

  for (const sec of sheet.sections) {
    if (!sec.checkedAt || sec.checkedAt <= post.updatedAt) continue;
    if (!post.sources.some((src) => sec.sources.includes(src.url))) continue;
    const date = formatDateJa(sec.checkedAt);
    out.push({
      instruction: `事実シートの「${sec.title}」の節が、${date}に確認し直されています。この節にもとづく数値・日付・条件を、いまの事実シートの記述に合わせてください。本文に書く確認日も「${date}」にしてください。`,
      resolved: (d) => d.body.includes(date.replace(/^\d+年/, "")),
    });
  }

  const cluster = getCluster(post.category);
  if (cluster && !hasLink(post.body, cluster.pillar.href)) {
    out.push({
      instruction: `このカテゴリの親ページ ${cluster.pillar.href}（${cluster.pillar.label}）へのリンクが本文にありません。文の流れに合う所に、リンク先の内容が分かる言葉で入れてください。`,
      resolved: (d) => hasLink(d.body, cluster.pillar.href),
    });
  }

  const main = services.find((x) => x.slug === post.relatedServices[0]);
  if (main && !hasLink(post.body, servicePath(main))) {
    out.push({
      instruction: `主なサービスページ ${servicePath(main)}（${main.name}）へのリンクが本文にありません。文の流れに合う所に入れてください。`,
      resolved: (d) => hasLink(d.body, servicePath(main)),
    });
  }

  const related = main ? works.filter((w) => w.services[0] === main.slug) : [];
  if (related.length && !related.some((w) => hasLink(post.body, `/works/${w.slug}`))) {
    out.push({
      instruction: `このサービスの施工事例があります（${related.map((w) => `/works/${w.slug} … ${w.title}`).join("、")}）。記事の内容に関係するものを1件、文の流れに合う所でリンクしてください。事例について書いてよいのは、事実シートの「施工事例」の節にあることだけです。関係する事例が無ければ、リンクしなくてかまいません。`,
      // 関係する事例が無い記事もあるので、これだけは「解消されなくてもよい理由」として扱う（下の REQUIRED で外す）
      resolved: (d) => related.some((w) => hasLink(d.body, `/works/${w.slug}`)),
    });
  }
  return out;
}

/** 「施工事例へのリンク」の理由は、関係する事例が無いこともあるので、解消を必須にしない */
const isOptionalReason = (r: RefreshReason) => r.instruction.startsWith("このサービスの施工事例があります");

/** 見直す記事を選ぶ。理由の多い記事を先に、同じなら更新日の古い記事を先に。直近7日以内に更新した記事は選ばない */
export function pickRefreshTarget(posts: Post[], sheet: FactSheet, today: string, override?: string, avoid?: ReadonlySet<string>): { post: Post; reasons: RefreshReason[] } | null {
  if (override) {
    const post = posts.find((p) => p.slug === override);
    return post ? { post, reasons: refreshReasons(post, sheet) } : null;
  }
  const cooldown = new Date(Date.parse(`${today}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10);
  const candidates = posts
    .filter((p) => p.updatedAt <= cooldown && !avoid?.has(p.slug))
    .map((post) => ({ post, reasons: refreshReasons(post, sheet) }))
    .filter((c) => c.reasons.some((r) => !isOptionalReason(r)));
  candidates.sort((a, b) => b.reasons.length - a.reasons.length || a.post.updatedAt.localeCompare(b.post.updatedAt) || a.post.slug.localeCompare(b.post.slug));
  return candidates[0] ?? null;
}

/** 本文が実際に変わったか（空白と記号の違いだけ・日付だけの違いは「変わっていない」とみなす） */
export function bodyChanged(before: string, after: string): boolean {
  const norm = (t: string) => t.replace(/[\s　]+/g, "");
  if (norm(before) === norm(after)) return false;
  // 8文字の並びで比べて、新しい本文のうち元の本文に無い部分が、ごくわずか（1%未満）なら変わっていないとみなす
  return shingleOverlap(after, before) < 0.99;
}

/** 日本時間の今日（YYYY-MM-DD） */
export function todayJst(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ */
/* プロンプト                                                          */
/* ------------------------------------------------------------------ */
function linkCatalog(): string {
  const fixed = [
    ["/service", "サービス一覧"],
    ["/works", "施工事例の一覧"],
    ["/area", "対応エリア"],
    ["/flow", "工事の流れ"],
    ["/faq", "よくある質問"],
    ["/contact", "お問い合わせ・無料見積もり"],
    ["/business", "法人・工務店の方へ"],
    ["/company", "会社案内"],
    ["/subsidy/2027", "2027年度のリフォーム・窓の補助金（国の予算案）"],
  ];
  return [
    "### 固定ページ",
    ...fixed.map(([p, l]) => `- ${p} … ${l}`),
    "### サービスページ",
    ...services.map((s) => `- ${servicePath(s)} … ${s.name}`),
    "### 地域ページ",
    ...publishedAreas.map((a) => `- /area/${a.slug} … ${a.name}の住宅設備・リフォーム`),
    "### 施工事例",
    ...serviceSlugsWithWorkList().map((slug) => `- /works/service/${slug} … ${services.find((x) => x.slug === slug)?.shortName ?? slug}の施工事例の一覧`),
    ...works.map((w) => `- /works/${w.slug} … ${w.title}`),
  ].join("\n");
}

function writerSystem(sheet: FactSheet): Anthropic.TextBlockParam[] {
  const rules = `あなたは、${siteConfig.name}（神奈川県横浜市戸塚区を中心に住宅設備の工事・リフォームを行う会社）の公式サイトで、コラムを書く編集者です。

## 読む人と、この記事の役目
読むのは、自宅の設備や外まわりのことで困っている、または交換を考え始めた一般の方です。検索で1つの疑問を持ってこのページに来ます。記事の役目は、その1つの疑問に、工事を頼む前に知っておくべきことを具体的に答えることです。答えたあとで、関係するサービスページ・施工事例へ自然につなぎます。売り込みの文章ではありません。

## 書き方
- 1つの記事は、渡された「検索意図」1つだけに答える。関係の薄い話題を足して長くしない。
- **最初の段落の1〜2文で、検索意図への答えを言い切る**（「〜かどうかは、〜で決まります」「〜は、故障ではありません」のように）。そのあとで、理由とくわしい説明に入る。前置きや予告（「解説します」など）は書かない。
- 記事の流れの目安：答え → くわしい説明 → 具体的な例 → 現場で確かめること → （当てはまる記事だけ）戸塚区・横浜市での事情 → 関係する施工事例 → 関連するサービス。題材に合わない部分は入れない。どの記事も同じ見出しの並びにしない。
- 見出し（##）は4〜7個。見出しだけ読んでも流れが分かる、内容を表す言葉にする。「まとめ」「はじめに」という見出しは作らない。
- 質問の形の見出しを使ったら、その直後の1〜2文で答えを書く。2つ以上のものを比べるときは表、順番のある手順は番号つきの箇条書き、条件や確認点は箇条書きにする。それ以外は文章で書く。表の見出しの行は、左上のセルも含めて、すべての列に名前を入れる。
- 当社の施工事例が題材に渡されているときは、事実シートの「施工事例」の節にある範囲で、当社が実際に行った工事として触れる（一般論だけの記事にしない）。渡されていない事例や、書かれていない細部を作らない。
- 「なぜそうなるのか」「現場では何を確かめるのか」「読む人は何をすればよいのか」を書く。「重要です」「おすすめです」で終わらせず、理由を書く。
- です・ます調。一文は60字以内を目安にする。箇条書きと表は、比べるときと手順のときだけ使う。
- 本文は ${BODY_MIN + 500}〜${BODY_MAX - 1200} 字を目安にする（${BODY_MIN} 字未満は不合格）。同じ内容の言い換えで増やさない。
- 最後は、読む人が次にできること（確かめること・伝えること）と、サービスページへの案内で締める。
- 題名には、渡された「主キーワード」の言葉を自然な形で入れる。ただし「固定ページが担当している検索語」だけで題名を作らない（そのページと検索語を取り合うため）。
- 質問と答え（faq）は、本文で答えきれなかった関連する疑問があるときだけ書く（0〜3個）。無理に作らない。本文の言い換えにしない。

## 事実の扱い（もっとも大切な決まり）
このサイトは、確認できた事実だけを載せる方針です。記事に間違った数字や制度が1つでもあると、会社の信用を傷つけます。
- 金額・割合・年数・重さ・寸法・日付などの数値は、下の「事実シート」のうち、題材で渡された「数値を使ってよい節」に書かれているものだけを、単位も同じ形で使う。そこに無い数値は、どれだけ一般的に知られていても書かない（機械の検査で不合格になる）。
- 事実シートのほかの節にある数値は、この記事では使わない。別の話題の数値を持ち込むと、文脈が変わって誤りになるため（例：補助金の額を、工事の費用として書いてしまう）。ほかの節は、書いてはいけないことを知るために読む。
- 工事の費用の金額・相場は書かない。「何によって費用が変わるか」を書く。
- 制度（補助金など）に触れるときは、事実シートの確認日を添えて「◯年◯月◯日に公式サイトで確認した内容」であることを本文に書き、sources にその出典 URL を入れる。
- メーカーや自治体の説明を使うときは、「リンナイの説明では」「横浜市の決まりでは」のように、だれの説明かを文の中に書く。
- 会社について書いてよいのは、事実シートの「会社」「施工事例」の節にあることだけ。施工の件数、創業年、保証の年数、資格、料金、対応の速さ、「地域No.1」のような順位は書かない。お客様の声や、架空の事例も書かない。
- 事実シートの「設備の一般的な知識」の節にある内容は、出典を示さずに書いてよい。そこに無い技術的な説明は、数値を伴わない、広く知られた仕組みの説明にとどめる。

## リンクの決まり
- 本文に、サイト内のリンクを3〜6本入れる。リンク先は下の「リンクできるページ」にある URL だけ。
- 渡された「親ページ」へのリンクは必ず入れる。関連サービスのページへのリンクも1本以上入れる。
- 関係する施工事例があれば、文の流れの中でリンクする。
- リンクの文言は、リンク先の内容が分かる言葉にする（「こちら」は使わない）。見出しの中にはリンクを入れない。
- 外部サイトへのリンクは本文に入れない（出典は sources に入れる）。

## 使わない言葉
徹底解説／解説します／ご紹介していきます／見ていきましょう／いかがでしたか／参考になれば幸いです／ぜひ／と言えるでしょう／この記事では／結論から言うと／圧倒的／業界最安／満足度／実績多数。絵文字と「！！」も使わない。`;

  return [
    { type: "text", text: rules },
    { type: "text", text: `## リンクできるページ\n${linkCatalog()}` },
    // ここまでが毎回同じ内容。事実シートの終わりにキャッシュの区切りを置く（書き直しの呼び出しで再利用される）
    { type: "text", text: `## 事実シート\n\n${sheet.raw}`, cache_control: { type: "ephemeral" } },
  ];
}

function topicBrief(topic: Topic, existing: Post[], today: string): string {
  const cluster = getCluster(topic.cluster)!;
  const svc = topic.services.map((s) => services.find((x) => x.slug === s)!).filter(Boolean);
  const wk = (topic.works ?? []).map((s) => works.find((x) => x.slug === s)!).filter(Boolean);
  const ar = (topic.areas ?? []).map((s) => publishedAreas.find((x) => x.slug === s)!).filter(Boolean);
  return [
    `## 今回の題材`,
    `- カテゴリ：${cluster.name}`,
    `- 主キーワード（題名と keywords の先頭に入れる）：${topic.keyword}`,
    `- 答える検索意図：${topic.intent}`,
    `- 題名の方向（そのままでなくてよい）：${topic.titleHint}`,
    `- 書く内容：\n${topic.angle.map((a) => `  - ${a}`).join("\n")}`,
    `- 親ページ（必ずリンクする）：${cluster.pillar.href} … ${cluster.pillar.label}`,
    pillarKeywords(cluster.pillar.href),
    `- 関連サービス（1本以上リンクする）：${svc.map((s) => `${servicePath(s)}（${s.name}）`).join("、")}`,
    wk.length ? `- 関係する施工事例（文の流れに合えばリンクする）：${wk.map((w) => `/works/${w.slug}（${w.title}）`).join("、")}` : "",
    ar.length ? `- 関係する地域ページ（文の流れに合えばリンクする）：${ar.map((a) => `/area/${a.slug}（${a.name}）`).join("、")}` : "",
    `- 数値を使ってよい事実シートの節：${[...BASE_SECTIONS, ...topic.facts].join("、")}${topic.facts.length ? "" : "（この題材は、数値を伴わない仕組みの説明を中心に書く）"}`,
    `- sources に入れてよい出典：上の節の「出典」にある URL だけ`,
    `- 今日の日付：${today}（制度の申請の期限がこの日より前なら、受付は終わったこととして書く。いま申請できるようには書かない）`,
    ``,
    `## すでにある記事（内容が重ならないようにする。関係が深ければ本文からリンクし、relatedArticles に slug を入れる）`,
    existing.length ? existing.map((e) => `- /blog/${e.slug} … ${e.title}（主キーワード：${e.keywords[0]}／検索意図：${e.intent}）`).join("\n") : "（まだありません）",
  ]
    .filter(Boolean)
    .join("\n");
}

/** 親ページが担当している検索語（記事がこれらの語だけを狙わないように、書き手に知らせる） */
function pillarKeywords(href: string): string {
  const page = seoPageFor(href);
  return page ? `- 固定ページが担当している検索語（この記事の主題にしない）：${[page.primaryKeyword, ...page.secondaryKeywords].join("、")}` : "";
}

const REVIEW_SYSTEM_RULES = `あなたは、住宅設備会社の公式サイトに載せる記事の、事実確認の担当者です。書き手とは別の立場で、原稿を1文ずつ読み、下の「事実シート」と照らし合わせます。

## 確かめること
1. 数値・制度・固有名詞を含む文が、事実シートの記述と一致しているか。数字、単位、条件（「〜の場合」「〜まで」）、だれの説明か、が食い違っていないか。事実シートにある数字でも、別の話題の数字として使われていれば誤り（例：補助金の額を工事の費用として書く、ある機器の年数を別の機器の年数として書く）。
2. 事実シートに無い主張が、事実として書かれていないか。ただし、事実シートの「設備の一般的な知識」の節にある内容と、数値を伴わない広く知られた仕組みの説明は、問題にしない。
3. 会社について、事実シートの「会社」「施工事例」の節に無いこと（件数・年数・保証・資格・料金・速さ・順位・お客様の声・架空の事例）が書かれていないか。
4. 事実シートが「書かない」としていることを書いていないか。
5. 誤字、不自然な日本語、意味の通らない文、文の途中で終わっている箇所が無いか。
6. リンクの文言と、リンク先のページの内容が合っているか。
7. 制度に触れているのに、確認日が本文に書かれていない、ということが無いか。

## 判定
- 上の1〜7に当たる箇所を、issues に1件ずつ挙げる。quote には、原稿の文をそのまま抜き出す。
- 言い回しの好みや、「もっと詳しく書ける」という指摘はしない。事実と日本語の誤りだけを挙げる。
- 1件も無ければ verdict は pass、1件でもあれば fail。`;

/* ------------------------------------------------------------------ */
/* API の呼び出し                                                      */
/* ------------------------------------------------------------------ */
type Price = { input: number; output: number; cacheRead: number };
/**
 * 1M トークンあたりの料金（USD）。費用の目安の表示に使う。cacheRead はキャッシュの読み出し、キャッシュの書き込みは input の 1.25 倍（5分）。
 * Haiku 5.5 は、1回の依頼（キャッシュの分も含む）が 100K トークンを超えると long の料金になる
 */
const PRICES: Record<string, Price & { long?: Price }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  // 読み直しの安全網（2026-12-09 から）。キャッシュの読み出しは Sonnet 5.5 の倍
  "claude-sonnet-5": { input: 2, output: 10, cacheRead: 0.2 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, long: { input: 0.5, output: 2.5, cacheRead: 0.05 } },
  "claude-haiku-4-5": { input: 1, output: 5, cacheRead: 0.1 },
};

type Effort = "medium" | "high" | "xhigh";

/**
 * モデルごとの依頼の形（2026-12-09 から）。
 *   - Haiku 5.5（最初の原稿・題材）… 考える（adaptive）。fallbacks は送らない（Haiku 5.5 には無く、送ると 400）。
 *     キャッシュの印も付けない（同じ実行の中で、5分以内に同じ Haiku が同じ前半を読み直すことがほとんど無いため。書き込みの 1.25 倍が無駄になる）
 *   - Sonnet 5.5（書き直し・読み直し・最初の原稿の安全網・題材の安全網）… 考える（adaptive）。応答を断られたときの代替モデルへの切り替え
 *     （fallbacks。Sonnet 5.5 では Claude Sonnet 5 へ）は、2026-12-08 までの書く依頼と同じく使う。キャッシュの印あり（書き直し・2回目以降の読み直しが読む）
 *   - Sonnet 5（読み直しの安全網）… Sonnet 5.5 と同じ形から fallbacks だけを外す（"default" の形は Sonnet 5.5 のもの）
 *   - Opus（環境変数で指定したときだけ。定時の仕事の既定には無い）… 2026-12-08 までの形（thinking は送らない）
 * どれも temperature・top_p・top_k・budget_tokens・応答の書き出し（prefill）は送らない。effort は output_config に入れる
 */
function requestShape(model: string): { thinking?: { type: "adaptive" }; fallbacks: boolean; cache: boolean } {
  if (/^claude-haiku-5/.test(model)) return { thinking: { type: "adaptive" }, fallbacks: false, cache: false };
  if (model === "claude-sonnet-5") return { thinking: { type: "adaptive" }, fallbacks: false, cache: true };
  if (/^claude-sonnet-5/.test(model)) return { thinking: { type: "adaptive" }, fallbacks: true, cache: true };
  return { fallbacks: true, cache: true };
}

/** キャッシュの印を外した system（Haiku 5.5 の依頼） */
function withoutCache(system: Anthropic.TextBlockParam[]): Anthropic.TextBlockParam[] {
  return system.map((b) => {
    if (!b.cache_control) return b;
    const { cache_control: _cc, ...rest } = b;
    void _cc;
    return rest;
  });
}

/**
 * API の利用上限に達した（組織の月の上限「You have reached your specified API usage limits」・残高不足「credit balance」・
 * 使用量の段階の上限 429 enforced_spend_limit_reached・402 billing_error）。2026-12-09 の朝は、これが 400 invalid_request_error で返り、
 * 安全網が前のモデル（Opus）でやり直していた。このときは、ほかのモデルでやり直さず、別の題材も試さず、その回を止める
 */
export function usageLimitError(e: unknown): boolean {
  if (!(e instanceof Anthropic.APIError)) return false;
  if (e.status === 402) return true;
  const body = e.error as { error?: { type?: string; message?: string; details?: { error_code?: string } } } | undefined;
  if (body?.error?.details?.error_code === "enforced_spend_limit_reached") return true;
  return /usage limits|credit balance/i.test(`${e.message} ${body?.error?.message ?? ""}`);
}

/** 依頼そのものを受け付けなかった（400 invalid_request_error・404 not_found_error）。混み合い（429）・障害（5xx）・時間切れ・利用上限は含めない */
function rejectedRequest(e: unknown): e is InstanceType<typeof Anthropic.APIError> {
  if (usageLimitError(e)) return false;
  if (e instanceof Anthropic.BadRequestError) return !e.type || e.type === "invalid_request_error";
  if (e instanceof Anthropic.NotFoundError) return !e.type || e.type === "not_found_error";
  return false;
}

export class Session {
  readonly client: Anthropic;
  useFallbacks = process.env.ANTHROPIC_FALLBACKS !== "off";
  cost = 0;
  log: string[] = [];
  calls: CallRecord[] = [];
  /** 依頼が受け付けられず、安全網のモデルでやり直した最初の記録（実行の記録の modelFallback） */
  modelFallback?: ModelFallback;
  /** 役割:受け付けなかったモデル → この Session の残りの呼び出しで代わりに使う安全網のモデル（同じ誤りを繰り返さない。役割ごとに分ける） */
  private readonly replaced = new Map<string, string>();
  /**
   * 呼び出しにかかる時間の見込み（ミリ秒）。この実行で実際にかかった時間で置き換える。
   * deadline（Vercel の関数の時間の上限の手前）までに、書く＋読み直す が終わる見込みが無ければ、始めない（lib/blog-generator/daily.ts）
   */
  private estimate = { write: 180_000, review: 90_000 };

  /**
   * deadline … この時刻で API の呼び出しを打ち切る（関数ごと止められる前に、記録と鍵の片付けをするため）
   * softDeadline … この時刻を過ぎたら、新しく書き始めない（1回の実行を 560 秒ほどに収める。読み直しは deadline まで）
   */
  constructor(
    private readonly deadline?: number,
    private readonly softDeadline?: number,
    /** 試験用：API の代わり（偽の fetch を持つ Anthropic）。既定は本物 */
    client?: Anthropic,
  ) {
    this.client = client ?? new Anthropic();
  }

  note(line: string) {
    this.log.push(line);
    console.log(line);
  }

  /** 書く（＋そのあとの読み直し）／読み直す呼び出しを、締め切りまでに終えられる見込みがあるか */
  fits(kind: "write" | "review"): boolean {
    if (kind === "write" && this.softDeadline && Date.now() >= this.softDeadline) return false;
    if (!this.deadline) return true;
    const left = this.deadline - Date.now();
    return kind === "write" ? left >= this.estimate.write + this.estimate.review : left >= this.estimate.review;
  }

  /** 呼び出し1回の費用（USD）を足し、その額を返す。料金は応答したモデル（server-side fallback なら Sonnet 5）、表に無ければ頼んだモデル */
  private addCost(model: string, usage: { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null }, served?: string): number {
    const base = (served ? PRICES[served] : undefined) ?? PRICES[model] ?? PRICES["claude-opus-5-5"];
    const write = usage.cache_creation_input_tokens ?? 0;
    const read = usage.cache_read_input_tokens ?? 0;
    const p = base.long && usage.input_tokens + write + read > 100_000 ? base.long : base;
    const cost = (usage.input_tokens * p.input + write * p.input * 1.25 + read * p.cacheRead + usage.output_tokens * p.output) / 1_000_000;
    this.cost += cost;
    return cost;
  }

  /**
   * 決まった形（schema）の JSON を返させる。長い出力に備えて、ストリーミングで受ける。
   * モデルが安全上の理由で応答を断った場合に備えて、Sonnet 5.5 では代替モデルへの切り替え（fallbacks）を有効にしている（Haiku 5.5 には無いので送らない）。
   * previous（安全網のモデル。Opus ではない）を渡した呼び出しは、model が依頼そのものを受け付けなかったとき（400 invalid_request_error・
   * 404 not_found_error）だけ、その段階を1回、previous の依頼の形でやり直し、modelFallback に記録する。
   * 混み合い・障害・時間切れ・応答を断られた・検査の不合格ではやり直さない。API の利用上限（UsageLimitStop）は、やり直さずにそのまま投げる。
   */
  async json<T>(args: JsonArgs<T>): Promise<T> {
    const key = `${args.role}:${args.model}`;
    const model = this.replaced.get(key) ?? args.model;
    const previous = args.previous && args.previous !== model ? args.previous : undefined;
    try {
      // 新しい形の依頼が受け付けられないときは、fallbacks を外して同じモデルでやり直すのではなく、安全網のモデルでやり直す（下）
      return await this.request(model, args, !previous);
    } catch (e) {
      if (!previous || !rejectedRequest(e)) throw e;
      const fb: ModelFallback = { step: args.label, from: model, to: previous, status: e.status ?? 0, message: e.message.slice(0, 300) };
      this.modelFallback ??= fb;
      this.replaced.set(key, previous);
      this.note(`  （${args.label}：${model} が依頼を受け付けなかったため（${fb.status}）、安全網のモデル ${previous} で、この段階を1回やり直します：${fb.message}）`);
      console.error(JSON.stringify({ evt: "blog.modelFallback", ...fb }));
      return await this.request(previous, args, true);
    }
  }

  /** 1回の依頼。dropFallbacks のときは、fallbacks の指定が受け付けられなければ、指定を外して1回やり直す（これまでの動き。利用上限のときはやり直さない） */
  private async request<T>(model: string, args: JsonArgs<T>, dropFallbacks: boolean): Promise<T> {
    const shape = requestShape(model);
    // 決まった形の指定。返ってきた文の読み取り（JSON と形の検査）は、下で text のブロックをつないでから、この parse で行う
    const fmt = zodOutputFormat(args.schema);
    const base = {
      model,
      max_tokens: MAX_TOKENS,
      ...(shape.thinking ? { thinking: shape.thinking } : {}),
      system: shape.cache ? args.system : withoutCache(args.system),
      messages: [{ role: "user" as const, content: args.user }],
      output_config: { effort: args.effort, format: { type: fmt.type, schema: fmt.schema } },
    };
    // 締め切りがあれば（Vercel の Cron）、そこで呼び出しを打ち切る（関数ごと止められて、記録も鍵の片付けも残らない、を防ぐ）
    const options = this.deadline ? { signal: AbortSignal.timeout(Math.max(1_000, this.deadline - Date.now())) } : undefined;
    const started = Date.now();

    let message: Reply;
    try {
      if (shape.fallbacks && this.useFallbacks) {
        try {
          message = await this.client.beta.messages.stream({ ...base, betas: [FALLBACK_BETA], fallbacks: "default" }, options).finalMessage();
        } catch (e) {
          // 利用上限（usage limits・credit balance）は、指定を外しても通らないので、やり直さない
          if (!dropFallbacks || !(e instanceof Anthropic.BadRequestError) || usageLimitError(e)) throw e;
          this.note(`  （代替モデルへの切り替えの指定が受け付けられなかったため、指定を外してやり直します：${e.message.slice(0, 120)}）`);
          this.useFallbacks = false;
          message = await this.client.messages.stream(base, options).finalMessage();
        }
      } else {
        message = await this.client.messages.stream(base, options).finalMessage();
      }
    } catch (e) {
      // API の利用上限：ほかのモデルでやり直さず、別の題材も試さず、その回を止める（どの題材も「不合格」にしない）
      if (usageLimitError(e)) {
        const err = e as InstanceType<typeof Anthropic.APIError>;
        throw new UsageLimitStop(`${args.label}：API の利用上限に達したため、この回を止めます（${err.status ?? "?"}：${err.message.slice(0, 200)}）`, err.status ?? 0);
      }
      // 締め切りで打ち切った（または時間切れ）→ 書き直しでは解決しない止まり方として、呼び出し元が続きの状態を残す
      if (this.deadline && (e instanceof Anthropic.APIUserAbortError || e instanceof Anthropic.APIConnectionTimeoutError || Date.now() >= this.deadline)) {
        throw new TimeoutStop(`${args.label}：関数の時間の上限が近いため、呼び出しを打ち切りました（${Math.round((Date.now() - started) / 1000)}秒）`);
      }
      throw e;
    }

    const ms = Date.now() - started;
    this.estimate[args.kind] = Math.max(ms * 1.1, args.kind === "write" ? 60_000 : 30_000);
    const u = message.usage;
    const category = message.stop_details?.category ?? undefined;
    const cost = this.addCost(model, u, message.model || undefined);
    this.calls.push({
      label: args.label,
      role: args.role,
      model: message.model || model,
      ms,
      input: u.input_tokens,
      output: u.output_tokens,
      cacheRead: u.cache_read_input_tokens ?? 0,
      cacheWrite: u.cache_creation_input_tokens ?? 0,
      cost: Math.round(cost * 1e6) / 1e6,
      stop: message.stop_reason ?? undefined,
      ...(category ? { category } : {}),
    });
    if (message.model && message.model !== model) this.note(`  （${args.label}：${model} が応答を断ったため、${message.model} が応答しました）`);
    // 終わり方を、回答を読む前に確かめる。最後まで書き終えた回答（end_turn）だけを使う（途中で切れた文は、検査にも保存にも回さない）
    if (message.stop_reason === "refusal") throw new StopError(`${args.label}：モデルが応答を断りました（refusal${category ? `：${category}` : ""}）`, "refusal", category);
    if (message.stop_reason === "max_tokens") throw new StopError(`${args.label}：出力が上限（max_tokens）で途中で切れました`, "max_tokens");
    if (message.stop_reason !== "end_turn") throw new StopError(`${args.label}：回答が最後まで書かれていません（stop_reason=${message.stop_reason}）`, "incomplete");
    // 回答は、ブロックの種類（type）で読む。先頭に考えた内容（thinking）のブロックが来るので、text のブロックだけをつないで読む
    const text = message.content.map((b) => (b.type === "text" && typeof b.text === "string" ? b.text : "")).join("");
    try {
      return fmt.parse(text);
    } catch (e) {
      throw new StopError(`${args.label}：決まった形の JSON を受け取れませんでした（${e instanceof Error ? e.message.slice(0, 160) : String(e)}）`, "format");
    }
  }
}

type JsonArgs<T> = {
  model: string;
  /**
   * 依頼が受け付けられなかったときに、この段階を1回やり直す安全網のモデル（Opus ではない）。
   * 最初の原稿 → WRITER_MODEL、読み直し → REVIEW_FALLBACK_MODEL、題材 → TOPICS_FALLBACK_MODEL。書き直し（2026-12-08 までと同じ形）には付けない
   */
  previous?: string;
  /** 役割（安全網の切り替えは役割ごと。費用の内訳 roles の単位） */
  role: Role;
  system: Anthropic.TextBlockParam[];
  user: string;
  schema: z.ZodType<T>;
  effort: Effort;
  label: string;
  kind: "write" | "review";
};

/** 受け取った応答のうち、ここで使う部分（通常の API とベータの API の応答の、共通の形） */
type Reply = {
  model: string;
  stop_reason: string | null;
  stop_details?: { category?: string | null } | null;
  usage: Anthropic.Usage | Anthropic.Beta.BetaUsage;
  content: ReadonlyArray<{ type: string; text?: unknown }>;
};

/** 書き直しでは解決しない止まり方（応答を断られた・途中で切れた・最後まで書かれていない・決まった形でない） */
export class StopError extends Error {
  constructor(
    message: string,
    readonly kind: "refusal" | "max_tokens" | "incomplete" | "format" = "format",
    /** 応答を断られたときの理由の分類（stop_details.category） */
    readonly category?: string,
  ) {
    super(message);
  }
}

/** 関数の時間の上限（締め切り）で、呼び出しを打ち切った */
export class TimeoutStop extends Error {}

/**
 * API の利用上限に達した（usageLimitError）。その回をすぐに止める：ほかのモデルでやり直さない・別の題材を試さない・
 * どの題材も「不合格」（failed-<題材>）にしない・続きの状態（resume）も消さない。記録の理由は「api-usage-limit」。
 * generatePost は、ここまでの費用・呼び出し・記録を付けて投げ直す（lib/blog-generator/daily.ts が受け取る）
 */
export class UsageLimitStop extends Error {
  readonly code = "api-usage-limit";
  cost = 0;
  calls: CallRecord[] = [];
  log: string[] = [];
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "UsageLimitStop";
  }
}

/* ------------------------------------------------------------------ */
/* 原稿 → 記事                                                          */
/* ------------------------------------------------------------------ */
/** 原稿が挙げた出典の URL を、事実シートの節の名前と確認日つきの形にする */
function toSources(urls: string[], sheet: FactSheet, today: string): ArticleDraft["sources"] {
  return [...new Set(urls)].map((url) => {
    const section = sheet.sections.find((s) => s.sources.includes(url));
    let host = url;
    try {
      host = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      /* 形の正しくない URL は、あとの検査で不合格になる */
    }
    return { title: section ? `${section.title}（${host}）` : host, url, checkedAt: section?.checkedAt || today };
  });
}

/**
 * 副キーワードに使えない検索語：固定ページ・ほかの記事・施工事例・これから書く題材・候補が使っているもの。
 * 書いた記事の副キーワードがこれと重なると、公開前の検査（npm run seo:audit）で「同じ検索語を2つのページが狙っている」となり、
 * その日の記事が捨てられる（2026-10-14 に、候補と同じ「エコキュート 排水 膨張水」を副キーワードにして止まった）。
 * 重なる語は、保存する前に外す（主キーワードは題材で決めた語のまま）。
 * posts は公開中の記事（自動投稿は Git と Vercel Blob を合わせた一覧を渡す。既定は content/blog だけ）。
 */
export function reservedKeywords(selfSlug: string, posts: Post[] = getLocalPosts(), auto: readonly Topic[] = []): Set<string> {
  const out = new Set<string>(fixedKeywordOwners().keys());
  for (const p of posts) if (p.slug !== selfSlug) for (const k of p.keywords) out.add(normalizeKeyword(k));
  for (const w of works) if (w.keyword) out.add(normalizeKeyword(w.keyword));
  for (const t of topics) if (t.slug !== selfSlug) out.add(normalizeKeyword(t.keyword));
  // 自動で足した題材（まだ記事になっていないものの主キーワードを、ほかの記事の副キーワードに取らない）
  for (const t of auto) if (t.slug !== selfSlug) out.add(normalizeKeyword(t.keyword));
  for (const c of backlog) out.add(normalizeKeyword(c.keyword));
  out.delete("");
  return out;
}

/** 主キーワードを必ず先頭にした keywords（ほかのページ・題材・候補と重なる副キーワードは外す） */
function withPrimary(primary: string, rest: string[], reserved: Set<string>): string[] {
  const p = normalizeKeyword(primary);
  const seen = new Set([p]);
  const kept = rest
    .map((k) => k.trim())
    .filter((k) => {
      const n = normalizeKeyword(k);
      if (!k || seen.has(n) || reserved.has(n)) return false;
      seen.add(n);
      return true;
    });
  return [primary, ...kept].slice(0, 8);
}

/** 新しい記事：原稿に、題材で決めた項目（slug・カテゴリ・主キーワード・日付など）を足す。posts・auto は reservedKeywords に渡す公開中の記事と、自動で足した題材 */
export function toDraft(out: ArticleOutput, topic: Topic, sheet: FactSheet, today: string, posts?: Post[], auto: readonly Topic[] = []): ArticleDraft {
  return {
    title: out.title.trim(),
    slug: topic.slug,
    description: out.description.trim(),
    category: topic.cluster,
    keywords: withPrimary(topic.keyword, out.keywords, reservedKeywords(topic.slug, posts, auto)),
    intent: topic.intent,
    publishedAt: today,
    updatedAt: today,
    author: siteConfig.editorial.author,
    faq: out.faq.map((f) => ({ q: f.q.trim(), a: f.a.trim() })),
    relatedServices: topic.services,
    relatedArticles: out.relatedArticles,
    relatedAreas: topic.areas ?? [],
    sources: toSources(out.sources, sheet, today),
    generated: true,
    body: out.body.trim(),
  };
}

/**
 * 見直し：公開済みの記事の項目（slug・カテゴリ・主キーワード・検索意図・公開日・写真など）はそのままに、
 * 題名・説明文・本文・質問と答え・関連記事・出典だけを原稿のものに替え、更新日を今日にする。
 */
export function toRefreshedDraft(out: ArticleOutput, post: Post, sheet: FactSheet, today: string, posts?: Post[], auto: readonly Topic[] = []): ArticleDraft {
  const { body: _body, cluster: _cluster, photo: _photo, length: _length, headings: _headings, ...front } = post;
  void _body;
  void _cluster;
  void _photo;
  void _length;
  void _headings;
  return {
    ...front,
    title: out.title.trim(),
    description: out.description.trim(),
    keywords: withPrimary(post.keywords[0], out.keywords, reservedKeywords(post.slug, posts, auto)),
    faq: out.faq.map((f) => ({ q: f.q.trim(), a: f.a.trim() })),
    relatedArticles: out.relatedArticles,
    sources: toSources(out.sources, sheet, today),
    updatedAt: today,
    body: out.body.trim(),
  };
}

export function toMarkdown(draft: ArticleDraft): string {
  const { body, ...front } = draft;
  // 値の無い項目（cover を指定していない記事など）は書き出さない
  const data = Object.fromEntries(Object.entries(front).filter(([, v]) => v !== undefined));
  return matter.stringify(`\n${body}\n`, data);
}

function toOutput(d: { title: string; description: string; keywords: string[]; body: string; faq: { q: string; a: string }[]; relatedArticles: string[]; sources: { url: string }[] }): ArticleOutput {
  return { title: d.title, description: d.description, keywords: d.keywords, body: d.body, faq: d.faq, relatedArticles: d.relatedArticles, sources: d.sources.map((x) => x.url) };
}

/* ------------------------------------------------------------------ */
/* 本体                                                                */
/* ------------------------------------------------------------------ */
/** 1回の実行で行う作業（新しい記事／見直し）。書く → 検査 → 読み直し → 保存 の流れは、どちらも同じ */
type Job = {
  mode: GenerateMode;
  slug: string;
  /** 記録に出す1行 */
  headline: string;
  /** モデルに渡す、作業の説明 */
  brief: string;
  /** 最初の依頼の締めの一文 */
  ask: string;
  /** 原稿を、保存する形の記事にする */
  build: (out: ArticleOutput) => ArticleDraft;
  /** 検査で数値を使ってよい節（undefined は、事実シート全体と突き合わせる） */
  factSections: string[] | undefined;
  /** 重複の判定に使う、ほかの記事 */
  others: Post[];
  /** 読み直しの担当に伝える、作業の説明 */
  reviewNote: string;
  /** 検査に通った原稿に、さらに求める条件。満たさないときは、直してほしい点を返す */
  extraCheck?: (draft: ArticleDraft) => string[];
};

function newJob(topic: Topic, existing: Post[], sheet: FactSheet, today: string, auto: readonly Topic[]): Job {
  const cluster = getCluster(topic.cluster)!;
  return {
    mode: "new",
    slug: topic.slug,
    headline: `新しい記事：${topic.slug}（${cluster.name}・${(topic as Topic & { source?: string }).source === "auto" ? "自動で足した題材" : topic.priority}）… ${topic.intent}`,
    brief: topicBrief(topic, existing, today),
    ask: "上の題材で、記事を書いてください。",
    build: (out) => toDraft(out, topic, sheet, today, existing, auto),
    factSections: topic.facts,
    others: existing,
    reviewNote: `- 答える検索意図：${topic.intent}\n- この記事で数値を使ってよい事実シートの節：${[...BASE_SECTIONS, ...topic.facts].join("、")}`,
  };
}

function refreshJob(post: Post, reasons: RefreshReason[], existing: Post[], sheet: FactSheet, today: string, auto: readonly Topic[]): Job {
  const cluster = getCluster(post.category)!;
  const topic = findTopic(post.slug, auto);
  // 数値を使ってよい節：自動生成の記事は、題材で決めた節。手書きの記事は、事実シート全体（公開済みの記事の点検と同じ基準）
  const bySource = sheet.sections.filter((sec) => post.sources.some((src) => sec.sources.includes(src.url))).map((sec) => sec.title);
  const factSections = post.generated ? (topic?.facts ?? bySource) : undefined;
  const scope = factSections ? [...BASE_SECTIONS, ...factSections].join("、") : "事実シートの全体（記事の話題に合う節の数値だけを使う）";
  const others = existing.filter((p) => p.slug !== post.slug);
  const brief = [
    "## 今回の作業：公開済みの記事の見直し（新しい記事は書かない）",
    `- 記事：/blog/${post.slug} … ${post.title}`,
    `- カテゴリ：${cluster.name}`,
    `- 主キーワード（変えない）：${post.keywords[0]}`,
    `- 答える検索意図（変えない）：${post.intent}`,
    `- 親ページ：${cluster.pillar.href} … ${cluster.pillar.label}`,
    pillarKeywords(cluster.pillar.href),
    `- 数値を使ってよい事実シートの節：${scope}`,
    `- 今日の日付：${today}（制度の申請の期限がこの日より前なら、受付は終わったこととして書く。いま申請できるようには書かない）`,
    "",
    "## 見直す理由（すべてに対応する）",
    ...reasons.map((r, i) => `${i + 1}. ${r.instruction}`),
    "",
    "## 見直しの決まり",
    "- 上の理由に関係する箇所だけを直す。関係のない文は、一字も変えない（全体を書き直すと、別の場所に新しい誤りが入るため）。",
    "- 題名と説明文は、内容が変わって合わなくなったときだけ直す。",
    "- 直す所が無いと判断したら、いまの記事をそのまま返す。日付だけを新しくするための書き換えはしない。",
    "",
    "## ほかの記事（内容が重ならないようにする）",
    others.length ? others.map((e) => `- /blog/${e.slug} … ${e.title}（主キーワード：${e.keywords[0]}／検索意図：${e.intent}）`).join("\n") : "（ありません）",
    "",
    "## いまの記事",
    "```json",
    JSON.stringify(toOutput(post), null, 2),
    "```",
  ]
    .filter((line) => line !== undefined)
    .join("\n");
  return {
    mode: "refresh",
    slug: post.slug,
    headline: `見直し：${post.slug}（${cluster.name}）… 理由 ${reasons.length} 件\n${reasons.map((r) => `  - ${r.instruction}`).join("\n")}`,
    brief,
    ask: "上の理由に沿って、いまの記事を見直してください。",
    build: (out) => toRefreshedDraft(out, post, sheet, today, existing, auto),
    factSections,
    others,
    reviewNote: `- 公開済みの記事の見直し\n- 答える検索意図：${post.intent}\n- この記事で数値を使ってよい事実シートの節：${scope}`,
    extraCheck: (draft) => {
      const problems = reasons.filter((r) => !isOptionalReason(r) && !r.resolved(draft)).map((r) => `見直す理由に対応できていません：${r.instruction}`);
      if (!problems.length && !bodyChanged(post.body, draft.body)) problems.push("本文が変わっていません。見直す理由に対応する変更を、本文に入れてください（日付だけの更新はしません）。");
      return problems;
    },
  };
}

/** 記事の保存先。GitHub Actions の方式（scripts/generate-blog-post.ts）は content/blog、Vercel Cron の方式は Vercel Blob（lib/blog-generator/daily.ts） */
export type PostStore = {
  /** 保存した記事の置き場所（記録に出す） */
  save(draft: ArticleDraft, markdown: string): Promise<string>;
};

/** content/blog/<slug>.md に書く（GitHub Actions の方式。2026-12-05 までの本番） */
export function fileStore(dir: string = BLOG_DIR): PostStore {
  return {
    async save(draft, markdown) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${draft.slug}.md`), markdown, "utf8");
      return `content/blog/${draft.slug}.md`;
    },
  };
}

export type GenerateOptions = {
  /** 公開中の記事（既定は getAllPosts()＝content/blog と Vercel Blob を合わせた一覧） */
  posts?: Post[];
  /** 今日（日本時間。既定は実行した日） */
  today?: string;
  /** 保存先（既定は content/blog） */
  store?: PostStore;
  /**
   * 保存の前の点検（GitHub Actions では保存のあとに blog:audit・build・seo:audit で確かめていたもの）。
   * 指摘が1つでもあれば保存しない（書き直しには回さない。GitHub Actions で push しなかったのと同じ）
   */
  gate?: (draft: ArticleDraft, markdown: string) => string[];
  /** 以下は、指定しなければ環境変数（DRY_RUN・TOPIC・REFRESH・FORCE）から決める。BLOG_MODE・BLOG_REFRESH_RATIO は decideMode が読む */
  dryRun?: boolean;
  topic?: string;
  refresh?: string;
  force?: boolean;
  /** 新しい記事か見直しかを固定する（指定しなければ BLOG_MODE、それも無ければ日付から決める） */
  mode?: GenerateMode;
  /** 試験用：API を呼ばずに、この原稿を順に使う（読み直しは行わない。DRY_RUN_FIXTURE と違い、保存先に保存する） */
  fixtures?: ArticleOutput[];
  /** この時刻（ミリ秒）までに API の呼び出しを終える（Vercel の関数の時間の上限）。間に合わなければ、続きの状態（resume）を返して止める */
  deadline?: number;
  /** この時刻を過ぎたら、新しく書き始めない（読み直しは deadline まで行う） */
  softDeadline?: number;
  /** 前の回が時間の上限で止めた続き（同じ日のものだけ使う） */
  resume?: ResumeState;
  /** 選ばない題材・記事の slug（その日に基準を満たさなかったもの。Vercel Cron の回） */
  avoid?: ReadonlySet<string>;
  /** 自動で足した題材（Vercel Blob の blog/state/topics-auto.json。人が決めた題材を使い切ったあとに、古い順に使う） */
  autoTopics?: readonly Topic[];
  /** 試験用：人が決めた題材の代わり（既定は topics.ts） */
  curatedTopics?: readonly Topic[];
  /** 試験用：API の代わり（偽の fetch を持つ Anthropic。依頼の形と、応答の読み方を確かめる） */
  client?: Anthropic;
};

export async function generatePost(opts: GenerateOptions = {}): Promise<GenerateResult> {
  const today = opts.today ?? todayJst();
  const existing = opts.posts ?? (await getAllPosts());
  const fixture = process.env.DRY_RUN_FIXTURE;
  // 確認用の原稿（fixture）は、公開する記事ではない。DRY_RUN を付け忘れても保存しない
  const dryRun = opts.dryRun ?? (process.env.DRY_RUN === "1" || !!fixture);
  const store = opts.store ?? fileStore();
  const session = new Session(opts.deadline, opts.softDeadline, opts.client);
  const skipped = (reason: string): GenerateResult => ({ status: "skipped", reason, log: session.log });

  const resume = opts.resume && opts.resume.v === 1 && opts.resume.date === today ? opts.resume : undefined;
  const topicOverride = resume ? (resume.mode === "new" ? resume.slug : undefined) : (opts.topic ?? process.env.TOPIC);
  const refreshOverride = resume ? (resume.mode === "refresh" ? resume.slug : undefined) : (opts.refresh ?? process.env.REFRESH);
  // 題材・記事を指定した実行は、今日の記事があっても書く（GitHub Actions の手動の実行と同じ）。force を明示したときは、それに従う
  const forced = opts.force ?? Boolean(process.env.FORCE || (!resume && (topicOverride || refreshOverride)));
  if (!forced && existing.some((p) => p.publishedAt === today || p.updatedAt === today)) {
    return { status: "skipped", reason: `今日（${today}）は、すでに記事を公開または更新しています（1日1本）`, log: session.log, alreadyPosted: true };
  }

  const sheet = loadFactSheet();
  const auto = opts.autoTopics ?? [];
  const topic = refreshOverride ? null : pickTopic(existing, topicOverride, opts.avoid, auto, opts.curatedTopics, today);
  const target = topicOverride ? null : pickRefreshTarget(existing, sheet, today, refreshOverride, opts.avoid);
  const mode: GenerateMode = topicOverride ? "new" : refreshOverride ? "refresh" : (opts.mode ?? decideMode(today, !!target, !!topic));

  let job: Job;
  if (mode === "refresh") {
    if (!target) return skipped(refreshOverride ? `記事 ${refreshOverride} がありません` : "見直す理由のある記事がありません（日付だけの更新はしません）");
    if (!target.reasons.length) return skipped(`記事 ${target.post.slug} には、見直す理由がありません（日付だけの更新はしません）`);
    job = refreshJob(target.post, target.reasons, existing, sheet, today, auto);
  } else {
    if (!topic) {
      return skipped(
        topicOverride
          ? `題材 ${topicOverride} が、topics.ts にも自動で足した題材にもありません`
          : "書ける題材が残っていません（題材の補充 /api/cron/daily-post?slot=topics も足せませんでした。lib/blog-generator/auto-topics.ts）",
      );
    }
    if (existing.some((p) => p.slug === topic.slug)) return skipped(`題材 ${topic.slug} の記事はすでにあります`);
    job = newJob(topic, existing, sheet, today, auto);
  }

  const ctx = { sheet, existing: job.others, factSections: job.factSections };
  if (resume) {
    session.log.push(...resume.log);
    session.cost = resume.cost;
    session.note(`（前の回が時間の上限で止めた続き：${resume.attempts}回書いたところから${resume.pendingReview ? "、読み直しを行います" : "、書き直します"}）`);
  } else {
    session.note(job.headline);
  }
  const testFixtures = opts.fixtures;
  session.note(
    fixture
      ? `確認用の原稿を使います：${fixture}`
      : testFixtures
        ? "試験用の原稿を使います（API は呼びません）"
        : `最初の原稿：${DRAFT_MODEL}／書き直し（不合格のあと）：${WRITER_MODEL}／読み直し：${REVIEW_MODEL}`,
  );

  const system = writerSystem(sheet);
  const fixtures: ArticleOutput[] = testFixtures ?? (fixture ? [JSON.parse(fs.readFileSync(fixture, "utf8"))].flat() : []);
  const useFixtures = Boolean(fixture || testFixtures);
  /** この回で使った確認用の原稿の数 */
  let used = 0;
  const base = { mode: job.mode, slug: job.slug };

  let draft: ArticleDraft | undefined;
  let lastOut: ArticleOutput | undefined;
  let problems: string[] = [];
  let attempts = resume?.attempts ?? 0;
  let pendingReview = false;
  if (resume) {
    lastOut = resume.out;
    draft = job.build(resume.out);
    problems = resume.problems;
    pendingReview = resume.pendingReview;
  }
  /** いまの段階（締め切りで止めたときに、どこから続けるかを決める） */
  let stage: "write" | "review" = "write";

  /** 締め切りが近いので止める（続きの状態を返す。次の回が続きから直す） */
  const stopForTime = (at: "write" | "review", detail?: string): GenerateResult => {
    const reason = `${detail ? `${detail}。` : ""}関数の時間の上限が近いため、${at === "write" ? `${attempts + 1}回目の${attempts ? "書き直し" : "執筆"}` : `${attempts}回目の読み直し`}の前で止めました（次の回が${lastOut ? "続きから直します" : "はじめから書きます"}）`;
    session.note(reason);
    return {
      status: "rejected",
      ...base,
      reason,
      attempts,
      cost: session.cost,
      log: session.log,
      lastDraft: draft,
      problems,
      calls: session.calls,
      modelFallback: session.modelFallback,
      timedOut: true,
      resume: lastOut
        ? { v: 1, date: today, mode: job.mode, slug: job.slug, attempts, out: lastOut, problems: at === "review" ? [] : problems, pendingReview: at === "review", cost: session.cost, log: session.log }
        : undefined,
    };
  };

  try {
    for (;;) {
      /* 書く／書き直す（前の回が読み直しの前で止めた原稿は、書かずに検査と読み直しから） */
      let out: ArticleOutput;
      if (pendingReview && lastOut) {
        out = lastOut;
        pendingReview = false;
      } else {
        if (attempts >= MAX_ATTEMPTS) break;
        if (useFixtures) {
          const fx = fixtures[used];
          if (!fx) break; // 確認用の原稿が尽きた（この回は書いていない）
          used += 1;
          attempts += 1;
          out = ArticleSchema.parse(fx);
        } else {
          stage = "write";
          if (!session.fits("write")) return stopForTime("write");
          attempts += 1;
          if (!draft) {
            // 最初の原稿は Haiku 5.5（effort high）。依頼が受け付けられなければ、書き直しと同じ Sonnet 5.5 の形で1回やり直す（安全網）
            out = await session.json({ model: DRAFT_MODEL, previous: WRITER_MODEL, role: "draft", system, user: `${job.brief}\n\n${job.ask}`, schema: ArticleSchema, effort: "high", label: `試行${attempts}（執筆）`, kind: "write" });
          } else {
            // 検査か読み直しで不合格になったあとの書き直しは、すべて Sonnet 5.5（2026-12-08 までの書く依頼とまったく同じ形）
            out = await session.json({
              model: WRITER_MODEL,
              role: "rewrite",
              system,
              user: `${job.brief}\n\n## 前回の原稿\n\`\`\`json\n${JSON.stringify(toOutput(draft), null, 2)}\n\`\`\`\n\n## 直してほしい点\n${problems.map((p, i) => `${i + 1}. ${p}`).join("\n")}\n\n前回の原稿を、上の点だけ直してください。指摘されていない文は、一字も変えないでください（全体を書き直すと、別の場所に新しい誤りが入るためです）。数値を直すときは、事実シートの記述に合わせるか、その文を削ってください。`,
              schema: ArticleSchema,
              effort: "high",
              label: `試行${attempts}（書き直し）`,
              kind: "write",
            });
          }
        }
        lastOut = out;
      }
      draft = job.build(out);

      /* 機械の検査 */
      const v = validateArticle(draft, ctx);
      const extra = v.ok ? (job.extraCheck?.(draft) ?? []) : [];
      if (!v.ok || extra.length) {
        problems = v.ok ? extra : v.errors;
        session.note(`試行${attempts}：機械の検査で不合格（${v.length}字）\n${problems.map((e) => `  - ${e}`).join("\n")}`);
        continue;
      }
      v.warnings.forEach((w) => session.note(`  注意：${w}`));

      /* 読み直し */
      if (useFixtures) {
        session.note(`試行${attempts}：機械の検査に合格（${v.length}字）。確認用のため、読み直しは行いません`);
      } else {
        stage = "review";
        if (!session.fits("review")) {
          problems = [];
          return stopForTime("review");
        }
        // 読み直しは Sonnet 5.5（effort high。指示・合格の線は 2026-12-08 までの Opus 5.5 と同じ）。依頼が受け付けられなければ claude-sonnet-5 で1回やり直す。
        // 事実シートにキャッシュの印（2回目以降の読み直しが読む。原稿は印のあと）
        const review: ReviewOutput = await session.json({
          model: REVIEW_MODEL,
          previous: REVIEW_FALLBACK_MODEL,
          role: "review",
          system: [
            { type: "text", text: REVIEW_SYSTEM_RULES },
            { type: "text", text: `## 事実シート\n\n${sheet.raw}`, cache_control: { type: "ephemeral" } },
          ],
          user: `## 題材\n${job.reviewNote}\n\n## 原稿\n### 題名\n${draft.title}\n\n### 説明文\n${draft.description}\n\n### 本文\n${draft.body}\n\n### 質問と答え\n${draft.faq.map((q) => `Q. ${q.q}\nA. ${q.a}`).join("\n\n") || "（なし）"}\n\n### 出典として挙げた URL\n${draft.sources.map((x) => `- ${x.url}`).join("\n") || "（なし）"}\n\nこの原稿を確かめてください。`,
          schema: ReviewSchema,
          effort: "high",
          label: `試行${attempts}（読み直し）`,
          kind: "review",
        });
        if (review.verdict === "fail" && review.issues.length) {
          problems = review.issues.map((i) => `「${i.quote}」… ${i.problem} → ${i.fix}`);
          session.note(`試行${attempts}：読み直しで不合格\n${problems.map((p) => `  - ${p}`).join("\n")}`);
          continue;
        }
        session.note(`試行${attempts}：機械の検査と読み直しに合格（${v.length}字）`);
      }

      /* 保存の前の点検（GitHub Actions では、保存のあとの blog:audit・build・seo:audit に当たる。通らなければ保存しない） */
      const markdown = toMarkdown(draft);
      const gateProblems = opts.gate?.(draft, markdown) ?? [];
      if (gateProblems.length) {
        problems = gateProblems;
        session.note(`公開前の点検で不合格（保存しません）\n${gateProblems.map((p) => `  - ${p}`).join("\n")}`);
        return { status: "rejected", ...base, reason: `公開前の点検（記事の点検・検索語の取り合い）に通らなかったため、今日は公開しません`, attempts, cost: session.cost, log: session.log, lastDraft: draft, problems, calls: session.calls, modelFallback: session.modelFallback };
      }

      /* 保存 */
      const file = path.join(BLOG_DIR, `${draft.slug}.md`);
      if (dryRun) {
        session.note(`（DRY_RUN のため保存しません）\n----- 原稿 -----\n${markdown}`);
        return { status: "dry-run", ...base, draft, file, attempts, cost: session.cost, log: session.log, calls: session.calls, modelFallback: session.modelFallback };
      }
      const where = await store.save(draft, markdown);
      session.note(`保存しました：${where}`);
      return { status: "published", ...base, draft, file: where, attempts, cost: session.cost, log: session.log, calls: session.calls, modelFallback: session.modelFallback };
    }
  } catch (e) {
    if (e instanceof UsageLimitStop) {
      // API の利用上限：この題材を「不合格」にせず、ここまでの費用・呼び出し・記録を付けて呼び出し元へ（その回を止める）
      session.note(e.message);
      e.cost = session.cost;
      e.calls = session.calls;
      e.log = session.log;
      throw e;
    }
    if (e instanceof TimeoutStop) {
      // 書いている途中で打ち切った回は、書いた回数に数えない（続きは、前の回の原稿と指摘から書き直す）
      if (stage === "write") attempts -= 1;
      else problems = [];
      return stopForTime(stage, e.message);
    }
    if (e instanceof StopError) {
      // 応答を断られた・上限で切れた・最後まで書かれていない・形が違う：この題材はここで止める（切れた文は検査にも保存にも回さない）
      return { status: "rejected", ...base, reason: e.message, attempts, cost: session.cost, log: session.log, lastDraft: draft, problems, calls: session.calls, modelFallback: session.modelFallback };
    }
    throw e;
  }

  const tried = Math.min(attempts, MAX_ATTEMPTS);
  return {
    status: "rejected",
    ...base,
    reason: job.mode === "refresh" ? `${tried}回直しても基準を満たさなかったため、記事は元のままにします（日付も更新しません）` : `${tried}回書いても基準を満たさなかったため、今日は公開しません`,
    attempts: tried,
    cost: session.cost,
    log: session.log,
    lastDraft: draft,
    problems,
    calls: session.calls,
    modelFallback: session.modelFallback,
  };
}
