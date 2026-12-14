"use client";

import { useEffect } from "react";
import { LINK_LOCATIONS, pageType, track, type LinkLocation } from "@/lib/analytics";

/**
 * 電話・LINE・お問い合わせへのリンクのクリックを、GA4 のイベントとして送る（app/layout.tsx に1つだけ置く）。
 * リンクごとに処理を書かず、ページ全体のクリックを1か所で受けて、リンク先から判定する
 * （ボタンを足しても、計測を書き足さなくてよい。見た目にも触れない）。
 *   tel_click         … href が tel: のリンク
 *   line_click        … LINE の友だち追加の URL（lin.ee・line.me）へのリンク
 *   contact_cta_click … お問い合わせページ（/contact）へのリンク（service にページの種別を添える）
 * 計測のタグが動いていないとき（本番のドメイン以外）は、track() が何もしない。
 */
export function AnalyticsEvents() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const a = target.closest<HTMLAnchorElement>("a[href]");
      if (!a) return;
      const page_path = window.location.pathname;
      if ((a.getAttribute("href") ?? "").startsWith("tel:")) {
        track("tel_click", { link_location: linkLocation(a), page_path });
        return;
      }
      let url: URL;
      try {
        url = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (url.hostname === "lin.ee" || url.hostname === "line.me" || url.hostname.endsWith(".line.me")) {
        track("line_click", { link_location: linkLocation(a), page_path });
        return;
      }
      if (url.origin === window.location.origin && url.pathname.replace(/\/+$/, "") === "/contact") {
        track("contact_cta_click", { link_location: linkLocation(a), page_path, service: pageType(page_path) });
      }
    };
    // 取り込みの段階で受ける（リンクの側でイベントの伝わりを止めても、取りこぼさない）
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}

/**
 * リンクの置き場所。data-ga-location を付けた枠（スマホ下部の固定ボタン＝sticky、ヘッダーの上の帯＝header、
 * ページの冒頭＝hero）を先に見て、無ければ、サイトのヘッダー・フッター（body の直下の header・footer）。どれでもなければ body。
 * ページの冒頭（PageHero）や記事の中にも header 要素があるため、「body の直下」で見分ける。
 */
function linkLocation(a: Element): LinkLocation {
  const marked = a.closest<HTMLElement>("[data-ga-location]")?.dataset.gaLocation;
  if (marked && (LINK_LOCATIONS as readonly string[]).includes(marked)) return marked as LinkLocation;
  if (a.closest("body > header")) return "header";
  if (a.closest("body > footer")) return "footer";
  return "body";
}
