import { Phrase } from "@/components/ui/Phrase";
import type { StatChart } from "@/data/services/types";
import { reveal } from "@/lib/reveal";

/**
 * 公的な統計の数字を、横棒で見せる（系列は1つか2つ。数字は data/housing-stats.ts）。
 * 棒は 0 から始め、いちばん大きい値を幅いっぱいにする。数字は棒の右に必ず書く（色と長さだけに頼らない）。
 * 2つの系列の色（brand-700 と brand-400）は、色の見え方が違う人にも区別でき、白い地で 3:1 以上のコントラストがある組（2026-12-27 に確かめた）。
 */
const COLORS = ["var(--color-brand-700)", "var(--color-brand-400)"];

export function StatBars({ chart, className = "" }: { chart: StatChart; className?: string }) {
  const max = Math.max(...chart.rows.flatMap((r) => r.values));
  const two = chart.series.length > 1;
  return (
    <figure className={`card card-line px-5 py-5 sm:px-8 sm:py-7 ${className}`} {...reveal(80)}>
      <figcaption className="font-heading text-[0.9375rem] font-bold leading-[1.75] text-navy-900">
        <Phrase>{chart.caption}</Phrase>
      </figcaption>
      {two && (
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-bold text-ink-body" aria-hidden="true">
          {chart.series.map((s, i) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className="size-3 rounded-[3px]" style={{ background: COLORS[i] }} />
              <span>
                <Phrase>{s}</Phrase>
              </span>
            </li>
          ))}
        </ul>
      )}
      <dl className="mt-5 space-y-4">
        {chart.rows.map((r) => (
          <div key={r.label} className="grid gap-x-5 gap-y-1.5 sm:grid-cols-[11rem_1fr] sm:items-center">
            <dt className="text-sm font-bold leading-snug text-navy-900">
              <Phrase>{r.label}</Phrase>
            </dt>
            <dd className="space-y-0.5">
              {r.values.map((v, i) => (
                <p key={chart.series[i]} className="flex items-center gap-2 leading-none">
                  {two && <span className="sr-only">{chart.series[i]}：</span>}
                  <span className="h-3.5 shrink-0 rounded-r-[4px]" style={{ width: `calc((100% - 5rem) * ${(v / max).toFixed(4)})`, background: COLORS[i] }} aria-hidden="true" />
                  <span className="num whitespace-nowrap text-[0.9375rem] font-semibold leading-5 text-ink">
                    {v.toLocaleString("ja-JP")}
                    <span className="ml-0.5 text-xs">{chart.unit}</span>
                  </span>
                </p>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-xs leading-[1.8] text-ink-mute">{chart.note}</p>
    </figure>
  );
}
