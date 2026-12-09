import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { publishedAreas } from "@/data/areas";
import { normalizeKeyword, seoPages } from "@/data/seo-keyword-map";
import { getService, servicePath, services } from "@/data/services";
import { AIRCON_SERVICES, BOILER_SERVICES, SOLAR_SERVICES, isHandedOverTopic } from "@/data/specialty";
import { getWork, works } from "@/data/works";
import type { Post } from "@/lib/blog";
import { AUTO_TOPICS_PATH, RUNS_PREFIX, parseRunPath, type BlobOps, type TopicsRunStatus } from "@/lib/blog-blob";
import { blogClusters, getCluster } from "@/lib/blog-clusters";
import { backlog } from "@/lib/blog-generator/backlog";
import { BASE_SECTIONS, loadFactSheet, sectionsFor, unknownNumericTokens, type FactSheet } from "@/lib/blog-generator/facts";
import { availableTopics, topicSeason, Session, StopError, TOPICS_FALLBACK_MODEL, TOPICS_MODEL, UsageLimitStop, usageByRole, type CallRecord, type ModelFallback, type RoleUsage } from "@/lib/blog-generator/generate";
import { fitsUseWindow, seasonPromptLine, windowMonths } from "@/lib/blog-generator/season-guard";
import { diceBigram } from "@/lib/blog-generator/similarity";
import { topics as curatedTopics, type Topic } from "@/lib/blog-generator/topics";
import { BANNED } from "@/lib/blog-generator/validate";
import { categoryKeyword, fullKeywordMap } from "@/lib/seo-map";
import { siteConfig } from "@/lib/site";

/**
 * 題材の自動補充（2026-12-07 から。依頼者「補充しなくても全てのページ完全自動で投稿されるようにして」）。
 *
 * 毎日の自動投稿は、まず lib/blog-generator/topics.ts の題材（人が決めた題材）を、これまでどおりの順で使う。
 * 使える題材が TOPICS_THRESHOLD（30）件より少なくなったら、題材を出すモデル（TOPICS_MODEL＝claude-haiku-5-5・考える adaptive・effort medium
 * （2026-12-09 に high → medium。high は指示の重いサイトで考える分だけで 64000 を使い切った）・ストリーミング・max_tokens 64000・キャッシュの印なし。
 * 2026-12-07 までは記事を書くのと同じ claude-opus-5-5）に、
 * 事実シート（docs/VERIFIED_FACTS.md）にある事実だけで書ける題材の候補を出させ、機械の検査に通ったものだけを
 * Vercel Blob の blog/state/topics-auto.json に足す（足すだけで、消さない）。
 * 足した題材は、人が決めた題材を使い切ったあとに、足した日の古い順に使う。書く・機械の検査・読み直し・公開の前の点検は、
 * 人が決めた題材とまったく同じ（lib/blog-generator/generate.ts）。
 *
 * いつ補充するか
 *   - 毎日 3:50（日本時間）の題材の補充の回（/api/cron/daily-post?slot=topics）… 使える題材が 30 件未満なら補充する（API は最大2回）。
 *     30 件以上なら、API を呼ばずに skipped を記録する
 *   - 記事を書く回で、使える題材が1つも無いとき … その場で1回だけ補充して、続けて書く
 *   補充は鍵（blog/locks/topics.json。日の鍵と同じ決まり）を持っているあいだだけ行う。
 *   出力が上限（max_tokens）で切れたら、候補の数を半分にして1回だけやり直す（その実行の残りの呼び出しも半分の数で頼む）。
 *   新しい呼び出しを始めるのは「経過した時間＋1.2×（いちばん長くかかった呼び出し×候補の数の比）＋15秒 ≦ 時間の枠」のときだけ
 *   （題材の補充の回は 600 秒。記事を書く回の中の補充は、書く時間を残すため 330 秒。最初の1回は必ず呼ぶ）。
 *   Haiku 5.5 が依頼そのものを受け付けなかったとき（400・404）は、その呼び出しを1回、claude-sonnet-5-5（同じ effort medium）でやり直し、
 *   記録に modelFallback を残す（generate.ts の Session.json。2026-12-09 から Opus には戻さない）。
 *   API の利用上限（usage limits・credit balance）のときは、やり直さず、次の呼び出しもせずに止める（理由 api-usage-limit・usageLimit）。
 *   記録は blog/runs/<日付>/<時刻>-topics-<added|skipped|failed>.json（足した題材・捨てた候補と理由・モデル・使った量・秒数）。
 *
 * 候補の検査（1つでも当たれば、その候補は捨てる。理由は記録に残す）。題材の決まり（npm run blog:selftest の 5）と、
 * 検索語の割り当て（1検索意図＝1URL。npm run seo:audit の keywordConflicts）と同じ基準に、時期・価格に縛られないことを足したもの
 *   - 形（zod）。slug は URL に使える形で、題材・自動の題材・公開済みの記事・ほかの候補と重ならない
 *   - カテゴリが一覧にある（補助金のカテゴリは除く：制度は年度で変わるため、人が題材を決める）
 *   - 専門サイトが書く題材でない（給湯器・エアコン・太陽光と蓄電池の一般的な話。data/specialty.ts の isHandedOverTopic と、主なサービス）
 *   - 主キーワード：固定ページ・施工事例・記事（主・副）・カテゴリのページ・譲った検索語・題材・候補（backlog.ts）・自動の題材・ほかの候補と同じでない
 *   - 検索意図：記事・題材・候補・自動の題材・ほかの候補と近すぎない（題材の決まりと同じ 0.78）
 *   - 題名の方向（titleHint）：公開済みの記事の題名・題材・自動の題材・ほかの候補との、2文字の組の近さ（Dice）がしきい値未満。
 *     しきい値＝公開済みの記事の題名どうしの最大値＋0.05 と 0.5 の小さい方（実行のたびに測って記録に残す。
 *     2026-12-07 に測った値は 0.353 → しきい値 0.403）
 *   - 使えない表現（validate.ts の BANNED）・時期と価格に縛られる語（キャンペーン・相場・補助金・年度 など）・絵文字
 *   - 事実：facts は事実シートの節の名前（年度で変わる制度・価格の節は除く）。factsUsed は、facts の節か「会社」「施工事例」
 *     「設備の一般的な知識」の節の文を、一字一句そのまま抜き出したもの（すべて一致すること）
 *   - 題材の指示（主キーワード・検索意図・titleHint・angle）の数値は、その題材で使える節にあるものだけ（blog:selftest の 5 と同じ）
 *   - サービス・施工事例・地域ページが実在し、カテゴリの親ページのサービスが services に入っている
 */
export const AUTO_TOPICS_VERSION = 1;
/** 使える題材がこれより少なければ補充する */
export const TOPICS_THRESHOLD = 30;
/** 題材の補充の回で呼ぶ API の上限（出力が上限で切れたときの、候補を半分にしたやり直しの1回は別） */
export const MAX_TOPIC_CALLS = 2;
/** 新しい呼び出しを始めてよい時間の枠（補充を始めてから）。題材の補充の回は 600 秒（関数の上限 800 秒の内側） */
export const TOPICS_BUDGET_MS = 600_000;
/** 記事を書く回の中で補充するときの枠（書く＋読み直す時間を残す。最初の1回は必ず呼ぶので、効くのは候補を半分にしたやり直しだけ） */
export const INLINE_TOPICS_BUDGET_MS = 330_000;
/** 題名の近さのしきい値：公開済みの記事の題名どうしの最大値＋MARGIN と CAP の小さい方 */
const TITLE_CAP = 0.5;
const TITLE_MARGIN = 0.05;
/** 検索意図の近さ（題材の決まり・pickTopic と同じ） */
const INTENT_LIMIT = 0.78;
/** 1回の補充で、同じカテゴリに足す題材の上限（カテゴリの偏りを防ぐ） */
const MAX_PER_CLUSTER = 4;

/** 自動では足さないカテゴリ（補助金。制度は年度ごとに変わる） */
export const EXCLUDED_CLUSTERS: ReadonlySet<string> = new Set(["subsidy"]);
/** 自動の題材の facts に使わせない節（年度で変わる制度・買取価格） */
export const isTimeBoundSection = (title: string) => /20\d\d|制度|補助|買取価格/.test(title);
/** 時期・価格に縛られる語、事実シートに無い主張になりやすい語（題材の指示に入れない） */
const TIME_BOUND =
  /キャンペーン|セール|値引|割引|最安|格安|激安|安く|お得|限定|先着|今だけ|イベント|プレゼント|特典|新製品|新商品|新発売|発売|最新モデル|補助金|助成|給付金|20\d\d\s*年|年度|今年|来年|今冬|今夏|相場|いくら|値段|料金表|価格表/;
const LOCAL_WORDS = /横浜|神奈川|戸塚/;

export type AutoTopic = Topic & { source: "auto"; createdAt: string; searchIntent: string; factsUsed: string[] };

/* ------------------------------------------------------------------ */
/* Blob の題材のファイル                                                */
/* ------------------------------------------------------------------ */
const JSON_TYPE = "application/json";
const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every((v) => typeof v === "string");

/** 自動の題材として使える形か（読めない項目は使わないが、ファイルからは消さない） */
export function isAutoTopic(x: unknown): x is AutoTopic {
  const t = x as Partial<AutoTopic> | null;
  return (
    !!t &&
    typeof t.slug === "string" &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t.slug) &&
    typeof t.cluster === "string" &&
    !!getCluster(t.cluster) &&
    typeof t.keyword === "string" &&
    typeof t.intent === "string" &&
    typeof t.titleHint === "string" &&
    (t.priority === "P0" || t.priority === "P1" || t.priority === "P2") &&
    strings(t.angle) &&
    strings(t.services) &&
    t.services.length > 0 &&
    strings(t.facts) &&
    (t.areas === undefined || strings(t.areas)) &&
    (t.works === undefined || strings(t.works))
  );
}

type AutoFile = { entries: unknown[]; etag: string | null };

/** ファイルをそのまま読む（無ければ空）。読めない（壊れている）ときは投げる（書き足しで前の分を消さないため） */
async function readAutoFile(ops: BlobOps): Promise<AutoFile> {
  const head = await ops.head(AUTO_TOPICS_PATH);
  if (!head) return { entries: [], etag: null };
  const raw = await ops.read(AUTO_TOPICS_PATH, { fresh: true });
  if (raw === null) throw new Error(`${AUTO_TOPICS_PATH} を読めませんでした`);
  const parsed = JSON.parse(raw) as { version?: unknown; topics?: unknown };
  if (!parsed || !Array.isArray(parsed.topics)) throw new Error(`${AUTO_TOPICS_PATH} の形が違います（topics の配列がありません）`);
  return { entries: parsed.topics, etag: head.etag };
}

/** 自動で足した題材（使える形のものだけ）。無い・読めないときは空（記事を書く回は、人が決めた題材で続ける） */
export async function readAutoTopics(ops: BlobOps): Promise<AutoTopic[]> {
  try {
    return (await readAutoFile(ops)).entries.filter(isAutoTopic);
  } catch (e) {
    console.warn("[blog] 自動で足した題材を読めませんでした", e);
    return [];
  }
}

/** 題材を足す（すでにある slug は足さない。前からある分は、形が合わないものも含めて消さない）。題材の補充の鍵を持っているときだけ呼ぶ */
export async function appendAutoTopics(ops: BlobOps, add: AutoTopic[]): Promise<AutoTopic[]> {
  for (let tries = 0; tries < 3; tries++) {
    const cur = await readAutoFile(ops);
    const have = new Set(cur.entries.map((e) => (e as { slug?: unknown } | null)?.slug).filter((s): s is string => typeof s === "string"));
    const merged = [...cur.entries, ...add.filter((t) => !have.has(t.slug))];
    const body = `${JSON.stringify({ version: AUTO_TOPICS_VERSION, topics: merged }, null, 2)}\n`;
    const r = cur.etag ? await ops.replace(AUTO_TOPICS_PATH, body, JSON_TYPE, cur.etag) : await ops.create(AUTO_TOPICS_PATH, body, JSON_TYPE);
    if (r === "replaced" || r === "created") return merged.filter(isAutoTopic);
  }
  throw new Error(`${AUTO_TOPICS_PATH} を書き換えられませんでした（ほかの実行と重なりました）`);
}

/** 最近（days 日）基準を満たさなかった題材（実行の記録の名前の failed・draft） */
export async function recentFailedTopics(ops: BlobOps, today: string, days = 14): Promise<string[]> {
  const dates = Array.from({ length: days }, (_, i) => new Date(Date.parse(`${today}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10));
  const lists = await Promise.all(dates.map((d) => ops.list(`${RUNS_PREFIX}${d}/`).catch(() => [])));
  const out = new Set<string>();
  for (const e of lists.flat()) {
    const r = parseRunPath(e.pathname);
    if (r?.topicId && (r.status === "failed" || r.status === "draft")) out.add(r.topicId);
  }
  return [...out];
}

/* ------------------------------------------------------------------ */
/* 候補の形                                                            */
/* ------------------------------------------------------------------ */
export const CandidateSchema = z.object({
  slug: z.string().describe("記事の URL になる名前。英小文字・数字・ハイフンだけで 3〜6 語（例：toilet-tank-condensation-causes）。一覧にある slug と重ねない"),
  cluster: z.string().describe("カテゴリの id（「カテゴリ」の一覧の id だけ）"),
  keyword: z.string().describe("主キーワード：この記事が代表になる検索語。検索する人の言葉で 2〜4 語を半角スペースで区切る（例：トイレ タンク 結露）"),
  intent: z.string().describe("この記事が答える検索意図。「〜を知りたい」の形の1文（全角 15〜45 字）"),
  searchIntent: z
    .enum(["know", "compare", "troubleshoot", "decide"])
    .describe("検索意図の種類：know＝仕組み・意味を知りたい／compare＝比べたい／troubleshoot＝困りごとに対処したい／decide＝選びたい・決めたい"),
  titleHint: z.string().describe("題名の方向（全角 18〜34 字。主キーワードの言葉を自然に入れる。記号で飾らない。数字を入れない）"),
  angle: z.array(z.string()).describe("書く内容（見出しの候補・必ず触れる点）を 3〜6 個。1つ 40 字以内。事実シートの節にあること、または数値を伴わない広く知られた仕組みの説明だけ"),
  services: z.array(z.string()).describe("関連するサービスの slug を 1〜3 個（「サービス」の一覧から）。カテゴリの親ページがサービスページなら、そのサービスを先頭に"),
  areas: z.array(z.string()).describe("関係する地域ページの slug（0〜2 個。地域に限った話のときだけ。無ければ空の配列）"),
  works: z.array(z.string()).describe("本文で触れる当社の施工事例の slug（0〜2 個。「施工事例」の一覧から、題材に直接関係するものだけ。無ければ空の配列）"),
  facts: z.array(z.string()).describe("数値・決まりの根拠に使う事実シートの節の名前（0〜3 個。「facts に書ける節」の一覧の名前をそのまま）。数値を伴わない仕組みの説明なら空の配列"),
  factsUsed: z
    .array(z.string())
    .describe("題材の根拠にした事実シートの文を、facts の節か「会社」「施工事例」「設備の一般的な知識」の節から、一字一句そのまま抜き出したもの（1〜4 個。1つ 10〜80 字。言い換え・要約・つなぎ合わせをしない。行頭の「- 」は付けない）"),
});
export type Candidate = z.infer<typeof CandidateSchema>;
export const TopicsResponseSchema = z.object({ candidates: z.array(CandidateSchema) });

/* ------------------------------------------------------------------ */
/* 候補の検査                                                          */
/* ------------------------------------------------------------------ */
/** 検査に使う、すでにあるもの（ほかの合格した候補も、合格するたびに足す） */
export type TopicPool = {
  slugs: Set<string>;
  /** 正規化した検索語 → 担当（URL・題材） */
  keywords: Map<string, string>;
  intents: { text: string; owner: string }[];
  titles: { text: string; owner: string }[];
  perCluster: Map<string, number>;
};

export function buildPool(posts: Post[], auto: readonly Topic[], curated: readonly Topic[] = curatedTopics): TopicPool {
  const keywords = new Map<string, string>();
  const own = (k: string, owner: string) => {
    const n = normalizeKeyword(k);
    if (n && !keywords.has(n)) keywords.set(n, owner);
  };
  // 公開中のページ（固定ページ・施工事例・事例の一覧・記事の主と副・カテゴリ）。seo:audit の一覧と同じ
  for (const e of fullKeywordMap(posts)) for (const k of [e.primaryKeyword, ...e.secondaryKeywords]) own(k, e.url);
  for (const p of seoPages) for (const c of p.cedes ?? []) own(c.keyword, `${c.to}（${p.url} が譲った検索語）`);
  for (const t of curated) own(t.keyword, `題材 ${t.slug}`);
  for (const c of backlog) own(c.keyword, `候補「${c.keyword}」（backlog.ts）`);
  // まだ記事の無いカテゴリも、記事が入るとカテゴリのページがその語を担当する
  for (const c of blogClusters) own(categoryKeyword(c), `/blog/category/${c.id}`);
  for (const t of auto) own(t.keyword, `自動の題材 ${t.slug}`);
  return {
    slugs: new Set([...posts.map((p) => p.slug), ...curated.map((t) => t.slug), ...auto.map((t) => t.slug)]),
    keywords,
    intents: [
      ...posts.map((p) => ({ text: p.intent, owner: `記事 /blog/${p.slug}` })),
      ...curated.map((t) => ({ text: t.intent, owner: `題材 ${t.slug}` })),
      ...backlog.map((c) => ({ text: c.intent, owner: `候補「${c.keyword}」` })),
      ...auto.map((t) => ({ text: t.intent, owner: `自動の題材 ${t.slug}` })),
    ].filter((x) => x.text),
    titles: [
      ...posts.map((p) => ({ text: p.title, owner: `記事「${p.title}」` })),
      ...curated.map((t) => ({ text: t.titleHint, owner: `題材 ${t.slug}（${t.titleHint}）` })),
      ...auto.map((t) => ({ text: t.titleHint, owner: `自動の題材 ${t.slug}（${t.titleHint}）` })),
    ].filter((x) => x.text),
    perCluster: new Map(),
  };
}

/** 合格した候補を、同じ回のあとの候補の比べる先に足す（同じ主キーワード・近い題名を2つ足さない） */
export function addToPool(pool: TopicPool, t: AutoTopic) {
  pool.slugs.add(t.slug);
  pool.keywords.set(normalizeKeyword(t.keyword), `ほかの候補 ${t.slug}`);
  pool.intents.push({ text: t.intent, owner: `ほかの候補 ${t.slug}` });
  pool.titles.push({ text: t.titleHint, owner: `ほかの候補 ${t.slug}（${t.titleHint}）` });
  pool.perCluster.set(t.cluster, (pool.perCluster.get(t.cluster) ?? 0) + 1);
}

/** 公開済みの記事の題名どうしの近さ（Dice）の最大値と、そこから決めるしきい値 */
export function titleLimit(titles: string[]): { maxPair: number; limit: number; titles: number } {
  let maxPair = 0;
  for (let i = 0; i < titles.length; i++) for (let j = i + 1; j < titles.length; j++) maxPair = Math.max(maxPair, diceBigram(titles[i], titles[j]));
  const round = (x: number) => Math.round(x * 1000) / 1000;
  return { maxPair: round(maxPair), limit: round(Math.min(TITLE_CAP, maxPair + TITLE_MARGIN)), titles: titles.length };
}

/** facts に書ける節（「会社」などの、いつも使える節と、年度で変わる制度・価格の節を除く） */
export function allowedFactSections(sheet: FactSheet): string[] {
  return sheet.sections.map((s) => s.title).filter((t) => !BASE_SECTIONS.some((b) => t.startsWith(b)) && !isTimeBoundSection(t));
}

/** 抜き出しの照らし合わせ用（行頭の「- 」と空白を除く） */
const squash = (t: string) => t.replace(/^[ \t　]*[-・*][ \t　]*/gm, "").replace(/[\s　]+/g, "");

export type CheckContext = { sheet: FactSheet; titleLimit: number; allowedSections: string[]; now: string; today?: string; window?: { from: number; to: number } };

/** 候補を1つ検査する。合格なら題材（topic）、不合格なら理由（problems） */
export function checkCandidate(raw: unknown, ctx: CheckContext, pool: TopicPool): { topic?: AutoTopic; problems: string[] } {
  const parsed = CandidateSchema.safeParse(raw);
  if (!parsed.success) return { problems: [`形が正しくありません：${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".") || "（全体）"} ${i.message}`).join(" / ")}`] };
  const c = parsed.data;
  const p: string[] = [];

  const slug = c.slug.trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 8 || slug.length > 60) p.push(`slug の形が正しくありません（英小文字・数字・ハイフンで 8〜60 字：${slug}）`);
  if (pool.slugs.has(slug)) p.push(`slug がすでに使われています（${slug}）`);

  const cluster = getCluster(c.cluster.trim());
  if (!cluster) p.push(`カテゴリが一覧にありません（${c.cluster}）`);
  else if (EXCLUDED_CLUSTERS.has(cluster.id)) p.push(`補助金のカテゴリ（${cluster.id}）は自動では足しません（制度は年度で変わるため）`);

  const keyword = c.keyword.trim().replace(/[\s　]+/g, " ");
  const words = keyword.split(" ").filter(Boolean);
  if (words.length < 2 || words.length > 5 || keyword.length > 30) p.push(`主キーワードは 2〜5 語・30 字までにします（${keyword}）`);
  if (cluster && isHandedOverTopic(cluster.id, keyword)) p.push(`専門サイトが書く題材です（給湯器・エアコン・太陽光と蓄電池の一般的な話。data/specialty.ts）：${cluster.id}／${keyword}`);
  const owner = pool.keywords.get(normalizeKeyword(keyword));
  if (owner) p.push(`主キーワード「${keyword}」は、${owner} が担当しています（1検索意図＝1URL）`);

  // 季節：記事になりそうな時期に合わない季節の題材は落とす（季節に触れない題材はいつでも通る）
  if (ctx.today) {
    const se = topicSeason({ keyword, titleHint: c.titleHint });
    if (!fitsUseWindow(se.months, ctx.today, ctx.window)) {
      const ms = windowMonths(ctx.today, ctx.window);
      p.push(`季節が合いません（${se.words.join("・")}：${se.months.join("・")}月。この題材は${ms[0]}月〜${ms[ms.length - 1]}月ごろに記事になります）`);
    }
  }

  const intent = c.intent.trim();
  if (intent.length < 6 || intent.length > 60) p.push(`検索意図は 6〜60 字にします（${intent.length}字）`);
  const nearIntent = pool.intents.map((x) => ({ ...x, d: diceBigram(x.text, intent) })).sort((a, b) => b.d - a.d)[0];
  if (nearIntent && nearIntent.d >= INTENT_LIMIT) p.push(`検索意図が ${nearIntent.owner} と近すぎます（${nearIntent.d.toFixed(2)}）`);

  const title = c.titleHint.trim();
  if (title.length < 12 || title.length > 40) p.push(`題名の方向は 12〜40 字にします（${title.length}字）`);
  const nearTitle = pool.titles.map((x) => ({ ...x, d: diceBigram(x.text, title) })).sort((a, b) => b.d - a.d)[0];
  if (nearTitle && nearTitle.d >= ctx.titleLimit) p.push(`題名が ${nearTitle.owner} と近すぎます（${nearTitle.d.toFixed(3)}。しきい値 ${ctx.titleLimit}）`);

  const angle = c.angle.map((a) => a.trim()).filter(Boolean);
  if (angle.length < 3 || angle.length > 6) p.push(`書く内容（angle）は 3〜6 個にします（${angle.length}個）`);
  if (angle.some((a) => a.length > 80)) p.push("書く内容（angle）の1つが長すぎます（80字まで）");

  const text = [keyword, intent, title, ...angle].join("\n");
  for (const b of BANNED) {
    const m = b.re.exec(text);
    if (m) p.push(`使えない表現「${m[0].slice(0, 20)}」… ${b.why}`);
  }
  const tb = TIME_BOUND.exec(text);
  if (tb) p.push(`時期・価格・制度に縛られる語「${tb[0]}」があります（毎年読まれる、事実シートで書ける題材にする）`);
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]|！！|!!/u.test(text)) p.push("絵文字・重ねた記号は使わない");

  // サービス（親ページのサービスを先頭に）・施工事例・地域
  let svc = [...new Set(c.services.map((s) => s.trim()).filter(Boolean))];
  if (svc.length < 1 || svc.length > 3) p.push(`services は 1〜3 個にします（${svc.length}個）`);
  for (const s of svc) if (!getService(s)) p.push(`サービスが一覧にありません（${s}）`);
  const pillar = cluster?.pillar.href ?? "";
  if (pillar.startsWith("/service/")) {
    const main = svc.find((s) => {
      const x = getService(s);
      return x && servicePath(x) === pillar;
    });
    if (!main) p.push(`カテゴリの親ページのサービス（${pillar}）が services にありません`);
    else svc = [main, ...svc.filter((s) => s !== main)];
  }
  const first = svc[0] ?? "";
  if ([...BOILER_SERVICES, ...AIRCON_SERVICES].includes(first) || (SOLAR_SERVICES.includes(first) && !LOCAL_WORDS.test(keyword))) {
    p.push(`主なサービス（${first}）は、専門サイトが書く工事です`);
  }
  const wk = [...new Set(c.works.map((w) => w.trim()).filter(Boolean))];
  if (wk.length > 2) p.push(`works は 2 個までにします（${wk.length}個）`);
  for (const w of wk) if (!getWork(w)) p.push(`施工事例が一覧にありません（${w}）`);
  const ar = [...new Set(c.areas.map((a) => a.trim()).filter(Boolean))];
  if (ar.length > 2) p.push(`areas は 2 個までにします（${ar.length}個）`);
  for (const a of ar) if (!publishedAreas.some((x) => x.slug === a)) p.push(`地域ページが一覧にありません（${a}）`);

  // 事実：節の名前・数値・抜き出しの一致
  const facts = [...new Set(c.facts.map((f) => f.trim()).filter(Boolean))];
  if (facts.length > 3) p.push(`facts は 3 個までにします（${facts.length}個）`);
  const okFacts = facts.filter((f) => ctx.allowedSections.includes(f));
  for (const f of facts) if (!okFacts.includes(f)) p.push(`facts に書けない節です（事実シートに無いか、年度で変わる制度・価格の節：${f}）`);
  const unknown = unknownNumericTokens(text, ctx.sheet, okFacts);
  if (unknown.length) p.push(`題材の指示に、この題材で使える節に無い数値があります：${unknown.join("、")}`);
  const quotes = c.factsUsed.map((q) => q.trim()).filter(Boolean);
  if (quotes.length < 1 || quotes.length > 4) p.push(`factsUsed は 1〜4 個にします（${quotes.length}個）`);
  const corpus = squash(sectionsFor(ctx.sheet, [...BASE_SECTIONS, ...okFacts]).map((s) => s.body).join("\n"));
  for (const q of quotes) {
    const n = squash(q);
    if (n.length < 8) p.push(`factsUsed の文が短すぎます（「${q}」。8 字以上をそのまま抜き出す）`);
    else if (!corpus.includes(n)) p.push(`factsUsed の文が、事実シートの選んだ節にそのままありません（「${q.slice(0, 50)}」）`);
  }

  if (cluster && (pool.perCluster.get(cluster.id) ?? 0) >= MAX_PER_CLUSTER) p.push(`同じカテゴリ（${cluster.name}）の題材は、1回の補充で ${MAX_PER_CLUSTER} 個までにします`);

  if (p.length || !cluster) return { problems: p };
  return {
    problems: [],
    topic: {
      slug,
      cluster: cluster.id,
      keyword,
      intent,
      priority: "P2",
      titleHint: title,
      angle,
      services: svc,
      ...(ar.length ? { areas: ar } : {}),
      facts: okFacts,
      ...(wk.length ? { works: wk } : {}),
      source: "auto",
      createdAt: ctx.now,
      searchIntent: c.searchIntent,
      factsUsed: quotes,
    },
  };
}

/* ------------------------------------------------------------------ */
/* プロンプト                                                          */
/* ------------------------------------------------------------------ */
const SEASONS = ["冬", "冬", "春", "春", "春", "夏", "夏", "夏", "秋", "秋", "秋", "冬"];

export function topicsSystem(sheet: FactSheet, count: number, limit: number): Anthropic.TextBlockParam[] {
  const rules = `あなたは、${siteConfig.name}（神奈川県横浜市戸塚区を中心に、住宅設備の工事・リフォームを行う会社）の公式サイトで、コラムを担当する編集者です。これから書くコラムの「題材」の候補を考えます。記事は別の担当が、下の「事実シート」にある事実だけを使って書きます。

## 題材の決まり（このサイトの記事の決まりと同じ）
- 1題材＝1検索意図＝1主キーワード。自宅の設備や外まわりのことで困っている、または工事を考え始めた一般の方が、検索で持ってくる1つの具体的な疑問に答える題材にする。
- 「検索語の担当」「すでにある記事」「すでにある題材」「書く予定の候補」の一覧と、同じ疑問・同じ検索語・言い換えただけの題名を作らない（同じ検索語を2つのページで取り合わない）。サービスや地域の固定ページが答えている疑問も題材にしない。
- 年に縛られず、毎年読まれる題材にする（季節に触れる題材は、下の「今日」に書いた時期に合うものだけ）。価格・費用の金額や相場、日付、キャンペーン・セール・値引き、イベント、新製品、補助金・助成金などの制度（年度で変わる）は題材にしない。「何によって費用が変わるか」は題材にしてよい。
- 題材の指示（keyword・intent・titleHint・angle）に数字を書かない。
- angle は、事実シートの節に書いてあること、または数値を伴わない広く知られた仕組みの説明だけにする。事実シートに無い性能・寿命・効果・費用・法律の条件を前提にしない。
- 会社について前提にしてよいのは、事実シートの「会社」「施工事例」の節にあることだけ（施工の件数・創業年・保証の年数・資格・料金・対応の速さ・順位・お客様の声は書けない）。施工事例は、題材に直接関係するときだけ works に入れる。
- 次の工事は、同じ会社の専門サイトが書くので、このサイトの題材にしない。
  - 給湯器・エコキュート・エネファーム・ECO ONE・ハイブリッド給湯器（カテゴリ water-heater・ecocute・ene-farm・eco-one を使わない。主キーワードに「給湯」「エコキュート」「エコジョーズ」「エネファーム」「エコワン」の語を入れない。services の先頭にもしない）
  - エアコン・空調（カテゴリ air-conditioner を使わない。主キーワードに「エアコン」「空調」を入れるのは、外壁・屋根・塗装・リフォーム・足場とまとめて扱う題材だけ）
  - 太陽光発電・蓄電池の一般的な話（カテゴリ solar・storage-battery は、主キーワードに「横浜」「神奈川」「戸塚」のどれかを含む、地域に限った題材だけ）
- 補助金のカテゴリ（subsidy）は使わない。
- 使わない言葉：徹底解説／解説します／ご紹介していきます／見ていきましょう／いかがでしたか／ぜひ／と言えるでしょう／この記事では／圧倒的／業界最安／最安値／No.1／満足度／実績多数。絵文字と「！！」も使わない。
- カテゴリが偏らないようにする（同じカテゴリは ${MAX_PER_CLUSTER} 個まで）。トイレ・キッチン・レンジフード・外壁塗装・屋根塗装・リフォーム・解体・造園・その他の設備・横浜市・戸塚区のどれにも、まだ書いていない具体的な疑問がある。

## 出す形
- candidates に ${count} 個。
- slug：英小文字・数字・ハイフンだけで 3〜6 語。一覧にある slug と重ねない。
- facts：数値や決まりの根拠に使う節の名前（「facts に書ける節」の一覧の名前のとおり）。
- factsUsed：題材の根拠にした事実シートの文を、一字一句そのまま抜き出す。
- 機械の検査で、次に当たる候補は捨てる：slug・カテゴリ・サービス・施工事例・地域が一覧に無い／主キーワードが一覧の検索語と同じ／検索意図が一覧と近い／題名の方向が一覧の題名と近い（2文字の組の重なり ${limit} 以上）／使わない言葉・時期や価格の語・数字／factsUsed が事実シートの文と1字でも違う。`;
  return [
    { type: "text", text: rules },
    { type: "text", text: `## 事実シート\n\n${sheet.raw}`, cache_control: { type: "ephemeral" } },
  ];
}

export function topicsUser(input: {
  posts: Post[];
  auto: readonly Topic[];
  curated: readonly Topic[];
  today: string;
  count: number;
  allowedSections: string[];
  recentFailed: string[];
  /** 今日作る題材が記事になりそうな日数の範囲（使える題材の数 × 1日1本） */
  window?: { from: number; to: number };
  rejectedBefore: { keyword?: string; titleHint?: string; problems: string[] }[];
}): string {
  const { posts, auto, curated, today } = input;
  const month = Number(today.slice(5, 7)) || 1;
  const fixedLines = seoPages.map((p) => `- ${p.url}：${[p.primaryKeyword, ...p.secondaryKeywords].join("、")}`);
  const ceded = seoPages.flatMap((p) => (p.cedes ?? []).map((c) => c.keyword));
  const topicLine = (t: Topic) => `- ${t.slug} … ${t.keyword} … ${t.titleHint}`;
  const failed = input.recentFailed.map((slug) => {
    const t = curated.find((x) => x.slug === slug) ?? auto.find((x) => x.slug === slug);
    return `- ${slug}${t ? ` … ${t.keyword} … ${t.titleHint}` : ""}`;
  });
  return [
    `## 今日（日本時間）`,
    `${today}（${SEASONS[month - 1]}）。${seasonPromptLine(today, input.window)}`,
    ``,
    `## カテゴリ（id … 名前 … 親ページ）`,
    ...blogClusters.map((c) => `- ${c.id} … ${c.name} … ${c.pillar.href}（${c.pillar.label}）${clusterNote(c.id)}`),
    ``,
    `## サービス（slug … 名前 … ページ）`,
    ...services.map((s) => `- ${s.slug} … ${s.name} … ${servicePath(s)}`),
    ``,
    `## 施工事例（slug … 題名 … サービス）`,
    ...works.map((w) => `- ${w.slug} … ${w.title} … ${w.services.join("・")}`),
    ``,
    `## 地域ページ（slug … 名前）`,
    ...publishedAreas.map((a) => `- ${a.slug} … ${a.name}`),
    ``,
    `## facts に書ける節（事実シートの節の名前）`,
    ...input.allowedSections.map((t) => `- ${t}`),
    ``,
    `## 検索語の担当（固定ページ。この語を主キーワードにしない）`,
    ...fixedLines,
    ceded.length ? `- ほかのサイト・ページに譲った語：${ceded.join("、")}` : undefined,
    ``,
    `## すでにある記事（slug … 題名 … 主キーワード）`,
    ...posts.map((p) => `- ${p.slug} … ${p.title} … ${p.keywords[0] ?? ""}`),
    ``,
    `## すでにある題材（slug … 主キーワード … 題名の方向。人が決めたもの・自動で足したもの）`,
    ...curated.map(topicLine),
    ...auto.map(topicLine),
    ``,
    `## 書く予定の候補の検索語（主キーワードにしない）`,
    backlog.map((c) => c.keyword).join("／"),
    ``,
    `## 最近、基準を満たさず書けなかった題材（同じ方向の題材は避ける）`,
    ...(failed.length ? failed : ["（ありません）"]),
    ...(input.rejectedBefore.length
      ? [``, `## 前の呼び出しで捨てた候補と理由（同じ理由で捨てられないようにする）`, ...input.rejectedBefore.slice(0, 20).map((r) => `- ${r.keyword ?? ""}／${r.titleHint ?? ""} … ${r.problems.slice(0, 2).join("／")}`)]
      : []),
    ``,
    `上の決まりで、題材の候補を ${input.count} 個出してください。`,
  ]
    .filter((line) => line !== undefined)
    .join("\n");
}

/** カテゴリの一覧に添える注意（自動の題材に使えるか） */
function clusterNote(id: string): string {
  if (EXCLUDED_CLUSTERS.has(id)) return " ※使わない（制度は年度で変わる）";
  if (isHandedOverTopic(id, "横浜")) return " ※使わない（専門サイトが書く）";
  if (isHandedOverTopic(id, "")) return " ※主キーワードに横浜・神奈川・戸塚を含む、地域に限った題材だけ";
  return "";
}

/* ------------------------------------------------------------------ */
/* 補充                                                                */
/* ------------------------------------------------------------------ */
/** 題材の補充の鍵（lib/blog-generator/daily.ts の BlobPostStore が持つ） */
export interface TopicsStore {
  readonly ops: BlobOps;
  acquireTopicsLock(): Promise<{ ok: true; ref: string } | { ok: false; reason: string }>;
  release(ref: string): Promise<void>;
}

/** 候補を出させる呼び出し（試験では API の代わりの関数を渡す）。retry は、出力が上限で切れたあとの、候補を半分にしたやり直し */
export type TopicsAsk = (req: { system: Anthropic.TextBlockParam[]; user: string; call: number; count: number; retry?: boolean }) => Promise<unknown>;

export type TopicsRun = {
  status: TopicsRunStatus;
  reason: string;
  trigger: "cron" | "post-run";
  /** 補充の前後の、使える題材の数 */
  before: number;
  after: number;
  threshold: number;
  calls: number;
  accepted: { slug: string; cluster: string; keyword: string; titleHint: string; searchIntent: string; facts: string[]; factsUsed: string[] }[];
  rejected: { slug?: string; keyword?: string; titleHint?: string; problems: string[] }[];
  titleLimit?: { maxPair: number; limit: number; titles: number };
  model: string;
  /** Haiku 5.5 が依頼を受け付けず、安全網のモデル（claude-sonnet-5-5）でやり直した記録 */
  modelFallback?: ModelFallback;
  /** API の利用上限で止めた（やり直さない・次の呼び出しもしない。記事を書く回も、そこで止める） */
  usageLimit?: boolean;
  /** 役割ごとの使った量と費用（題材＝Haiku 5.5。安全網が動いたら「claude-haiku-5-5+claude-sonnet-5-5」） */
  roles: Partial<Record<"topics", RoleUsage>>;
  /** 出力が上限（max_tokens）で切れて、候補の数を半分にしてやり直した（前 → 後の数） */
  halved?: { from: number; to: number };
  usage: CallRecord[];
  cost: number;
  seconds: number;
  log: string[];
  /** 補充のあとの、自動で足した題材の全部（記録には出さない） */
  topics: AutoTopic[];
};

/** 記録に残す形（題材の全部は除く） */
export function topicsRecord(r: TopicsRun) {
  const { topics: _topics, ...rest } = r;
  void _topics;
  return rest;
}

/**
 * 使える題材が threshold より少なければ、候補を出させて検査し、合格したものを Blob に足す。
 * API の呼び出しは maxCalls 回まで（足りた時点で止める。出力が上限で切れたときの、候補を半分にしたやり直しの1回は別）。
 * 新しい呼び出しは、時間の枠（budgetMs）に収まる見込みのときだけ始める。鍵は、どの結果でも消す
 */
export async function replenishTopics(opts: {
  store: TopicsStore;
  posts: Post[];
  today: string;
  trigger: "cron" | "post-run";
  maxCalls: number;
  threshold?: number;
  ask?: TopicsAsk;
  deadline?: number;
  /** 新しい呼び出しを始めてよい時間の枠（補充を始めてから。既定 TOPICS_BUDGET_MS） */
  budgetMs?: number;
  /** 試験用：API の代わり（偽の fetch を持つ Anthropic。依頼の形と、応答の読み方を確かめる） */
  client?: Anthropic;
  curated?: readonly Topic[];
  avoid?: ReadonlySet<string>;
}): Promise<TopicsRun> {
  const started = Date.now();
  const threshold = opts.threshold ?? TOPICS_THRESHOLD;
  const budget = opts.budgetMs ?? TOPICS_BUDGET_MS;
  const curated = opts.curated ?? curatedTopics;
  const session = new Session(opts.deadline, undefined, opts.client);
  const log: string[] = [];
  const note = (line: string) => {
    log.push(line);
    console.log(line);
  };
  let auto = await readAutoTopics(opts.store.ops);
  const countNow = () => availableTopics(opts.posts, { auto, curated, avoid: opts.avoid, today: opts.today }).length;
  const before = countNow();
  const accepted: AutoTopic[] = [];
  const rejected: TopicsRun["rejected"] = [];
  let calls = 0;
  let limits: TopicsRun["titleLimit"];
  let halved: TopicsRun["halved"];
  let usageLimit = false;
  const finish = (status: TopicsRunStatus, reason: string): TopicsRun => {
    note(reason);
    return {
      status,
      reason,
      trigger: opts.trigger,
      before,
      after: countNow(),
      threshold,
      calls,
      accepted: accepted.map((t) => ({ slug: t.slug, cluster: t.cluster, keyword: t.keyword, titleHint: t.titleHint, searchIntent: t.searchIntent, facts: t.facts, factsUsed: t.factsUsed })),
      rejected,
      titleLimit: limits,
      model: TOPICS_MODEL,
      modelFallback: session.modelFallback,
      ...(usageLimit ? { usageLimit } : {}),
      roles: usageByRole(session.calls),
      halved,
      usage: session.calls,
      cost: Math.round(session.cost * 10000) / 10000,
      seconds: Math.round((Date.now() - started) / 1000),
      log,
      topics: auto,
    };
  };

  if (before >= threshold) return finish("skipped", `使える題材が ${before} 件あります（${threshold} 件以上）。補充しません（API は呼びません）`);
  if (!opts.ask && !opts.client && !process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    return finish("failed", "ANTHROPIC_API_KEY が Vercel の環境変数にないため、題材を補充できませんでした");
  }
  const lock = await opts.store.acquireTopicsLock();
  if (!lock.ok) return finish("skipped", `題材の補充を見送りました：${lock.reason}`);
  try {
    // 鍵を取る間に、ほかの実行が足していた場合
    auto = await readAutoTopics(opts.store.ops);
    if (countNow() >= threshold) return finish("skipped", `使える題材が ${countNow()} 件になっていました（ほかの実行が補充済み）。補充しません`);

    const sheet = loadFactSheet();
    limits = titleLimit(opts.posts.map((p) => p.title));
    const ctx: CheckContext = { sheet, titleLimit: limits.limit, allowedSections: allowedFactSections(sheet), now: new Date().toISOString(), today: opts.today, window: { from: before, to: before + 45 } };
    const pool = buildPool(opts.posts, auto, curated);
    const recentFailed = await recentFailedTopics(opts.store.ops, opts.today).catch(() => []);
    note(`題材の補充：使える題材 ${before} 件（${threshold} 件未満）。題名の近さのしきい値 ${limits.limit}（公開済みの記事 ${limits.titles} 本の題名どうしの最大 ${limits.maxPair}＋${TITLE_MARGIN}、上限 ${TITLE_CAP}）`);
    const ask: TopicsAsk =
      opts.ask ??
      ((req) =>
        session.json({
          model: TOPICS_MODEL,
          previous: TOPICS_FALLBACK_MODEL,
          role: "topics",
          system: req.system,
          user: req.user,
          schema: TopicsResponseSchema,
          effort: "medium",
          label: `題材の補充（${req.call}回目${req.retry ? "・候補を半分にしたやり直し" : ""}）`,
          kind: "write",
        }));
    const errors: string[] = [];
    // 時間の見込み：これまでの呼び出しの、候補1個あたりのいちばん長い時間 × 候補の数 × 1.2 ＋ 15 秒（最初の1回は必ず呼ぶ）
    let msPerCandidate = 0;
    const expected = (count: number) => 1.2 * msPerCandidate * count + 15_000;
    const fits = (count: number) => !msPerCandidate || Date.now() - started + expected(count) <= budget;
    const sec = (ms: number) => Math.round(ms / 1000);

    for (let call = 1; call <= opts.maxCalls; call++) {
      const need = threshold - countNow();
      if (need <= 0) break;
      const full = Math.min(20, Math.max(12, need + 6));
      let count = halved ? Math.ceil(full / 2) : full;
      let retry = false;
      let cut = "";
      let raw: unknown;
      let stop = false;
      for (;;) {
        if (!fits(count)) {
          const why = `${call}回目${retry ? "の、候補を半分にしたやり直し" : ""}は呼びません（経過 ${sec(Date.now() - started)} 秒＋見込み ${sec(expected(count))} 秒が、時間の枠 ${sec(budget)} 秒を超えるため）`;
          if (retry) errors.push(`${cut}／${why}`);
          note(`  ${why}`);
          stop = true;
          break;
        }
        const t0 = Date.now();
        calls += 1;
        try {
          raw = await ask({
            system: topicsSystem(sheet, count, limits.limit),
            user: topicsUser({ posts: opts.posts, auto, curated, today: opts.today, count, allowedSections: ctx.allowedSections, recentFailed, window: ctx.window, rejectedBefore: rejected }),
            call,
            count,
            retry,
          });
          msPerCandidate = Math.max(msPerCandidate, (Date.now() - t0) / count);
          break;
        } catch (e) {
          msPerCandidate = Math.max(msPerCandidate, (Date.now() - t0) / count);
          const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
          // API の利用上限：やり直さず、次の呼び出しもしない（その回を止める）
          if (e instanceof UsageLimitStop) {
            usageLimit = true;
            errors.push(msg);
            note(`  ${call}回目：API の利用上限に達したため、題材の補充を止めます（api-usage-limit）`);
            stop = true;
            break;
          }
          // 出力が上限（max_tokens）で切れた：その実行で1回だけ、候補の数を半分にしてやり直す（切れた候補は使わない）
          if (!halved && e instanceof StopError && e.kind === "max_tokens") {
            halved = { from: count, to: Math.ceil(count / 2) };
            note(`  ${call}回目：出力が上限（max_tokens）で切れたため、候補の数を ${halved.from} → ${halved.to} 個に減らして、1回だけやり直します`);
            count = halved.to;
            retry = true;
            cut = msg;
            continue;
          }
          errors.push(msg);
          note(`  ${call}回目${retry ? "（候補を半分にしたやり直し）" : ""}の呼び出しに失敗しました：${msg}`);
          stop = true;
          break;
        }
      }
      if (stop) break;
      const list = Array.isArray((raw as { candidates?: unknown } | null)?.candidates) ? (raw as { candidates: unknown[] }).candidates : [];
      if (!list.length) note(`  ${call}回目：候補を受け取れませんでした`);
      const fresh: AutoTopic[] = [];
      for (const item of list) {
        const r = checkCandidate(item, ctx, pool);
        if (r.topic) {
          fresh.push(r.topic);
          addToPool(pool, r.topic);
        } else {
          const x = (item ?? {}) as { slug?: unknown; keyword?: unknown; titleHint?: unknown };
          rejected.push({
            slug: typeof x.slug === "string" ? x.slug : undefined,
            keyword: typeof x.keyword === "string" ? x.keyword : undefined,
            titleHint: typeof x.titleHint === "string" ? x.titleHint : undefined,
            problems: r.problems,
          });
        }
      }
      note(`  ${call}回目：候補 ${list.length} 件 → 合格 ${fresh.length} 件・不合格 ${list.length - fresh.length} 件`);
      if (fresh.length) {
        auto = await appendAutoTopics(opts.store.ops, fresh);
        accepted.push(...fresh);
      }
    }

    if (usageLimit && !accepted.length) return finish("failed", `api-usage-limit：API の利用上限に達したため、題材を補充できませんでした（${errors.join(" / ")}）`);
    if (accepted.length) return finish("added", `題材を ${accepted.length} 件足しました（使える題材 ${before} → ${countNow()} 件）${errors.length ? `。途中の誤り：${errors.join(" / ")}` : ""}`);
    return finish("failed", errors.length ? `題材を補充できませんでした：${errors.join(" / ")}` : `題材を補充できませんでした（候補 ${rejected.length} 件がすべて検査で不合格）`);
  } catch (e) {
    return finish(accepted.length ? "added" : "failed", `題材の補充で誤りが起きました（足した題材 ${accepted.length} 件）：${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`);
  } finally {
    await opts.store.release(lock.ref);
  }
}
