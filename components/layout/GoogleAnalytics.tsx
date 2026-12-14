import Script from "next/script";
import { GA_ENABLED, GA_HOST, GA_MEASUREMENT_ID } from "@/lib/analytics";

/**
 * Google アナリティクス 4 の計測タグ（gtag.js）。app/layout.tsx に1つだけ置く。
 * - 出すのは本番の出力だけ。動くのは、本番のドメインで開いたときだけ（lib/analytics.ts の GA_ENABLED・GA_HOST）。
 * - 読み込むのは、画面の準備ができてから（afterInteractive）。最初の描画を遅らせない。
 * - 画面の切り替え（クライアント側の遷移）の page_view は、GA4 の拡張計測機能（ブラウザの履歴イベントに基づくページの変更）が送る。
 *   ここでは送らない（送ると二重に数える）。
 * - 電話・LINE・お問い合わせのクリックは components/layout/AnalyticsEvents.tsx、フォームの送信成功は ContactForm が送る。
 */
export function GoogleAnalytics() {
  if (!GA_ENABLED) return null;
  const host = JSON.stringify(GA_HOST);
  const id = JSON.stringify(GA_MEASUREMENT_ID);
  const src = JSON.stringify(`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`);
  const code = `(function(){if(location.hostname!==${host})return;var w=window;w.dataLayer=w.dataLayer||[];w.gtag=function(){w.dataLayer.push(arguments)};w.gtag("js",new Date());w.gtag("config",${id});var s=document.createElement("script");s.async=true;s.src=${src};document.head.appendChild(s)})();`;
  return (
    <Script id="ga4" strategy="afterInteractive">
      {code}
    </Script>
  );
}
