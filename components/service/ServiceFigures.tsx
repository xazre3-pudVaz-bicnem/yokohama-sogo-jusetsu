import { Phrase } from "@/components/ui/Phrase";
import type { ServiceFigureId } from "@/data/services/types";
import { reveal } from "@/lib/reveal";

/**
 * 解説の区画に添える図（data/services/*.ts の guides の figure）。
 *   bath-size      … ユニットバスの4桁の数字と大きさ（上から見た形。3つとも同じ縮尺）
 *   kitchen-height … 身長と、キッチンの高さの目安（4つとも同じ縮尺）
 * 図の中に文字は入れない（スマホで小さくなりすぎるため）。寸法と説明は、図の下に文字で書く。
 */

/* 寸法と「どんな家に多いか」は、クリナップと TOTO リモデルサービスのページから（docs/VERIFIED_FACTS.md の「浴室・キッチン・洗面所の入れ替え」） */
const BATHS = [
  { code: "1418", w: 140, h: 180, size: "140cm × 180cm", place: "マンションに多い、長方形の例" },
  { code: "1616", w: 160, h: 160, size: "160cm × 160cm", place: "戸建てで一番多い、1坪の大きさ" },
  { code: "1818", w: 180, h: 180, size: "180cm × 180cm", place: "戸建てで、1616 の次に大きい正方形の例" },
];

function BathSize() {
  return (
    <figure className="card card-line mb-6 px-5 py-6 sm:px-8 sm:py-7" {...reveal(60)}>
      <figcaption className="font-heading text-[0.9375rem] font-bold leading-[1.75] text-navy-900">
        <Phrase>4桁の数字と、浴室の内側の大きさ（上から見た形）</Phrase>
      </figcaption>
      <ul className="mt-5 grid gap-5 sm:grid-cols-3 sm:gap-4">
        {BATHS.map((b) => {
          const x = (204 - b.w) / 2;
          const y = 200 - b.h - 10;
          return (
            <li key={b.code} className="flex items-center gap-5 sm:flex-col sm:gap-3 sm:text-center">
              <svg viewBox="0 0 204 204" className="w-28 shrink-0 sm:w-full sm:max-w-[12rem]" aria-hidden="true">
                {/* 工事に要る空間（カタログの寸法より広い） */}
                <rect x={x - 9} y={y - 9} width={b.w + 18} height={b.h + 18} rx="4" fill="none" stroke="var(--color-silver-400)" strokeWidth="2" strokeDasharray="6 5" />
                <rect x={x} y={y} width={b.w} height={b.h} rx="6" fill="var(--color-brand-50)" stroke="var(--color-navy-700)" strokeWidth="3" />
                {/* 浴槽と、洗い場の排水口 */}
                <rect x={x + 8} y={y + 8} width="66" height={b.h - 16} rx="16" fill="#fff" stroke="var(--color-navy-700)" strokeWidth="3" />
                <rect x={x + 17} y={y + 17} width="48" height={b.h - 34} rx="12" fill="var(--color-brand-200)" />
                <circle cx={x + (74 + b.w) / 2} cy={y + b.h - 26} r="7" fill="#fff" stroke="var(--color-navy-700)" strokeWidth="2.5" />
              </svg>
              <div>
                <p className="num text-xl font-semibold leading-none text-brand-700">{b.code}</p>
                <p className="num mt-2 text-sm font-semibold text-ink">{b.size}</p>
                <p className="mt-1 text-xs leading-[1.7] text-ink-mute">
                  <Phrase>{b.place}</Phrase>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 text-xs leading-[1.8] text-ink-mute">3つの図は同じ縮尺です。点線は、組み立てに要る空間がカタログの数字より広いことを表しています（広さは商品で違います）。</p>
    </figure>
  );
}

/* 「身長÷2＋5cm」（TOTO）で計算した高さ。80・85・90・95cm は JIS の寸法（TOTO のページ） */
const HEIGHTS = [
  { body: 150, counter: 80 },
  { body: 160, counter: 85 },
  { body: 170, counter: 90 },
  { body: 180, counter: 95 },
];

function KitchenHeight() {
  const G = 194; // 床の高さ
  return (
    <figure className="card card-line mb-6 px-5 py-6 sm:px-8 sm:py-7" {...reveal(60)}>
      <figcaption className="font-heading text-[0.9375rem] font-bold leading-[1.75] text-navy-900">
        <Phrase>身長と、キッチンの高さの目安（身長 ÷ 2 ＋ 5cm）</Phrase>
      </figcaption>
      <ul className="mt-5 grid grid-cols-4 gap-2 sm:gap-5">
        {HEIGHTS.map(({ body, counter }) => (
          <li key={body} className="text-center">
            <svg viewBox="0 0 112 200" className="mx-auto w-full max-w-[7rem]" aria-hidden="true">
              <line x1="4" y1={G} x2="108" y2={G} stroke="var(--color-silver-300)" strokeWidth="3" strokeLinecap="round" />
              {/* 人（頭・体・腕） */}
              <circle cx="30" cy={G - body + 11} r="11" fill="var(--color-brand-300)" />
              <rect x="17" y={G - body + 26} width="26" height={body - 27} rx="12" fill="var(--color-brand-300)" />
              <path d={`M36 ${G - body + 44} L62 ${G - counter - 9}`} stroke="var(--color-brand-300)" strokeWidth="8" strokeLinecap="round" />
              {/* キッチンの台 */}
              <rect x="62" y={G - counter + 4} width="42" height={counter - 4} fill="var(--color-brand-600)" />
              <rect x="58" y={G - counter} width="50" height="6" rx="2" fill="#fff" stroke="var(--color-navy-700)" strokeWidth="2.5" />
              <line x1="70" y1={G - counter + 22} x2="96" y2={G - counter + 22} stroke="#fff" strokeWidth="3" strokeLinecap="round" />
              <line x1="70" y1={G - counter + 50} x2="96" y2={G - counter + 50} stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            </svg>
            <p className="mt-3 text-xs leading-[1.6] text-ink-mute">
              身長<span className="num ib ml-0.5 font-semibold">{body}cm</span>
            </p>
            <p className="num mt-0.5 text-lg font-semibold leading-tight text-brand-700 sm:text-xl">
              {counter}
              <span className="text-xs">cm</span>
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-xs leading-[1.8] text-ink-mute">計算の目安です。ショールームでは、いつものスリッパで台の前に立ち、手を動かして確かめると選びやすくなります。</p>
    </figure>
  );
}

export function ServiceFigure({ id }: { id: ServiceFigureId }) {
  return id === "bath-size" ? <BathSize /> : <KitchenHeight />;
}
