import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { getAllPosts } from "@/lib/blog";
import { BLOB_TAG, isBlobConfigured, type RunStatus } from "@/lib/blog-blob";
import { topicsRecord } from "@/lib/blog-generator/auto-topics";
import { BlobPostStore, jstTime, runDailyPost, runTopicsSlot, type DailyResult } from "@/lib/blog-generator/daily";
import { verifyPublishedPage, type PageCheck } from "@/lib/blog-generator/verify";
import { pingIndexNow } from "@/lib/indexnow";
import { allRoutes } from "@/lib/routes";
import { SITE_URL } from "@/lib/seo";
import { warmPages } from "@/lib/warm-pages";

/**
 * 毎日1本のコラム（Vercel Cron：vercel.json の crons）。**2026-12-07 から本番**
 * （GitHub のアカウントの制限で Actions と Vercel への push の通知が止まったため、Vercel の中で完結させる。依頼者の方針）。
 *
 *   毎朝 9:20（日本時間）GET /api/cron/daily-post             … 新しい記事を書く（約3割の日は公開済みの記事の見直し）→ 検査・読み直し・点検
 *                                                               → 通れば Vercel Blob に保存 → サイトを描き直す（ISR）
 *   予備 14:20           GET /api/cron/daily-post?slot=backup … その日の記事が無ければ書く（朝の回が時間の上限で止めた記事は続きから直す。
 *                                                               朝に基準を満たさなかった題材は選ばない）。
 *                                                               あれば本番のページで公開を確かめる（出ていなければ、描き直しをもう一度指示する）
 *   題材の補充 3:50     GET /api/cron/daily-post?slot=topics … 使える題材が 30 件未満なら、題材の候補を出させて（claude-haiku-5-5）検査し、合格したものを
 *                                                               Vercel Blob の blog/state/topics-auto.json に足す（API は最大2回。lib/blog-generator/auto-topics.ts）。
 *                                                               30 件以上なら API を呼ばずに見送る。記録は blog/runs/<日付>/<時刻>-topics-<結果>.json
 *   基準を満たさなかった記事は、公開しない・下書きにもしない。同じ回の中で別の題材を試す（3題材まで。lib/blog-generator/daily.ts）
 *   ?dry=1 … 書いて検査するだけ（保存しない）／?topic=<slug> … 題材を指定（今日の記事があっても書く）／
 *   ?mode=new|refresh … 新しい記事か見直しに固定／?refresh=<slug> … 見直す記事を指定／?force=1 … 今日の記事があっても、もう1本書く
 *
 * 認証：Authorization: Bearer CRON_SECRET（Vercel Cron が自動で付ける）。手で動かすとき：`vercel crons run /api/cron/daily-post`
 * Cron は転送を追わない・失敗しても再試行しない（→ 予備の回）。関数の上限 800 秒（Fluid）。新しく書き始めるのは 560 秒まで。
 * 毎回の結果は Vercel Blob の blog/runs/<日付>/<時刻>-<回>-<結果>[-<題材>].json（基準を満たさなかった題材は、題材ごとの failed-<題材> の記録に原稿と指摘）。
 * ログは Vercel の Logs で "blog.daily" を検索。
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 800;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * 公開のサイトの URL（公開の確認に使う）。Vercel Cron はデプロイの URL（xxx-….vercel.app）を呼び、そこはチームの保護でログインの画面に
 * 転送されるので、本番のドメイン（NEXT_PUBLIC_SITE_URL＝lib/site.ts の productionUrl、無ければプロジェクトの本番ドメイン）へ行く
 */
function publicOrigin(url: URL): string {
  if (SITE_URL) return SITE_URL.replace(/\/+$/, "");
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return prod ? `https://${prod}` : url.origin;
}

/**
 * サイトを描き直す（応答を返したあとに効く）。Blob の記事の一覧のキャッシュ（BLOB_TAG）と、全ページ。
 * 「/」の layout は全ページに付くので、トップ・一覧・記事・カテゴリ・サービス・地域・施工事例がまとめて描き直される。
 * RSS（feed.xml）は名指しでも描き直す。sitemap.xml は app/sitemap.ts が要求のたびに作り、中身を BLOB_TAG で持つので、revalidateTag で新しくなる
 * （Vercel の Next.js 16 のビルドは、事前に作った sitemap.xml をただのファイルにし、revalidatePath が効かないため）
 */
function refreshSite(origin: string, published?: string) {
  revalidateTag(BLOB_TAG, { expire: 0 });
  revalidatePath("/", "layout");
  revalidatePath("/feed.xml", "layout");
  revalidatePath("/feed.xml");
  warmSite(origin, published);
}

/**
 * 描き直したページを、応答を返したあとに1度ずつ開いておく（2026-12-26 から。その日に最初に開いた方を、描き直しで待たせない。lib/warm-pages.ts）。
 * 順番は、サイトマップの優先度の高いページから。本番の実行だけ。結果はログの "site.warm"。
 * 記事を公開した回は、そのあとで、記事と一覧の URL を Bing などに知らせる（lib/indexnow.ts。結果はログの "indexnow"）
 */
function warmSite(origin: string, published?: string) {
  if (process.env.VERCEL_ENV !== "production") return;
  after(async () => {
    try {
      const routes = allRoutes(await getAllPosts().catch(() => [])).filter((r) => r.index);
      const r = await warmPages(origin, routes.sort((a, b) => b.priority - a.priority).map((x) => x.path));
      console.log(JSON.stringify({ evt: "site.warm", ...r }));
    } catch (e) {
      console.warn("[blog] 描き直したページを先に開いておけませんでした", e);
    }
    if (published) console.log(JSON.stringify({ evt: "indexnow", ...(await pingIndexNow(origin, [`/blog/${published}`, "/blog"])) }));
  });
}

const jstDate = (d: Date) => new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const q = url.searchParams;
  if (q.get("slot") === "topics") return topicsSlot();
  const slot = q.get("slot") === "backup" ? "backup" : "main";
  const dryRun = q.get("dry") === "1";
  const modeParam = q.get("mode");
  const mode = modeParam === "new" || modeParam === "refresh" ? modeParam : undefined;
  const started = new Date();

  if (!isBlobConfigured()) {
    const result = { ok: false, slot, status: "failed", reason: "Vercel Blob（BLOB_READ_WRITE_TOKEN）がつながっていません" };
    console.error(JSON.stringify({ evt: "blog.daily", ...result }));
    return Response.json(result, { status: 500 });
  }

  const store = new BlobPostStore();
  const result: DailyResult = await runDailyPost({
    slot,
    dryRun,
    store,
    today: jstDate(started),
    topic: q.get("topic") || undefined,
    refresh: q.get("refresh") || undefined,
    mode,
    force: q.get("force") === "1" ? true : undefined,
  });

  let check: PageCheck | undefined;
  if (result.status === "published") {
    refreshSite(publicOrigin(url), result.slug);
  } else if (result.status === "skipped" && !dryRun) {
    // その日の記事がある回：本番のページで公開を確かめる。出ていなければ、描き直しをもう一度指示する
    const today = await store.todaysPost(jstDate(started)).catch(() => null);
    if (today?.title) {
      check = await verifyPublishedPage(publicOrigin(url), today.slug, today.title, today.updatedAt);
      if (!check.ok) {
        refreshSite(publicOrigin(url));
        console.error(JSON.stringify({ evt: "blog.verify", ...check }));
      }
    }
  }

  const { log, ...rest } = result;
  console.log(JSON.stringify({ evt: "blog.daily", slot, ...rest, problems: rest.problems?.slice(0, 10), check }));
  if (result.status !== "dry-run") {
    // 実行の記録（試行の記録 log は全部）。基準を満たさなかった題材の原稿と指摘は、runDailyPost が題材ごとの記録（failed-<題材>）に残している。
    // この回の記録の名前に題材を付けるのは、公開した回だけ（failed-<題材> は「その日に基準を満たさなかった題材」の印に使うため）
    const status: RunStatus = result.status;
    await store.record(jstDate(started), jstTime(started), slot, status, status === "published" ? result.slug : undefined, { at: started.toISOString(), slot, ...rest, check, log });
  }
  // 原稿と試行の記録は、書いて検査するだけの回（dry）だけ応答に出す（ほかの回は Blob の記録に残す）
  return Response.json(
    { ok: result.status !== "failed" && (check?.ok ?? true), slot, ...rest, check, ...(result.status === "dry-run" ? { log } : {}) },
    { status: result.status === "failed" ? 500 : 200 },
  );
}

/** 題材の補充の回（?slot=topics）。記事は書かない */
async function topicsSlot(): Promise<Response> {
  const started = new Date();
  if (!isBlobConfigured()) {
    const result = { ok: false, slot: "topics", status: "failed", reason: "Vercel Blob（BLOB_READ_WRITE_TOKEN）がつながっていません" };
    console.error(JSON.stringify({ evt: "blog.topics", ...result }));
    return Response.json(result, { status: 500 });
  }
  const store = new BlobPostStore();
  const r = await runTopicsSlot({ store, today: jstDate(started) });
  const rec = topicsRecord(r);
  await store.recordTopics(jstDate(started), jstTime(started), r.status, { at: started.toISOString(), slot: "topics", ...rec });
  const summary = {
    status: r.status,
    reason: r.reason,
    before: r.before,
    after: r.after,
    threshold: r.threshold,
    model: r.model,
    calls: r.calls,
    added: r.accepted.length,
    rejected: r.rejected.length,
    cost: r.cost,
    // 役割ごとのモデル・使った量（入力・出力・キャッシュの読み書き）・費用（2026-12-09 から）
    roles: r.roles,
    seconds: r.seconds,
    ...(r.halved ? { halved: r.halved } : {}),
    ...(r.modelFallback ? { modelFallback: r.modelFallback } : {}),
    ...(r.usageLimit ? { stop: "api-usage-limit" } : {}),
  };
  console.log(JSON.stringify({ evt: "blog.topics", ...summary, titles: r.accepted.map((t) => t.titleHint) }));
  return Response.json({ ok: r.status !== "failed", slot: "topics", ...summary, titles: r.accepted.map((t) => t.titleHint) }, { status: r.status === "failed" ? 500 : 200 });
}
