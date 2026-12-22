"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LineIcon } from "@/components/ui/LineIcon";
import { contactHref } from "@/lib/contact-fields";

/**
 * スマホ下部の固定ボタン（電話・LINE・無料見積もり）。1024px 未満でだけ表示する。
 * - LINE の設定があるときは3つ並べる。幅 360px でも1行に収まるよう、文字を短くする（読み上げ用の名前は aria-label に書く）。
 *   360px 未満（iPhone の拡大表示の 320px など）では、余白も詰める。文字は途中で折らない（「LIN／E」と折れていた。2026-12-23）。
 * - ページの冒頭では出さない（まず内容を読んでもらう）。ある程度スクロールしてから出す。
 * - ページ末尾の問い合わせ案内（data-cta-zone）が見えているときは隠す（同じ案内が二重に並ばないように）。
 * - お問い合わせページでは出さない（フォームの送信ボタンと重なるため）。
 * 表示の切り替えは data 属性で行い、React の再描画を起こさない。
 * data-ga-location="sticky" は、アクセス解析で「固定ボタンから押された」と見分ける目印（components/layout/AnalyticsEvents.tsx）。
 * 「無料見積もり」は、フォームの位置（#form）へ案内する。そのページの工事が分かれば、フォームの「相談したい工事」をその工事にしておく：
 *   - URL で分かるページ（サービス・施工事例のサービス別の一覧・法人向け）は、URL から（描画の時点で決まる）
 *   - それ以外（コラム・施工事例の1件のページ）は、ページ末尾の案内（CtaBand）の data-contact-topic を、表示のあとに読む
 */
export function MobileCtaBar({ phone, telHref, line }: { phone: string; telHref: string; line: string }) {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);
  const hidden = pathname === "/contact";
  // ページ末尾の案内から読んだ工事。読んだページの URL と組にして持つ（ページを移った直後に、前のページの工事を使わない）
  const [zone, setZone] = useState({ path: "", topic: "" });
  const topic = (zone.path === pathname ? zone.topic : "") || topicFromPath(pathname);

  useEffect(() => {
    // 新しいページが描かれたあとに、その末尾の案内を読む
    const id = window.setTimeout(() => setZone({ path: pathname, topic: document.querySelector<HTMLElement>("[data-cta-zone]")?.dataset.contactTopic ?? "" }), 0);
    return () => window.clearTimeout(id);
  }, [pathname]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let ticking = false;
    const update = () => {
      ticking = false;
      const zone = document.querySelector<HTMLElement>("[data-cta-zone]");
      const inZone = zone ? zone.getBoundingClientRect().top < window.innerHeight - 64 : false;
      const show = window.scrollY > 520 && !inZone;
      el.dataset.show = show ? "1" : "0";
      el.inert = !show;
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  if (hidden) return null;

  return (
    <aside
      ref={ref}
      aria-label="ご相談・お見積もり"
      data-show="0"
      data-ga-location="sticky"
      className="no-print fixed inset-x-0 bottom-0 z-40 translate-y-full border-t border-silver-300 bg-white px-3 max-[359px]:px-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2.5 transition-transform duration-300 data-[show='1']:translate-y-0 lg:hidden"
    >
      <div className="mx-auto flex max-w-lg gap-2 max-[359px]:gap-1.5">
        {phone && (
          <a href={telHref} className={`btn btn-outline btn-sm min-h-12 whitespace-nowrap !px-2 max-[359px]:!px-1 ${line ? "flex-[0.9]" : "flex-1"}`} data-cv="tel" aria-label={`電話で相談する（${phone}）`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="size-[1.125rem] shrink-0" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <span>{line ? "電話" : "電話で相談"}</span>
          </a>
        )}
        {line && (
          <a href={line} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm min-h-12 flex-[0.9] whitespace-nowrap !px-2 max-[359px]:!px-1" data-cv="line" aria-label="LINE で相談する">
            <LineIcon className="size-5" />
            <span>LINE</span>
          </a>
        )}
        <Link href={contactHref(topic || undefined)} className={`btn btn-primary btn-sm min-h-12 whitespace-nowrap !px-2 max-[359px]:!px-1 ${line ? "flex-[1.3]" : "flex-1"}`}>
          <span>無料見積もり</span>
        </Link>
      </div>
    </aside>
  );
}

/**
 * URL から分かる、そのページの工事（フォームの「相談したい工事」に渡す値。lib/contact-fields.ts の contactHref）。
 * サービスのページ（/service/〇〇）と施工事例のサービス別の一覧（/works/service/〇〇）はサービスのスラッグ、法人向けのページは business。
 * それぞれのページの末尾の案内（CtaBand）に渡している topic と同じ値。
 */
function topicFromPath(pathname: string): string {
  const seg = pathname.split("/").filter(Boolean);
  if (seg[0] === "service" && seg[1]) return seg[1];
  if (seg[0] === "works" && seg[1] === "service" && seg[2]) return seg[2];
  if (seg[0] === "business" && seg.length === 1) return "business";
  return "";
}
