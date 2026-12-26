// 本番のページの URL を IndexNow で Bing などへ知らせる（push → Vercel の本番デプロイが終わってから実行する）。
//   npx tsx scripts/indexnow.ts                 … sitemap.xml に載っている、すべてのページ
//   npx tsx scripts/indexnow.ts /services /area … 指定したページだけ（Git Bash では、先頭に MSYS_NO_PATHCONV=1 を付ける）
import { INDEXNOW_KEY, pingIndexNow } from "../lib/indexnow";
import { siteConfig } from "../lib/site";

const base = siteConfig.productionUrl.replace(/\/+$/, "");

async function text(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} が ${res.status} を返しました`);
  return res.text();
}

async function main() {
  const given = process.argv.slice(2);
  if (given.some((a) => !a.startsWith("/") || /^\/[A-Za-z]:/.test(a))) throw new Error("ページは「/」で始めて指定してください（Git Bash では MSYS_NO_PATHCONV=1 を付ける）");
  // 鍵のファイルが本番で読めないうちは、送っても受け付けられない
  if ((await text(`${base}/${INDEXNOW_KEY}.txt`)).trim() !== INDEXNOW_KEY) throw new Error("鍵のファイルの中身が違います");
  const paths = given.length ? given : [...(await text(`${base}/sitemap.xml`)).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const r = await pingIndexNow(base, paths);
  console.log(`${r.ok ? "送りました" : "送れませんでした"}（HTTP ${r.status}）：${r.count} 件${r.note ? `：${r.note}` : ""}`);
  if (!r.ok) process.exit(1);
}

main().catch((e) => {
  console.error(String(e instanceof Error ? e.message : e));
  process.exit(1);
});
