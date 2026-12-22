import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand } from "@/components/sections/CtaBand";
import { Icon } from "@/components/ui/Icon";
import { PageHero } from "@/components/ui/PageHero";
import { Illust } from "@/components/ui/Photo";
import { Phrase } from "@/components/ui/Phrase";
import { SectionHeading, SectionSplit } from "@/components/ui/SectionHeading";
import { flowSpot, flowSteps } from "@/data/company";
import { reveal } from "@/lib/reveal";
import { keywordsFor } from "@/data/seo-keyword-map";
import { buildMetadata } from "@/lib/seo";

/**
 * お問い合わせ〜工事完了までの流れ
 * 役割：はじめて工事を頼む人に、進め方と、各段階で用意するものを伝える（不安を減らし、問い合わせにつなげる）。
 * 取りにいく検索語と検索意図は data/seo-keyword-map.ts に書く。
 * 順番のある内容なので、番号を付ける。人物のイラストは、手順を説明するこのページにだけ、小さく添えている。
 */
export const metadata: Metadata = buildMetadata({
  title: "工事の流れ｜お問い合わせから完了まで",
  description:
    "横浜総合住設にご相談いただいてから、工事が完了するまでの流れです。お問い合わせ、現地調査、お見積もり、ご契約、施工、お引き渡しまで。それぞれの段階で用意していただくものも合わせてご案内します。",
  path: "/flow",
  keywords: keywordsFor("/flow"),
});

const NOTES = [
  { title: "お見積もりまでは無料です", body: "現地調査とお見積もりに費用はかかりません。内容をご覧になってから、頼むかどうかをお決めください。" },
  { title: "写真があると、話が早く進みます", body: "機器の型番のシールと、設置場所の全体が分かる写真をお送りいただくと、現地調査の前に必要な工事の見当がつきます。" },
  { title: "補助金は、工事の前にご相談を", body: "制度によっては、契約や着工の前に申請が必要です。使いたい制度がある場合は、最初のご相談のときにお知らせください。" },
];

export default function FlowPage() {
  return (
    <>
      <PageHero
        illust="illust/people-couple-clipboard"
        title="工事の流れ"
        lead="ご相談から工事の完了までを8つの段階に分けて、それぞれで行うことと、ご用意いただくものをご案内します。"
        crumbs={[{ name: "工事の流れ", href: "/flow" }]}
      >
        <ol className="mt-7 flex flex-wrap gap-2">
          {flowSteps.map((s, i) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="chip">
                <span className="num font-semibold text-brand-700">{i + 1}</span>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </PageHero>

      <section aria-label="工事の流れ" className="section bg-white">
        <div className="container-x">
          <ol className="relative mx-auto max-w-[56rem]">
            {flowSteps.map((s, i) => (
              <li key={s.id} id={s.id} className="relative flex scroll-mt-28 gap-3.5 pb-6 last:pb-0 max-[359px]:gap-2.5 sm:gap-6" {...reveal()}>
                {i < flowSteps.length - 1 && <span className="absolute bottom-0 left-[1.3125rem] top-11 w-0.5 bg-brand-200 sm:left-[1.6875rem] sm:top-14" aria-hidden="true" />}
                <span className="num relative grid size-11 shrink-0 place-items-center rounded-full bg-brand-600 text-lg font-semibold text-white shadow-card sm:size-14 sm:text-xl">{i + 1}</span>
                <div className="card card-line grid flex-1 gap-x-6 px-5 py-5 max-[359px]:px-4 sm:grid-cols-[1fr_7rem] sm:px-7 sm:py-6">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-[1.25rem] font-black leading-snug max-[359px]:text-[1.125rem] sm:text-[1.375rem]">
                        <Phrase>{s.title}</Phrase>
                      </h2>
                      {/* 狭い画面では、工程のイラストを見出しの右に小さく出す */}
                      <span className="spot-step sm:hidden" aria-hidden="true">
                        <Illust image={flowSpot(s.id)} width={64} className="spot-img" />
                      </span>
                    </div>
                    <p className="mt-2">
                      <span className="tag tag-blue">
                        <span>
                          <Phrase>{s.lead}</Phrase>
                        </span>
                      </span>
                    </p>
                    <p className="mt-3 text-[0.9688rem] leading-[2.05]">{s.body}</p>
                    {s.prepare && (
                      <div className="mt-4 rounded-2xl bg-cream px-5 py-4">
                        <p className="font-heading text-[0.8125rem] font-bold text-navy-900">
                          <Phrase>ご用意いただくとよいもの</Phrase>
                        </p>
                        <ul className="dash-list mt-1.5 space-y-1 text-[0.9375rem]">
                          {s.prepare.map((p) => (
                            <li key={p}>
                              <Phrase>{p}</Phrase>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                  <div className="hidden self-start sm:block" aria-hidden="true">
                    <span className="spot-step spot-step-lg ml-auto">
                      <Illust image={flowSpot(s.id)} width={112} className="spot-img" />
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="flow-notes" className="cv section band band-mist deco-tr">
        <div className="container-x">
          <SectionSplit heading={<SectionHeading id="flow-notes" eyebrow="お願い" color="navy" title="ご相談の前に" />}>
            <ul className="rows" {...reveal(60)}>
              {NOTES.map((n) => (
                <li key={n.title} className="grid gap-x-9 gap-y-1.5 py-5 md:grid-cols-[17rem_1fr]">
                  <h3 className="text-base font-bold leading-[1.75]">
                    <Phrase>{n.title}</Phrase>
                  </h3>
                  <p className="text-[0.9375rem] leading-[1.95]">{n.body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-7 flex flex-wrap gap-x-9 gap-y-3">
              <Link href="/faq" className="link-arrow">
                <span><Phrase>よくある質問</Phrase></span>
                <Icon name="arrowRight" className="size-4" />
              </Link>
              <Link href="/service" className="link-arrow">
                <span><Phrase>サービス一覧</Phrase></span>
                <Icon name="arrowRight" className="size-4" />
              </Link>
            </p>
          </SectionSplit>
        </div>
      </section>

      <CtaBand id="cta-flow" />
    </>
  );
}
