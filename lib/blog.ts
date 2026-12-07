import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { unstable_cache } from "next/cache";
import { cache as reactCache } from "react";
import { postFrontmatterSchema, type PostFrontmatter } from "@/lib/blog-schema";
import { blogClusters, getCluster, type BlogCluster } from "@/lib/blog-clusters";
import { BLOB_TAG, POSTS_PREFIX, isBlobConfigured, mapLimit, slugFromPath, vercelBlobOps, type BlobEntry } from "@/lib/blog-blob";
import { getService, servicePath } from "@/data/services";
import { hasImage, type ImageKey } from "@/lib/images";

/**
 * コラム記事の読み込み（サーバー専用）。記事は前付け（frontmatter）つきの Markdown で、置き場所は2つ。
 *   - content/blog/*.md（Git）… 手書きの記事と、2026-12-05 までの自動投稿（GitHub Actions が足してコミットしていた）
 *   - Vercel Blob（lib/blog-blob.ts）… 2026-12-07 からの毎日の自動投稿（Vercel Cron → app/api/cron/daily-post）。同じ形の Markdown
 * サイトの表示（ページ・sitemap・RSS）は getAllPosts（両方を合わせた一覧・非同期）を使い、絞り込みの関数（getPostsBy… など）に
 * その一覧を渡す。手元の検査のスクリプトは getLocalPosts（Git だけ・同期）でもよい。
 *
 * frontmatter が検査に通らない Git の記事があると、ビルドを失敗させる（壊れた記事を公開しないため）。
 * Blob の記事は、保存の前にサイトと同じ読み方（parsePost）で読めることを確かめてから置く。読めない記事があれば、その1本だけ外す。
 */
export const BLOG_DIR = path.join(process.cwd(), "content", "blog");
export const POSTS_PER_PAGE = 12;
/** カテゴリ別の一覧を検索結果に出すのに必要な記事数（これ未満は noindex） */
export const MIN_POSTS_TO_INDEX = 3;

export type Post = PostFrontmatter & {
  body: string;
  cluster: BlogCluster;
  /** 記事の冒頭と一覧に出す写真（frontmatter の cover か、カテゴリの写真） */
  photo: { image: ImageKey; alt: string };
  /** 本文の文字数（空白・記号を除く目安） */
  length: number;
  headings: { level: 2 | 3; text: string; id: string }[];
};

/** 見出しの文字列から、ページ内リンク用の id を作る */
export function headingId(text: string): string {
  return (
    text
      .trim()
      .toLowerCase()
      .replace(/[\s　]+/g, "-")
      .replace(/[^\p{L}\p{N}-]/gu, "")
      .slice(0, 60) || "section"
  );
}

function extractHeadings(body: string): Post["headings"] {
  const out: Post["headings"] = [];
  const seen = new Map<string, number>();
  let inCode = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^```/.test(line)) inCode = !inCode;
    if (inCode) continue;
    const m = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const text = m[2].replace(/[*_`]/g, "");
    let id = headingId(text);
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    if (n > 0) id = `${id}-${n + 1}`;
    out.push({ level: m[1].length as 2 | 3, text, id });
  }
  return out;
}

/** Markdown の記号を除いた本文の文字数 */
export function bodyLength(body: string): number {
  return body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`|\-]/g, "")
    .replace(/\s+/g, "").length;
}

/** 地域のカテゴリ（写真が地域の風景になっているもの） */
const AREA_CLUSTER_IDS = ["yokohama", "totsuka"];

/**
 * 記事の写真を決める。
 * 1. frontmatter の cover（当社の現場の写真など、記事ごとに指定したもの）
 * 2. 地域のカテゴリの記事は、地域の風景ではなく、扱っている工事（relatedServices の先頭）の写真
 * 3. カテゴリの写真
 */
function photoOf(fm: PostFrontmatter, cluster: BlogCluster, file: string): Post["photo"] {
  if (fm.cover) {
    if (!hasImage(fm.cover)) throw new Error(`[blog] ${file}: cover の画像 ${fm.cover} がありません`);
    return { image: fm.cover, alt: fm.coverAlt ?? cluster.imageAlt };
  }
  if (AREA_CLUSTER_IDS.includes(cluster.id)) {
    const byService = blogClusters.find((c) => c.pillar.href === servicePath(fm.relatedServices[0]));
    if (byService) return { image: byService.image, alt: byService.imageAlt };
  }
  return { image: cluster.image, alt: cluster.imageAlt };
}

/** 日本時間の今日（YYYY-MM-DD） */
function todayJst(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/**
 * 記事の Markdown（前付けつき）を、記事の形にする。content/blog のファイルと Vercel Blob の記事で同じ読み方。
 * 形の誤り（frontmatter・ファイル名と slug・カテゴリ・cover の画像）があれば例外にする。
 */
export function parsePost(raw: string, file: string): Post {
  const { data, content } = matter(raw);
  const parsed = postFrontmatterSchema.safeParse(data);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" / ");
    throw new Error(`[blog] ${file} の frontmatter が正しくありません → ${detail}`);
  }
  const fm = parsed.data;
  if (`${fm.slug}.md` !== file) throw new Error(`[blog] ${file}: ファイル名と slug（${fm.slug}）が一致していません`);
  const cluster = getCluster(fm.category);
  if (!cluster) throw new Error(`[blog] ${file}: カテゴリ ${fm.category} がありません`);
  const body = content.trim();
  return { ...fm, body, cluster, photo: photoOf(fm, cluster, file), length: bodyLength(body), headings: extractHeadings(body) };
}

/** 新しい順。同じ日は slug 順で固定する */
const byNewest = (a: Post, b: Post) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug);

let cache: Post[] | null = null;

/**
 * content/blog（Git）の記事（新しい順。今日より先の日付の記事＝予約投稿は含めない）。同期で読める（スクリプト・検査用）。
 * サイトの表示は、Vercel Blob の自動投稿も合わせた getAllPosts を使う。dir は試験用
 */
export function getLocalPosts(dir: string = BLOG_DIR): Post[] {
  const own = dir === BLOG_DIR;
  if (own && cache && process.env.NODE_ENV === "production") return cache;
  // 本番のフォルダは、パスを書き下して読む（ビルドの解析が content/blog だけを関数に同梱できるように。
  // 変数のパスだと「プロジェクト全体を同梱」になる）。試験のフォルダ（dir を渡したとき）は解析の対象から外す
  const exists = own ? fs.existsSync(path.join(process.cwd(), "content", "blog")) : fs.existsSync(/*turbopackIgnore: true*/ dir);
  if (!exists) {
    // 本番の描き直し（ISR）・Cron でフォルダが見つからないのは、記事のファイルの同梱の失敗（next.config.ts の outputFileTracingIncludes）。
    // 空の一覧で描き直すと記事が黙って消えるので、例外にして前のページを出しつづけてもらう
    if (own && process.env.VERCEL && process.env.NEXT_PHASE !== "phase-production-build") {
      throw new Error("[blog] content/blog が見つかりません（記事のファイルが関数に同梱されていない可能性）");
    }
    return [];
  }
  const names = own ? fs.readdirSync(path.join(process.cwd(), "content", "blog")) : fs.readdirSync(/*turbopackIgnore: true*/ dir);
  const files = names.filter((f) => f.endsWith(".md") && !f.startsWith("_"));
  const read = (file: string) =>
    own ? fs.readFileSync(path.join(process.cwd(), "content", "blog", file), "utf8") : fs.readFileSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ dir, file), "utf8");
  const posts = files.map((file) => parsePost(read(file), file));
  posts.sort(byNewest);
  const today = todayJst();
  const out = posts.filter((p) => p.publishedAt <= today);
  if (own) cache = out;
  return out;
}

/**
 * Vercel Blob の記事（blog/posts/<日付>/<slug>.md）を記事の形にする。読めない記事（前付けの欠けなど）は、その1本だけ外して記録に残す
 * （Git の記事と違い、ビルドで止められないため。一覧全体は止めない）。read は、ページからは Next.js のキャッシュで包んだもの、Cron からはそのまま
 */
export async function readBlobPosts(entries: BlobEntry[], read: (e: BlobEntry) => Promise<string | null>): Promise<Post[]> {
  const files = entries.filter((e) => e.pathname.startsWith(POSTS_PREFIX) && e.pathname.endsWith(".md"));
  const texts = await mapLimit(files, 8, read);
  const posts: Post[] = [];
  files.forEach((e, k) => {
    const raw = texts[k];
    if (raw === null) return; // 一覧と読み出しの間に消された
    try {
      posts.push(parsePost(raw, `${slugFromPath(e.pathname)}.md`));
    } catch (err) {
      console.error(`[blog] Vercel Blob の記事を読めませんでした（${e.pathname}）`, err);
    }
  });
  return posts;
}

/**
 * Git の記事と Blob の記事を1つの一覧にする（新しい順。今日より先の日付は含めない）。
 * 同じ slug が両方（または Blob に2つ）あるときは、updatedAt の新しい方を出す。同じ日なら Git を優先する
 * （見直し＝リライトした記事は、Blob のその日のフォルダに同じ slug で置かれる。Blob の記事を content/blog に移したときは二重にならない）
 */
export function mergePosts(fromGit: Post[], fromBlob: Post[], today: string = todayJst()): Post[] {
  const bySlug = new Map<string, Post>(fromGit.map((p) => [p.slug, p]));
  for (const p of [...fromBlob].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))) {
    const cur = bySlug.get(p.slug);
    if (!cur || p.updatedAt > cur.updatedAt) bySlug.set(p.slug, p);
  }
  return [...bySlug.values()].filter((p) => p.publishedAt <= today).sort(byNewest);
}

/**
 * Vercel Blob の自動投稿（2026-12-07 から）。Next.js のキャッシュで包む：
 * - 一覧はタグ BLOB_TAG・1時間。Cron が公開したら revalidateTag(BLOB_TAG) ですぐ捨てる（app/api/cron/daily-post）
 * - 本文は pathname と ETag を鍵に持ちつづける（記事は上書きしない。変われば ETag が変わる＝別の鍵）
 */
const cachedBlobList = unstable_cache(async (): Promise<BlobEntry[]> => vercelBlobOps().list(POSTS_PREFIX), ["yokoju-blob-list-v1"], { tags: [BLOB_TAG], revalidate: 3600 });
const cachedBlobText = unstable_cache(
  async (pathname: string, etag: string): Promise<string | null> => {
    void etag; // 鍵にだけ使う
    return vercelBlobOps().read(pathname);
  },
  ["yokoju-blob-text-v1"],
);

async function blobPosts(): Promise<Post[]> {
  if (!isBlobConfigured()) return [];
  try {
    return await readBlobPosts(await cachedBlobList(), (e) => cachedBlobText(e.pathname, e.etag));
  } catch (e) {
    // Next.js の外（tsx のスクリプト・試験）では unstable_cache が使えない → そのまま読む
    if (String(e).includes("incrementalCache missing")) {
      const ops = vercelBlobOps();
      return readBlobPosts(await ops.list(POSTS_PREFIX), (x) => ops.read(x.pathname));
    }
    // 読めないときは投げる：実行時は ISR が前のページを出しつづけ、ビルド時は公開が止まる（前の本番がそのまま）。
    // 「記事が消えた一覧」を作って配らないため
    console.error("[blog] Vercel Blob の記事を読めませんでした", e);
    throw e;
  }
}

/**
 * 公開中の記事（新しい順）。ページ・sitemap・RSS はここだけを使い、下の絞り込みの関数に渡す。
 * content/blog（手書きの記事と 12/5 までの自動投稿）＋ Vercel Blob（12/7 からの自動投稿・見直し）。1回の描画の中では1回だけ読む（react の cache）
 */
export const getAllPosts = reactCache(async (): Promise<Post[]> => mergePosts(getLocalPosts(), await blobPosts()));

export function getPost(all: Post[], slug: string): Post | undefined {
  return all.find((p) => p.slug === slug);
}

export function getPostsByCluster(all: Post[], id: string): Post[] {
  return all.filter((p) => p.category === id);
}

/** 複数のカテゴリにまたがる関連記事（サービスページの「関連コラム」用）。先に挙げたカテゴリを優先 */
export function getPostsByClusters(all: Post[], ids: string[], limit = 4): Post[] {
  const out: Post[] = [];
  for (const id of ids) {
    for (const p of all) {
      if (p.category === id && !out.includes(p)) out.push(p);
    }
  }
  return out.slice(0, limit);
}

/** そのサービスを relatedServices に挙げている記事 */
export function getPostsByService(all: Post[], serviceSlug: string, limit = 4): Post[] {
  return all.filter((p) => p.relatedServices.includes(serviceSlug)).slice(0, limit);
}

/**
 * 施工事例のページの下に出す記事。
 * 1. 事例のデータで指定した記事　2. 本文からその事例へリンクしている記事・その事例の写真を冒頭に使っている記事
 * 3. 同じサービスを扱う記事　の順に選ぶ。
 */
export function getPostsForWork(all: Post[], work: { slug: string; services: string[]; relatedArticles?: string[]; imageKeys: string[] }, limit = 3): Post[] {
  const picked: Post[] = [];
  const add = (p?: Post) => {
    if (p && !picked.includes(p) && picked.length < limit) picked.push(p);
  };
  (work.relatedArticles ?? []).forEach((slug) => add(all.find((p) => p.slug === slug)));
  all.filter((p) => p.body.includes(`(/works/${work.slug})`) || (p.cover !== undefined && work.imageKeys.includes(p.cover))).forEach(add);
  // 同じサービスの記事。記事の「主なサービス」（relatedServices の先頭）が一致するものだけ
  // （2番目以降まで見ると、カップボードの事例にトイレの記事、のように、関係の薄い記事が出る）
  for (const s of work.services) all.filter((p) => p.relatedServices[0] === s).forEach(add);
  return picked;
}

export function getPostsByArea(all: Post[], areaSlug: string, limit = 4): Post[] {
  return all.filter((p) => p.relatedAreas.includes(areaSlug) || p.category === areaSlug).slice(0, limit);
}

/**
 * 記事の下に出す関連記事。指定があればそれを、足りなければ 同じカテゴリ → 同じサービス →
 * 主なサービスの「関連するサービス」を扱う記事 の順に補う（記事どうしを2本以上つなぐため）。
 */
export function getRelatedPosts(all: Post[], post: Post, limit = 3): Post[] {
  const others = all.filter((p) => p.slug !== post.slug);
  const picked: Post[] = [];
  const add = (p?: Post) => {
    if (p && !picked.includes(p) && picked.length < limit) picked.push(p);
  };
  post.relatedArticles.forEach((slug) => add(others.find((p) => p.slug === slug)));
  others.filter((p) => p.category === post.category).forEach(add);
  others.filter((p) => p.relatedServices.some((s) => post.relatedServices.includes(s))).forEach(add);
  const neighbors = getService(post.relatedServices[0] ?? "")?.related ?? [];
  others.filter((p) => neighbors.includes(p.relatedServices[0])).forEach(add);
  return picked;
}

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / POSTS_PER_PAGE));
}

export function paginate<T>(items: T[], page: number): T[] {
  return items.slice((page - 1) * POSTS_PER_PAGE, page * POSTS_PER_PAGE);
}

/** 記事が1本以上あるカテゴリ（一覧のタブ・サイトマップ用） */
export function activeClusters(all: Post[]): { cluster: BlogCluster; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of all) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return [...counts.entries()]
    .map(([id, count]) => ({ cluster: getCluster(id)!, count }))
    .sort((a, b) => b.count - a.count || a.cluster.name.localeCompare(b.cluster.name, "ja"));
}
