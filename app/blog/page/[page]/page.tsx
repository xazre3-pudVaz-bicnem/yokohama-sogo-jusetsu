import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogIndexView } from "@/components/blog/BlogIndexView";
import { getAllPosts, pageCount } from "@/lib/blog";
import { buildMetadata } from "@/lib/seo";

/**
 * 住宅設備コラム（一覧の2ページ目以降）。1ページ目は /blog
 * 記事は Git と Vercel Blob を合わせた一覧。ビルドの後に記事が増えてできたページも出せるように dynamicParams は true（範囲外は notFound）
 */
export async function generateStaticParams() {
  const total = pageCount((await getAllPosts()).length);
  return Array.from({ length: Math.max(0, total - 1) }, (_, i) => ({ page: String(i + 2) }));
}

export const dynamicParams = true;
export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params;
  return buildMetadata({
    title: `住宅設備コラム（${page}ページ目）`,
    description: `横浜総合住設の住宅設備コラムの一覧です（${page}ページ目）。給湯器・エアコン・外壁塗装・リフォームなどの交換時期や選び方をまとめています。`,
    path: `/blog/page/${page}`,
    // 2ページ目以降は、記事へのリンクはたどらせるが、検索結果には出さない（lib/routes.ts の index: false と合わせる）
    noindex: true,
  });
}

export default async function BlogPagedPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const n = Number(page);
  if (!Number.isInteger(n) || n < 2 || n > pageCount((await getAllPosts()).length)) notFound();
  return <BlogIndexView page={n} />;
}
