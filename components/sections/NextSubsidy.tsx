import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Phrase } from "@/components/ui/Phrase";
import type { NextSubsidyNote } from "@/data/services/types";
import { SUBSIDY_2027_UPDATED } from "@/data/subsidy-2027";
import { reveal } from "@/lib/reveal";
import { formatDateJa } from "@/lib/seo";

/**
 * 2027年度（令和9年度）の国の補助（予算案）の短い案内。サービスページの「補助金・支援制度」の区画の先頭に出す
 * （その区画が無いページでは、「費用の考え方」の区画の終わり）。
 * 文章は data/services/*.ts の nextSubsidy。くわしい説明は、リンク先（/subsidy/2027 か、給湯器・太陽光の専門サイト）に任せる。
 * 予算が成立した・受付が始まったときは、data/subsidy-2027.ts と一緒に見直す（docs/TODO.md の G-1）。
 */
export function NextSubsidy({ note, className = "" }: { note: NextSubsidyNote; className?: string }) {
  const external = /^https?:/.test(note.link.href);
  const label = (
    <>
      <span>
        <Phrase>{note.link.label}</Phrase>
      </span>
      <Icon name={external ? "arrowUpRight" : "arrowRight"} className="size-4" />
    </>
  );
  return (
    <aside aria-label="2027年度の国の補助（予算案）" className={`card border-2 border-sun-300 px-5 py-5 sm:px-7 sm:py-6 ${className}`} {...reveal(60)}>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-mute">
        <span className="tag !bg-sun-400 !text-navy-900">2027年度（予算案）</span>
        <span>
          <Phrase>{`${formatDateJa(SUBSIDY_2027_UPDATED)}に公式の資料で確認`}</Phrase>
        </span>
      </p>
      <p className="mt-2.5 font-heading text-[1.0625rem] font-black leading-[1.6] text-navy-900">
        <Phrase>{note.title}</Phrase>
      </p>
      <p className="mt-1.5 text-[0.9375rem] leading-[1.95]">
        {note.body}
        国会で予算が成立することが前提で、内容は変わることがあります。
      </p>
      <p className="mt-3">
        {external ? (
          <a href={note.link.href} target="_blank" rel="noopener" className="link-arrow">
            {label}
          </a>
        ) : (
          <Link href={note.link.href} className="link-arrow">
            {label}
          </Link>
        )}
      </p>
    </aside>
  );
}
