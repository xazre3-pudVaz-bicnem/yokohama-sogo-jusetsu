import { Icon } from "@/components/ui/Icon";
import type { SourceRef } from "@/data/services/types";
import { formatDateJa } from "@/lib/seo";

/**
 * サービスページの出典（data/services/*.ts の sources）。
 * 公式のページで確かめた数字や決まりを書いたページだけに、末尾の案内のすぐ上に出す（地域ページの「このページの出典」と同じ見せ方）。
 */
export function ServiceSources({ sources }: { sources: SourceRef[] }) {
  const latest = sources.map((s) => s.checkedAt).sort().at(-1)!;
  return (
    <section aria-labelledby="sources" className="cv border-t border-silver-200 bg-white py-10 [contain-intrinsic-size:auto_480px]">
      <div className="container-x">
        <h2 id="sources" className="text-sm font-bold text-ink">
          このページの出典
        </h2>
        <p className="mt-1 text-xs leading-[1.8] text-ink-mute">
          日数・寸法・制度・統計の数字は、次のページで <time dateTime={latest}>{formatDateJa(latest)}</time> に確認しました。
        </p>
        <ul className="mt-3 grid gap-x-8 gap-y-1 text-[0.8125rem] sm:grid-cols-2">
          {sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-link inline-flex items-center gap-1 py-1 !font-normal">
                {s.label}
                <Icon name="arrowUpRight" className="size-3 shrink-0" />
              </a>
              {s.checkedAt !== latest && <span className="ib ml-1 text-xs text-ink-mute">（{formatDateJa(s.checkedAt)}に確認）</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
