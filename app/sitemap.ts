import type { MetadataRoute } from "next";
import { unstable_cache } from "next/cache";
import { getAllPosts } from "@/lib/blog";
import { BLOB_TAG } from "@/lib/blog-blob";
import { allRoutes } from "@/lib/routes";
import { SITE_URL } from "@/lib/seo";

/**
 * sitemap.xml（ページの一覧は lib/routes.ts から自動で作る）。
 * 本番 URL が決まっていないあいだ（公開前・プレビュー・手元のビルド）は、空のサイトマップを返す。
 * まだ存在しない本番 URL を検索エンジンに知らせないため。
 *
 * コラムは Git と Vercel Blob の記事を合わせた一覧。Vercel の Next.js 16 のビルドは、事前に作った /sitemap.xml を
 * ただのファイルにしてしまい、revalidate も revalidateTag も効かない（次のデプロイまで、毎日の自動投稿の記事が載らない）。
 * そこで要求のたびに関数で返し（force-dynamic）、中身は unstable_cache で持つ（タグ BLOB_TAG：自動投稿の公開で捨てる。1時間ごとにも作り直す）。
 * キーにデプロイの ID を入れて、新しいデプロイが前のデプロイの写しを返さないようにする。
 */
export const dynamic = "force-dynamic";

async function build(): Promise<MetadataRoute.Sitemap> {
  if (!SITE_URL) return [];
  return allRoutes(await getAllPosts())
    .filter((r) => r.index)
    .map((r) => ({
      url: `${SITE_URL}${r.path === "/" ? "" : r.path}`,
      lastModified: r.lastModified,
      changeFrequency: r.changeFrequency,
      priority: r.priority,
    }));
}

const cachedSitemap = unstable_cache(build, ["yokoju-sitemap-v1", process.env.VERCEL_DEPLOYMENT_ID ?? "local"], { tags: [BLOB_TAG], revalidate: 3600 });

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return cachedSitemap();
}
