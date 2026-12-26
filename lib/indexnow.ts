/**
 * IndexNow（Bing など）に、新しくなったページの URL を知らせる。ChatGPT の検索や Copilot は Bing の検索結果を使う。Google は使わない。
 * 鍵は公開してよい値で、public/<鍵>.txt に同じ文字だけを置いて、本番で読めるようにしてある（替えるときは、両方を直す）。
 * 毎日のコラムは、公開した回の Cron が送る（app/api/cron/daily-post/route.ts）。手で送る：npx tsx scripts/indexnow.ts /services /area
 */
export const INDEXNOW_KEY = "7ca30cd8cc9670bbf33fa656169adc8f";
const ENDPOINT = "https://api.indexnow.org/indexnow";

export type IndexNowResult = { ok: boolean; status: number; count: number; note?: string };

/** 送れなくても、呼んだ側の処理は止めない（結果だけを返す）。200 は受け付け、202 は受け付け（鍵の確認は後で） */
export async function pingIndexNow(origin: string, paths: string[]): Promise<IndexNowResult> {
  const base = origin.replace(/\/+$/, "");
  const urlList = [...new Set(paths)].map((p) => (p === "/" ? base : `${base}${p}`));
  if (!urlList.length) return { ok: true, status: 0, count: 0, note: "知らせるページがありません" };
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: new URL(base).host, key: INDEXNOW_KEY, keyLocation: `${base}/${INDEXNOW_KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(10_000),
    });
    const ok = res.status === 200 || res.status === 202;
    return { ok, status: res.status, count: urlList.length, note: ok ? undefined : (await res.text().catch(() => "")).slice(0, 200) };
  } catch (e) {
    return { ok: false, status: 0, count: urlList.length, note: String(e).slice(0, 200) };
  }
}
