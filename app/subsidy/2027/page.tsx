import type { Metadata } from "next";
import Link from "next/link";
import { ServiceTile } from "@/components/cards/ServiceCard";
import { CtaBand } from "@/components/sections/CtaBand";
import { SpecialtySiteBanner } from "@/components/sections/SpecialtySiteBanner";
import { JsonLd } from "@/components/seo/JsonLd";
import { FaqList } from "@/components/ui/FaqList";
import { FieldNote } from "@/components/ui/FieldNote";
import { Icon } from "@/components/ui/Icon";
import { PageHero } from "@/components/ui/PageHero";
import { Illust } from "@/components/ui/Photo";
import { Phrase } from "@/components/ui/Phrase";
import { SectionHeading, SectionSplit } from "@/components/ui/SectionHeading";
import { keywordsFor } from "@/data/seo-keyword-map";
import { getService, servicePath } from "@/data/services";
import { getSubsidy, subsidyState, type Subsidy } from "@/data/subsidies";
import {
  equipmentLinks,
  faqs,
  overview,
  prepareSteps,
  requiredWorks,
  sources2027,
  SUBSIDY_2027_PATH,
  SUBSIDY_2027_PUBLISHED,
  SUBSIDY_2027_UPDATED,
  timingCases,
  timingMarks,
  toc,
  togetherWorks,
  waitCards,
  windowPoints,
} from "@/data/subsidy-2027";
import { contactHref } from "@/lib/contact-fields";
import { getAllPosts } from "@/lib/blog";
import { reveal } from "@/lib/reveal";
import { faqSchema, pageArticleSchema } from "@/lib/schema";
import { buildMetadata, formatDateJa } from "@/lib/seo";

/**
 * 2027年度（令和9年度）の国の補助（予算案）
 * 役割：窓の断熱・水まわり・外まわりのリフォームを考えている人に、2027年度に予定されている国の補助と、対象になる工事の時期を伝え、
 *       急がず損をしない進め方（先に現地調査と見積もり、工事の日は発表を見て決める）につなげる。
 * 取りにいく検索語と検索意図は data/seo-keyword-map.ts、文章は data/subsidy-2027.ts、金額と条件は data/subsidies.ts。
 * 給湯器は給湯器専門サイト、太陽光・蓄電池は太陽光の専門サイトが受け持つ（ここでは短く触れて、案内する）。
 * 構造化データ：BreadcrumbList（パンくず内）、Article、FAQPage（このページに表示している質問だけ）。
 */
const TITLE = "2027年度のリフォーム補助金｜先進的窓リノベ2027など国の予算案【横浜市】";
const DESCRIPTION =
  "2027年度の国の補助の予算案から、窓の断熱（先進的窓リノベ2027）、水まわりと断熱のリフォーム（住みつぐエコリフォーム）の上限額、対象になる工事の時期、いまできる準備をまとめました。2026年12月26日に公式の資料で確認。";

export const metadata: Metadata = buildMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: SUBSIDY_2027_PATH,
  keywords: keywordsFor(SUBSIDY_2027_PATH),
  type: "article",
  publishedTime: SUBSIDY_2027_PUBLISHED,
  modifiedTime: SUBSIDY_2027_UPDATED,
  section: "補助金・支援制度",
});

// 横浜市の制度の受付状況（申請の最終日を過ぎると表示が替わる）と、コラムへのリンクを、1時間ごとに描き直す（ISR）
export const revalidate = 3600;

/** 制度1件の、金額と条件（data/subsidies.ts の確認済みの内容だけ） */
function ProgramPanel({ subsidy: s, headingLevel: H = "h3" }: { subsidy: Subsidy; headingLevel?: "h3" | "h4" }) {
  return (
    <article className="card border-2 border-brand-200 p-5 sm:p-7" {...reveal(60)}>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-mute">
        <span className="tag !bg-sun-400 !text-navy-900">{subsidyState(s).label}</span>
        <span className="font-bold text-navy-900">{s.level}</span>
        <span>
          <Phrase>{s.operator}</Phrase>
        </span>
      </p>
      <H className="mt-2.5 text-lg font-black leading-snug">
        <Phrase>{s.name}</Phrase>
      </H>
      <p className="mt-1.5 text-sm leading-[1.85] text-ink-body">{s.summary}</p>
      <dl className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {s.amounts.map((a) => (
          <div key={a.label} className="rounded-2xl bg-mist px-4 py-3">
            <dt className="text-[0.8125rem] font-bold text-navy-900">
              <Phrase>{a.label}</Phrase>
            </dt>
            <dd className="mt-0.5">
              <span className="num text-[1.3125rem] font-semibold leading-tight text-brand-700">{a.value}</span>
              {a.note && (
                <span className="mt-0.5 block text-xs leading-relaxed text-ink-mute">
                  <Phrase>{a.note}</Phrase>
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-sm font-bold text-navy-900">主な条件（予定）</p>
      <ul className="dash-list mt-1.5 space-y-1 text-sm leading-[1.85]">
        {s.conditions.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </article>
  );
}

/** 工事の着手と完了の時期の図（棒は飾り。同じ内容を、文でも書いている） */
function TimingChart() {
  const months = ["12月", "1月", "2月", "3月", "4月", "5月"];
  const edges = [0, 17, 34.1, 49.5, 66.5, 83];
  return (
    <div className="card-pop px-4 py-6 sm:px-9 sm:py-8" {...reveal(60)}>
      {/* 月の目盛り */}
      <div className="relative h-5" aria-hidden="true">
        {months.map((m, i) => (
          <span key={m} className="num absolute top-0 text-[0.6875rem] font-semibold text-ink-mute sm:text-xs" style={{ left: `${edges[i]}%` }}>
            {m}
          </span>
        ))}
      </div>
      <ol className="mt-1 space-y-5">
        {timingCases.map((c) => (
          <li key={c.title}>
            <div className="relative h-9 overflow-hidden rounded-xl bg-paper-2" aria-hidden="true">
              {/* 条件に合う時期（4月1日以降）を、うすい色で示す */}
              <span className="absolute inset-y-0 right-0 bg-brand-100" style={{ left: `${timingMarks.end}%` }} />
              <span className="absolute inset-y-0 w-0.5 bg-sun-500" style={{ left: `${timingMarks.start}%` }} />
              <span className="absolute inset-y-0 w-0.5 bg-brand-600" style={{ left: `${timingMarks.end}%` }} />
              <span className={`absolute inset-y-2 rounded-full ${c.ok ? "bg-brand-600" : "bg-silver-400"}`} style={{ left: `${c.start}%`, width: `${c.end - c.start}%` }} />
            </div>
            <div className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-[1fr_auto] sm:items-start">
              <h3 className="text-base font-bold leading-[1.7]">
                <Phrase>{c.title}</Phrase>
              </h3>
              <p>
                <span className={`tag ${c.ok ? "!bg-brand-600" : "!bg-silver-600"}`}>
                  <span>
                    <Phrase>{c.result}</Phrase>
                  </span>
                </span>
              </p>
            </div>
            <p className="mt-0.5 text-[0.9063rem] leading-[1.85]">
              <span className="font-bold text-navy-900">{c.when}。</span>
              {c.body}
            </p>
          </li>
        ))}
      </ol>
      <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t-2 border-dotted border-silver-300 pt-4 text-xs text-ink-mute">
        <li className="flex items-center gap-2">
          <span className="h-4 w-0.5 bg-sun-500" aria-hidden="true" />
          <span>
            <Phrase>2026年12月25日（この日以降の着手）</Phrase>
          </span>
        </li>
        <li className="flex items-center gap-2">
          <span className="h-4 w-0.5 bg-brand-600" aria-hidden="true" />
          <span>
            <Phrase>2027年4月1日（この日以降の完了）</Phrase>
          </span>
        </li>
      </ul>
    </div>
  );
}

export default async function Subsidy2027Page() {
  const posts = await getAllPosts();
  const mado = getSubsidy("mado-reno-2027");
  const eco = getSubsidy("mirai-eco-stock-2027");
  const chintai = getSubsidy("chintai-ecojozu-2027");
  const city = ["yokohama-dannetsu", "yokohama-gep"].map(getSubsidy).filter((s): s is Subsidy => Boolean(s));
  const related = ["window", "reform", "toilet", "exterior-painting"].map(getService).filter((s) => s !== undefined);
  const columns = ["inner-window-what-changes", "inner-window-subsidy-2026", "subsidy-who-applies-comparison"].flatMap((slug) => {
    const p = posts.find((x) => x.slug === slug);
    return p ? [p] : [];
  });

  return (
    <>
      <PageHero
        eyebrow="補助金・支援制度"
        illust="illust/people-couple-think"
        title="横浜市の住まいで使う、2027年度のリフォーム補助金（国の予算案）"
        lead="2026年12月25日に、2027年度（令和9年度）の国の予算案が閣議決定されました。窓の断熱、水まわりと断熱のリフォーム、給湯器の取り替えに、国の補助が予定されています。金額と条件は予算案の段階のもので、国会で予算が成立することが前提です。受付の開始日は、まだ発表されていません。"
        crumbs={[{ name: "2027年度のリフォーム補助金", href: SUBSIDY_2027_PATH }]}
      >
        <p className="mt-4 text-xs text-ink-mute">
          <time dateTime={SUBSIDY_2027_UPDATED} className="ib">
            {formatDateJa(SUBSIDY_2027_UPDATED)}
          </time>
          に<Phrase>国土交通省・環境省・資源エネルギー庁の資料で確認しました。</Phrase>
        </p>
        <ul className="mt-6 flex flex-wrap gap-2" aria-label="このページの内容">
          {toc.map((t) => (
            <li key={t.id}>
              <a href={`#${t.id}`} className="chip">
                {t.label}
              </a>
            </li>
          ))}
        </ul>
      </PageHero>

      {/* 工事ごとの早見表 */}
      <section aria-labelledby="overview" className="section bg-white">
        <div className="container-x">
          <SectionHeading
            id="overview"
            eyebrow="2027年度の国の補助"
            title="工事ごとの早見表"
            align="center"
            lead="考えている工事から、使える見込みのある補助を探せます。金額は予算案の資料に書かれている上限や定額で、受け取れる額を約束するものではありません。"
          />
          <div className="mt-9" {...reveal(60)}>
            {/* スマホ：表だと金額の列が画面の外に出るので、工事ごとの並びにする */}
            <ul className="card divide-y divide-silver-200 px-5 sm:hidden">
              {overview.map((r) => (
                <li key={r.work} className="py-4">
                  <p className="font-heading text-[0.9375rem] font-bold leading-[1.6] text-navy-900">
                    <Phrase>{r.work}</Phrase>
                  </p>
                  <p className="num mt-1 text-[1.0625rem] font-semibold text-brand-700">{r.amount}</p>
                  <p className="mt-1 text-[0.8125rem] leading-[1.8] text-ink-body">{r.program}</p>
                  <p className="mt-1 text-[0.8125rem] leading-[1.8] text-ink-mute">{r.note}</p>
                </li>
              ))}
            </ul>
            {/* 横にスクロールする領域は、キーボードでも動かせるようにフォーカスを受ける */}
            <div className="table-wrap max-sm:hidden" tabIndex={0} role="region" aria-label="工事ごとの、2027年度の国の補助（予算案）">
              <table className="table-spec">
                <caption className="sr-only">工事ごとの、2027年度の国の補助（予算案）</caption>
                <thead>
                  <tr>
                    <th scope="col">考えている工事</th>
                    <th scope="col">補助の名前</th>
                    <th scope="col">金額（予算案）</th>
                    <th scope="col">気をつけること</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.map((r) => (
                    <tr key={r.work}>
                      <th scope="row" className="sm:!w-[13rem] sm:!whitespace-normal">
                        {r.work}
                      </th>
                      <td>{r.program}</td>
                      <td className="num whitespace-nowrap font-semibold text-brand-700">{r.amount}</td>
                      <td>{r.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-[0.8125rem] leading-[1.9] text-ink-mute">
              国土交通省・環境省・経済産業省の「住宅省エネ2027キャンペーン」としてまとめて案内される予定で、事業を組み合わせて使えるようにするとされています。
            </p>
          </div>
        </div>
      </section>

      {/* 窓の断熱 */}
      <section aria-labelledby="window" className="cv section band band-mist deco-tr">
        <div className="container-x">
          <SectionSplit
            heading={
              <>
                <SectionHeading id="window" eyebrow="環境省の事業" title="窓の断熱：先進的窓リノベ2027" lead="内窓の設置や窓の交換で、部屋の寒さ・暑さ・結露を減らす工事への補助です。" />
                <div className="mt-4 hidden lg:block" {...reveal(120, "pop")}>
                  <Illust image="ai/svc-window" width={160} className="h-auto w-36" />
                </div>
              </>
            }
          >
            {mado && <ProgramPanel subsidy={mado} />}
            <ul className="rows mt-6" {...reveal(80)}>
              {windowPoints.map((p) => (
                <li key={p.title} className="py-5">
                  <h3 className="text-base font-bold leading-[1.75]">
                    <Phrase>{p.title}</Phrase>
                  </h3>
                  <p className="mt-1.5 text-[0.9375rem] leading-[1.95]">{p.body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-6">
              <Link href="/service/window" className="link-arrow">
                <span>
                  <Phrase>窓の交換・内窓の設置</Phrase>
                </span>
                <Icon name="arrowRight" className="size-4" />
              </Link>
            </p>
          </SectionSplit>
        </div>
      </section>

      {/* 住みつぐエコリフォーム */}
      <section aria-labelledby="eco-reform" className="cv section bg-white">
        <div className="container-x">
          <SectionHeading
            id="eco-reform"
            eyebrow="国土交通省の事業"
            title="水まわりと断熱のリフォーム：住みつぐエコリフォーム"
            align="center"
            lead="「みらいエコ・ストック2027」のうち、いまある住宅のリフォームへの補助です。まず必須の工事を1つ以上行い、そのうえで、ほかの工事も対象に加わる仕組みです。"
          />
          <ul className="mt-10 grid gap-5 lg:grid-cols-2">
            {requiredWorks.map((w, i) => (
              <li key={w.title} className="card card-line border-t-4 !border-t-brand-500 p-5 sm:p-7" {...reveal(i * 80)}>
                <p>
                  <span className="tag tag-blue">{w.label}</span>
                </p>
                <h3 className="mt-3 text-lg font-black leading-snug">
                  <Phrase>{w.title}</Phrase>
                </h3>
                <p className="num mt-1.5 text-[1.375rem] font-semibold leading-tight text-brand-700">{w.limit}</p>
                <ul className="dash-list mt-4 space-y-1 text-[0.9375rem] leading-[1.9]">
                  {w.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
                <p className="mt-3 text-sm leading-[1.9] text-ink-mute">{w.note}</p>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-6 max-w-3xl rounded-2xl bg-cream px-6 py-5 text-[0.9688rem] leading-[1.95]" {...reveal(80)}>
            2つとも行うときの上限は、1戸あたり<strong className="marker">100万円</strong>です。長寿命化の工事をするときは30万円、インスペクション（建物の状況の調査）などをするときは10万円が、上限に加わる予定です。
          </p>

          <h3 className="h-sub mt-14 text-center" {...reveal()}>
            <Phrase>必須の工事とあわせて、対象になる工事の例</Phrase>
          </h3>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {togetherWorks.map((w, i) => {
              const s = w.service ? getService(w.service) : undefined;
              return (
                <li key={w.title} className="card card-line flex flex-col p-5 sm:p-6" {...reveal((i % 3) * 70)}>
                  <h4 className="text-[1.0313rem] font-bold leading-[1.6]">
                    <Phrase>{w.title}</Phrase>
                  </h4>
                  <p className="mt-2 text-[0.9375rem] leading-[1.9]">{w.body}</p>
                  {s && (
                    <p className="mt-auto pt-3">
                      <Link href={servicePath(s)} className="link-arrow !text-sm">
                        <span>
                          <Phrase>{s.name}</Phrase>
                        </span>
                        <Icon name="arrowRight" className="size-3.5" />
                      </Link>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          {eco && (
            <div className="mx-auto mt-10 max-w-[56rem]">
              <ProgramPanel subsidy={eco} />
              <p className="mt-4 text-[0.8125rem] leading-[1.9] text-ink-mute">
                みらいエコ・ストック2027には、環境省の「ZEHリノベ」（上限250万円／戸）と「断熱リフォーム」（冷暖房のエネルギーの削減率が15％以上の改修。上限は戸建て120万円／戸、共同住宅15万円／戸で、加算あり）も含まれています。住みつぐエコリフォームとは、条件が別の補助です。
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 工事の時期の条件 */}
      <section aria-labelledby="timing" className="cv section band band-cream deco-bl">
        <div className="container-x">
          <SectionSplit
            heading={
              <SectionHeading
                id="timing"
                eyebrow="着手の日と完了の日"
                color="sun"
                title="対象になる工事の時期"
                mark="工事の時期"
                lead="2026年12月25日以降に工事に着手し、2027年4月1日以降に工事が完了するものが対象になる予定です。窓・水まわり・給湯器のどれも同じです。国の資料には、調整中の印が付いています。"
              />
            }
          >
            <TimingChart />
            <p className="mt-5 text-[0.8125rem] leading-[1.9] text-ink-mute">
              どの日を「着手」「完了」と数えるかなどのくわしい決まりは、事務局の発表で確かめる必要があります。2026年度の事業（給湯省エネ2026・先進的窓リノベ2026・みらいエコ住宅2026のリフォーム）は、交付申請の期限が2026年12月31日です。
            </p>
          </SectionSplit>
        </div>
      </section>

      {/* 待つ工事・待たない工事 */}
      <section aria-labelledby="wait" className="cv section bg-white">
        <div className="container-x">
          <SectionHeading
            id="wait"
            eyebrow="進め方の考え方"
            title="春まで待つ工事と、待たずに直す工事"
            align="center"
            lead="補助に合わせて日程を決められる工事と、待つほうが困る工事があります。分けて考えると、無理のない計画になります。"
          />
          <ul className="mt-10 grid gap-5 lg:grid-cols-2">
            {waitCards.map((c, i) => (
              <li key={c.title} className={`card border-2 p-5 sm:p-8 ${c.tone === "plan" ? "border-brand-200" : "border-sun-300"}`} {...reveal(i * 90)}>
                <h3 className="text-[1.125rem] font-black leading-[1.6]">
                  <Phrase>{c.title}</Phrase>
                </h3>
                <ul className="dash-list mt-3 space-y-1.5 text-[0.9688rem] font-bold leading-[1.8] text-navy-900">
                  {c.items.map((it) => (
                    <li key={it}>
                      <Phrase>{it}</Phrase>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t-2 border-dotted border-silver-300 pt-4 text-[0.9375rem] leading-[1.95]">{c.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* いまできる準備 */}
      <section aria-labelledby="prepare" className="cv section band band-mist deco-tr">
        <div className="container-x">
          <SectionSplit
            heading={
              <>
                <SectionHeading id="prepare" eyebrow="発表の前にできること" color="navy" title="いまできる準備" lead="補助の内容が正式に決まる前でも、調べることと見積もりは進められます。" />
                <p className="mt-6">
                  <Link href={contactHref("reform")} className="btn btn-outline btn-sm">
                    <span>
                      <Phrase>現地調査・見積もりの相談</Phrase>
                    </span>
                    <Icon name="arrowRight" className="btn-arrow size-4" />
                  </Link>
                </p>
              </>
            }
          >
            <ol className="relative" {...reveal(60)}>
              {prepareSteps.map((s, i) => (
                <li key={s.title} className="relative flex gap-4 pb-4 last:pb-0 sm:gap-5">
                  {i < prepareSteps.length - 1 && <span className="absolute bottom-0 left-[1.0625rem] top-9 w-0.5 bg-brand-200" aria-hidden="true" />}
                  <span className="num relative grid size-9 shrink-0 place-items-center rounded-full bg-brand-600 text-base font-semibold text-white shadow-card">{i + 1}</span>
                  <div className="card card-line flex-1 px-5 py-4">
                    <h3 className="text-base font-bold leading-[1.7]">
                      <Phrase>{s.title}</Phrase>
                    </h3>
                    <p className="mt-1 text-[0.9375rem] leading-[1.9]">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <FieldNote label="見積書で確かめておくこと" pose="illust/pose-calc" className="mt-8">
              補助を引く前の金額、窓や設備の型番、工事を始める日と終わる日の3つです。発表のあとに条件と照らし合わせるとき、この3つがそろっていると、対象になるかをすぐに調べられます。
            </FieldNote>
          </SectionSplit>
        </div>
      </section>

      {/* 給湯器・蓄電池（専門サイト）と、賃貸の集合住宅 */}
      <section aria-labelledby="equipment" className="cv section bg-white">
        <div className="container-x">
          <SectionHeading
            id="equipment"
            eyebrow="設備ごとの案内"
            title="給湯器・太陽光・蓄電池の補助"
            align="center"
            lead="設備の補助は、機種の条件と申請の順番が細かく分かれています。くわしい内容は、当社の専門サイトにまとめています。"
          />
          <div className="mt-9 grid gap-5 xl:grid-cols-2">
            {equipmentLinks.map((e) => (
              <SpecialtySiteBanner key={e.site} site={e.site} compact mascot="point" title={e.title} note={e.note} links={e.links} />
            ))}
          </div>
          {chintai && (
            <div className="mt-12">
              <SectionSplit
                heading={
                  <SectionHeading
                    as="h3"
                    title="賃貸アパート・マンションのオーナーの方へ"
                    lead="賃貸の集合住宅では、従来型の給湯器をエコジョーズ・エコフィールに取り替える工事にも、国の補助が予定されています。ご自宅（戸建て・分譲マンション）は対象外です。"
                  />
                }
              >
                <ProgramPanel subsidy={chintai} headingLevel="h4" />
              </SectionSplit>
            </div>
          )}
        </div>
      </section>

      {/* 横浜市の制度 */}
      <section aria-labelledby="city" className="cv section band band-paper">
        <div className="container-x">
          <SectionSplit heading={<SectionHeading id="city" eyebrow="国の補助のほかに" title="横浜市の制度のいま" lead="2027年度（令和9年度）に続くかどうかは、どちらもまだ発表されていません。" />}>
            <ul className="rows" {...reveal(60)}>
              {city.map((s) => {
                const state = subsidyState(s);
                return (
                  <li key={s.id} className="py-5">
                    <p>
                      <span className={`tag ${state.status === "open" ? "!bg-brand-600" : "!bg-silver-600"}`}>{state.label}</span>
                    </p>
                    <h3 className="mt-2 text-base font-bold leading-[1.75]">
                      <Phrase>{s.name}</Phrase>
                    </h3>
                    <p className="mt-1 text-[0.9375rem] leading-[1.95]">{s.summary}</p>
                    <p className="mt-1.5 text-sm leading-[1.9] text-ink-mute">
                      {state.text}（{formatDateJa(s.checkedAt)}に市のページで確認）
                    </p>
                  </li>
                );
              })}
            </ul>
            <p className="mt-6">
              <Link href="/area/yokohama#subsidy" className="link-arrow">
                <span>
                  <Phrase>横浜市の制度の金額と条件</Phrase>
                </span>
                <Icon name="arrowRight" className="size-4" />
              </Link>
            </p>
          </SectionSplit>
        </div>
      </section>

      {/* よくある質問 */}
      <section aria-labelledby="faq" className="cv section bg-white">
        <div className="container-x">
          <SectionSplit
            heading={
              <>
                <SectionHeading id="faq" eyebrow="よくある質問" title="2027年度の補助金のよくある質問" />
                <div className="mt-4 hidden lg:block" {...reveal(120, "pop")}>
                  <Illust image="illust/people-woman-think" width={152} className="h-auto w-32 animate-float-slow" />
                </div>
              </>
            }
          >
            <div {...reveal(60)}>
              <FaqList faqs={faqs} />
            </div>
          </SectionSplit>
        </div>
      </section>

      {/* 関連するサービス・コラム・出典 */}
      <section aria-labelledby="related" className="cv section band band-paper">
        <div className="container-x space-y-14">
          <SectionSplit heading={<SectionHeading id="related" eyebrow="あわせて" color="navy" title="関連する工事とコラム" />}>
            <ul className="grid gap-3 sm:grid-cols-2" {...reveal(60)}>
              {related.map((s) => (
                <li key={s.slug}>
                  <ServiceTile service={s} />
                </li>
              ))}
            </ul>
            {columns.length > 0 && (
              <ul className="mt-6 space-y-1.5 text-[0.9375rem] leading-[1.85]" {...reveal(80)}>
                {columns.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/blog/${p.slug}`} className="text-link">
                      {p.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </SectionSplit>

          <SectionSplit heading={<SectionHeading title="出典と確認日" />}>
            <div className="card card-line px-5 py-5 sm:px-7 sm:py-6" {...reveal(60)}>
              <p className="text-[0.9375rem] leading-[1.95]">
                このページは、{formatDateJa(SUBSIDY_2027_UPDATED)}に、次の公式の資料を読んで書きました。予算の成立や受付の開始が発表されたら、内容を確かめ直して書き直します。申し込む前に、最新の内容を公式のページでご確認ください。
              </p>
              <ul className="mt-3 text-sm">
                {sources2027.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-link inline-flex items-center gap-1 py-1.5">
                      {s.label}
                      <Icon name="arrowUpRight" className="size-3" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </SectionSplit>
        </div>
      </section>

      <CtaBand
        id="cta-subsidy-2027"
        topic="reform"
        title="補助を見すえた現地調査・お見積もり"
        lead="窓の寸法や設備の型番を現地で確かめ、内訳の分かる見積書を無料でお出しします。工事の日は、補助の発表を見てから決められます。急いで直したい工事は、待たずに進める方法をご案内します。"
      />

      <JsonLd
        data={pageArticleSchema({
          path: SUBSIDY_2027_PATH,
          headline: TITLE,
          description: DESCRIPTION,
          publishedAt: SUBSIDY_2027_PUBLISHED,
          updatedAt: SUBSIDY_2027_UPDATED,
          section: "補助金・支援制度",
          keywords: keywordsFor(SUBSIDY_2027_PATH) ?? [],
          about: ["先進的窓リノベ2027", "みらいエコ・ストック2027", "住宅省エネ2027キャンペーン"],
          citations: sources2027.map((s) => s.url),
        })}
      />
      <JsonLd data={faqSchema(faqs)} />
    </>
  );
}
