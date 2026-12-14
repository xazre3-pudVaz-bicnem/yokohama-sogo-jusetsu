import { siteConfig } from "@/lib/site";
import { SITE_URL, IS_PUBLIC } from "@/lib/seo";

/**
 * アクセス解析（Google アナリティクス 4）の設定と、イベントを送る関数。
 * 送るイベントの一覧と、GA4 の管理画面での設定は docs/analytics.md。
 *
 * このファイルはクライアントコンポーネントからも読み込まれる。サーバー専用のモジュールを import しないこと。
 */

/** 測定 ID。環境変数 NEXT_PUBLIC_GA_ID があれば、そちらを使う（無ければ lib/site.ts の値） */
export const GA_MEASUREMENT_ID: string = process.env.NEXT_PUBLIC_GA_ID || siteConfig.analytics.ga4MeasurementId;

/** 計測してよいホスト名（本番のドメイン）。本番の出力でなければ空 */
export const GA_HOST: string = SITE_URL ? new URL(SITE_URL).hostname : "";

/**
 * 計測のタグを HTML に出すか。本番の出力（IS_PUBLIC：Vercel の本番デプロイと、NEXT_PUBLIC_SITE_URL を付けたビルド）だけ。
 * 出したタグも、本番のドメイン（GA_HOST）で開いたときだけ動く。手元で本番と同じ出力を確かめても、データは送られない。
 */
export const GA_ENABLED: boolean = IS_PUBLIC && Boolean(GA_HOST) && /^G-[A-Z0-9]+$/.test(GA_MEASUREMENT_ID);

/** 押されたリンクの置き場所（link_location） */
export type LinkLocation = "header" | "hero" | "body" | "footer" | "sticky";

export const LINK_LOCATIONS: readonly LinkLocation[] = ["header", "hero", "body", "footer", "sticky"];

export type AnalyticsEvent = "tel_click" | "line_click" | "contact_cta_click" | "generate_lead";

type Gtag = (command: "event", name: AnalyticsEvent, params: Record<string, string>) => void;

/**
 * イベントを送る。計測のタグが動いていないとき（本番のドメイン以外・本番の出力でないとき）は、何もしない。
 * 送る値に、お名前・電話番号・メールアドレス・相談の内容など、入力された内容は入れないこと。
 */
export function track(name: AnalyticsEvent, params: Record<string, string>): void {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag === "function") gtag("event", name, params);
}

/**
 * ページの種別（contact_cta_click の service）。
 * サービスのページ（/service/〇〇・施工事例のサービス別の一覧 /works/service/〇〇）はサービスのスラッグ、
 * トップは home、それ以外は URL の最初の階層（blog・works・area・company など）。
 * サービスのスラッグは、フォームの generate_lead の service（data/services の inquiryTopicKeys）と同じ名前。
 */
export function pageType(pathname: string): string {
  const seg = pathname.split("/").filter(Boolean);
  if (seg.length === 0) return "home";
  if (seg[0] === "service" && seg.length > 1) return seg[seg.length - 1];
  if (seg[0] === "works" && seg[1] === "service" && seg[2]) return seg[2];
  return seg[0];
}
