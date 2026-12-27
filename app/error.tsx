"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Chunks } from "@/components/ui/Chunks";
import { lineUrl, primaryPhone, receptionHours, telHref } from "@/lib/site";

/**
 * ページの表示中に問題が起きたときの画面（2026-12-27。これが無いと、Next.js の英語だけの画面になる）。
 * 通信が途中で切れたときや、サイトの更新の直後に開いたままのページで起きることがある。読み込み直すと直ることが多い。
 * お問い合わせフォームの入力の途中の文字は、このタブの中に残してある（components/contact/form-safety.tsx）ので、読み込み直しても消えない。
 */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
    // 長いページの途中で切り替わると、画面の位置が下に残って、この案内が見えない。先頭に戻す
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [error]);
  const phone = primaryPhone();
  const line = lineUrl();
  return (
    <div className="bg-white">
      <div className="container-x section">
        <h1 className="h-page">
          <Chunks parts={["ページを", "表示できませんでした"]} />
        </h1>
        <p className="lead mt-5">通信の状態や、サイトの更新の直後などで、うまく表示できなかった可能性があります。読み込み直すと、表示できることがあります。</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            もう一度読み込む
          </button>
          <Link href="/" className="btn btn-outline">
            トップページへ
          </Link>
        </div>
        {(phone || line) && (
          <p className="mt-10 max-w-2xl border-t-2 border-dotted border-silver-300 pt-6 text-[0.9375rem] leading-[1.95]">
            くり返し表示されるときは、
            {phone && (
              <>
                お電話
                <a href={telHref()} className="num ib mx-1 font-medium text-navy-900 underline underline-offset-4" data-cv="tel">
                  {phone}
                </a>
                {receptionHours() && <span className="ib text-sm text-ink-mute">（受付 {receptionHours()}）</span>}
              </>
            )}
            {phone && line && "または"}
            {line && (
              <a href={line} target="_blank" rel="noopener noreferrer" className="text-link mx-1" data-cv="line">
                LINE
              </a>
            )}
            でご相談ください。
          </p>
        )}
      </div>
    </div>
  );
}
