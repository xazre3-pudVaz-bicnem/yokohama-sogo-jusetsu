import type { Post } from "@/lib/blog";
import type { FactSheet } from "@/lib/blog-generator/facts";
import { getTopic, type Topic } from "@/lib/blog-generator/topics";
import { validateArticle } from "@/lib/blog-generator/validate";

/**
 * 公開済みの記事1本を、自動生成のときと同じ検査（lib/blog-generator/validate.ts）にかける。
 * 使う所：npm run blog:audit（全部の記事）と、毎日の自動投稿（Vercel Cron）の公開の前の点検（lib/blog-generator/daily.ts）。
 * posts は公開中の記事の全部（自分を含んでよい。重複の判定では自分を除く）。
 * autoTopics は自動で足した題材（Vercel Blob の blog/state/topics-auto.json。毎日の自動投稿の公開の前の点検が渡す）
 */
export function auditPost(post: Post, posts: Post[], sheet: FactSheet, autoTopics: readonly Topic[] = []) {
  const { cluster: _cluster, length: _length, headings: _headings, ...draft } = post;
  void _cluster;
  void _length;
  void _headings;
  // 自動生成の記事は、生成のときと同じく、題材で決めた節の数値だけを通す
  const factSections = post.generated ? (getTopic(post.slug) ?? autoTopics.find((t) => t.slug === post.slug))?.facts : undefined;
  return validateArticle(draft, { sheet, existing: posts.filter((p) => p.slug !== post.slug), factSections });
}
