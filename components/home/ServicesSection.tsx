import Link from "next/link";
import { ServiceTile } from "@/components/cards/ServiceCard";
import { SpecialtySiteBanner } from "@/components/sections/SpecialtySiteBanner";
import { Icon } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { Phrase } from "@/components/ui/Phrase";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { getService, mainServices, servicePath, services, withChildren, type ServiceCategoryId } from "@/data/services";
import { AIRCON_PAGES, BOILER_PAGES, SOLAR_PAGES } from "@/data/specialty";
import { homeDigest, SUBSIDY_2027_PATH, SUBSIDY_2027_UPDATED } from "@/data/subsidy-2027";
import { reveal } from "@/lib/reveal";
import { formatDateJa } from "@/lib/seo";

/**
 * 事業内容（トップページでサービスを紹介するのは、この区画の1か所だけ）。
 *
 * 最初に、家の断面のイラストで「家の中から外まわりまで頼める」ことを1枚で見せ、
 * そのあと、サービスを3つのまとまりに分けて「短い説明＋サービスへのリンク（工事のイラストつき）」で並べる。
 * くわしい内容は各サービスページに任せる。当社の現場の写真は、すぐ下の「施工事例」で見せる（この区画では使わない）。
 * 住宅設備のまとまりには給湯器専門サイトとエアコン専門サイト、
 * 省エネ・創エネ設備のまとまりには太陽光発電・蓄電池の専門サイトの案内を添える（どれも同じ会社。data/specialty.ts）。
 * 最後に、2027年度の国の補助（予算案）の抜粋を1つ出す（data/subsidy-2027.ts。それまでは「省エネ・創エネ設備」に給湯省エネ2026事業を出していた）。
 * 同じサービスの一覧を、ページの中で繰り返さないこと。
 */
type Block = {
  id: string;
  /** 題名の上の小さなラベル */
  tag: string;
  title: string;
  body: string;
  categories: ServiceCategoryId[];
  /** 画面の外にあるあいだの仮の高さ（スマホ・タブレット・PC の実際の高さ。並ぶ数を変えたら測り直す） */
  size?: string;
};

const BLOCKS: Block[] = [
  {
    id: "equipment",
    tag: "毎日使う設備",
    title: "住宅設備",
    body: "給湯器・エアコン・トイレ・コンロなど、毎日使う設備の交換と修理です。お湯の温度が安定しない、エアコンの効きが悪いといった段階でご相談いただければ、機種と日程を落ち着いて決められます。",
    categories: ["equipment"],
  },
  {
    id: "energy",
    tag: "つくる・ためる",
    title: "省エネ・創エネ設備",
    body: "ハイブリッド給湯器、太陽光発電、蓄電池の設置です。屋根の向き、設置スペース、いまの電気とガスの使い方を確かめたうえで、合う機器をご提案します。",
    categories: ["energy"],
    size: "[contain-intrinsic-size:auto_1050px] sm:[contain-intrinsic-size:auto_780px] lg:[contain-intrinsic-size:auto_530px]",
  },
  {
    id: "exterior",
    tag: "家の外まわり・内装",
    title: "外装・リフォーム・外構",
    body: "外壁・屋根の塗装、水まわりと内装のリフォーム、内窓の設置と窓の交換、畳・襖の張り替え、リフォームに伴う解体、庭木の手入れやウッドデッキの設置です。解体・設備・仕上げを同じ窓口でお受けするので、工程ごとに話を伝え直す手間がかかりません。",
    categories: ["exterior", "reform", "site"],
    size: "[contain-intrinsic-size:auto_1310px] sm:[contain-intrinsic-size:auto_745px] lg:[contain-intrinsic-size:auto_550px]",
  },
];

/**
 * 家の断面のイラスト（ai/house-overview）の上に置く、工事の名前の札（広い画面だけ）。
 * 位置はイラストの中の場所（左上を 0%）。イラストを作り直したら、位置を合わせ直す。
 */
const PINS: { slug: string; label: string; x: number; y: number }[] = [
  { slug: "solar", label: "太陽光発電", x: 52, y: 13 },
  { slug: "exterior-painting", label: "外壁塗装", x: 13, y: 33 },
  { slug: "bathroom", label: "浴室", x: 31, y: 35 },
  { slug: "reform", label: "リフォーム", x: 64, y: 30 },
  { slug: "window", label: "窓・内窓", x: 85, y: 24 },
  { slug: "kitchen", label: "キッチン", x: 38, y: 66 },
  { slug: "air-conditioner", label: "エアコン", x: 60, y: 47 },
  { slug: "toilet", label: "トイレ", x: 72, y: 62 },
  { slug: "water-heater", label: "給湯器", x: 83, y: 47 },
  { slug: "ecocute", label: "エコキュート", x: 91, y: 66 },
  { slug: "storage-battery", label: "蓄電池", x: 13, y: 70 },
  { slug: "garden", label: "造園・外構", x: 33, y: 82 },
];

export function ServicesSection() {
  return (
    <section aria-labelledby="home-services" className="section bg-white">
      <div className="container-x">
        <SectionHeading
          id="home-services"
          eyebrow="サービス"
          title="事業内容"
          align="center"
          lead={`給湯器やエアコンの交換から、太陽光発電、外壁の塗り替え、リフォーム、庭の手入れまで、${services.length}の工事をお引き受けしています。どの工事も、現地で設置場所と使い方を確認してからご提案します。`}
        />

        {/* 家の断面のイラスト（家の中から外まわりまで、どこを頼めるか） */}
        <figure className="overview mx-auto mt-10 max-w-[64rem] lg:mt-12" {...reveal(60, "pop")}>
          <div className="relative">
            {/* 幅は画面に合わせて変わるので、写真と同じく sizes で必要な大きさだけ読む */}
            <Photo image="ai/house-overview" sizes="(min-width: 1104px) 1024px, calc(100vw - 2.5rem)" quality={75} alt="家の断面のイラスト。屋根の太陽光パネル、外壁の塗装の足場、浴室、寝室、キッチン、リビングのエアコン、トイレ、外の給湯器とエコキュート、蓄電池、庭とウッドデッキ" />
            <ul className="overview-pins" aria-label="イラストの中の工事">
              {PINS.map((p) => {
                const s = getService(p.slug);
                if (!s) return null;
                return (
                  <li key={p.slug} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                    <Link href={servicePath(s)} className="overview-pin">
                      {p.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <figcaption className="mt-3 text-center text-xs text-ink-mute">
            <Phrase>家の中から外まわりまで、住まいの工事をまとめてお受けしています（イラストはイメージです）</Phrase>
          </figcaption>
        </figure>

        <div className="mt-14 space-y-14 lg:mt-20 lg:space-y-20">
          {BLOCKS.map((b) => {
            // 住宅リフォームの下のページ（浴室・キッチン・洗面）も、親のすぐあとに並べる
            const list = withChildren(mainServices.filter((s) => b.categories.includes(s.category)));
            return (
              // 2つめからのまとまりは画面の外なので、組み立てを後回しにする（-mx-3 px-3 は、札の影が端で切れないための余白）
              <div key={b.id} className={b.size ? `cv -mx-3 px-3 ${b.size}` : undefined}>
                {/* まとまりの見出しと説明（広い画面では横に並べる） */}
                <div className="grid gap-x-14 gap-y-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-end" {...reveal(0)}>
                  <div>
                    <p>
                      <span className="tag tag-blue">{b.tag}</span>
                    </p>
                    <h3 className="h-sub mt-3 !text-[1.5rem] sm:!text-[1.75rem]">
                      <Phrase>{b.title}</Phrase>
                    </h3>
                  </div>
                  <p className="text-[0.9375rem] leading-[2]">{b.body}</p>
                </div>

                <ul className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3" {...reveal(80)}>
                  {list.map((s) => (
                    <li key={s.slug}>
                      <ServiceTile service={s} headingLevel="h4" />
                    </li>
                  ))}
                </ul>

                {/* 給湯器は、機種・補助金をくわしく扱う専門サイトがある（data/specialty.ts） */}
                {b.id === "equipment" && (
                  <SpecialtySiteBanner
                    site="boiler"
                    compact
                    className="mt-5"
                    mascot="wave"
                    title="給湯器の機種と補助金は、専門サイトでくわしく"
                    note="ガス給湯器・エコキュート・ハイブリッド給湯器の機種を、型番と仕様で比べられます。使える補助金もまとめています。"
                    links={[BOILER_PAGES.products, BOILER_PAGES.subsidy]}
                  />
                )}

                {/* エアコンは、家庭用・業務用の工事をくわしく扱う専門サイトがある（data/specialty.ts） */}
                {b.id === "equipment" && (
                  <SpecialtySiteBanner
                    site="aircon"
                    compact
                    className="mt-5"
                    mascot="wave"
                    title="エアコン工事は、専門サイトでくわしく"
                    note="家庭用・業務用エアコンの取り付け・交換・修理と、TESエアコン・ガスエアコンからの交換をまとめています。写真を送るだけの、かんたん見積もりもできます。"
                    links={[AIRCON_PAGES.home, AIRCON_PAGES.business]}
                  />
                )}

                {/* 横浜市の太陽光発電・蓄電池は、同じ会社の専門サイトが受け持つ（data/specialty.ts。2026-12-21 から） */}
                {b.id === "energy" && (
                  <SpecialtySiteBanner
                    site="solar"
                    compact
                    className="mt-5"
                    mascot="wave"
                    title="太陽光発電・蓄電池は、専門サイトでくわしく"
                    note="横浜市の戸建て住宅に向けた、当社の太陽光発電・蓄電池の専門サイトです。横浜市・神奈川県・国の制度の受付状況と申請の順番、太陽光と蓄電池の組み合わせ方をまとめています。"
                    links={[SOLAR_PAGES.subsidy, SOLAR_PAGES.solarBattery]}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* 2027年度の国の補助（予算案）。どの工事にも関わるので、3つのまとまりのあとに1つだけ出す（くわしくは /subsidy/2027） */}
        <div className="card-pop mt-14 grid gap-x-8 gap-y-5 border-2 border-sun-300 p-5 sm:p-7 lg:mt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center" {...reveal(80)}>
          <div>
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold text-ink-mute">
              <span className="tag !bg-sun-400 !text-navy-900">予算案</span>
              2027年度（令和9年度）の国の補助
            </p>
            <h3 className="mt-2.5 font-heading text-lg font-black leading-[1.6] text-navy-900 sm:text-[1.25rem]">
              <Phrase>窓・水まわり・給湯器の工事に、国の補助が予定されています</Phrase>
            </h3>
            <p className="mt-2 text-[0.875rem] leading-[1.95] text-ink-body">
              対象は、2026年12月25日以降に着手し、2027年4月1日以降に完了する工事の予定です。急いで3月中に終えると、対象から外れることがあります。国会で予算が成立することが前提です。
              <span className="ib">（{formatDateJa(SUBSIDY_2027_UPDATED)}に公式の資料で確認）</span>
            </p>
            <Link href={SUBSIDY_2027_PATH} className="link-arrow mt-3 !text-sm">
              <span>
                <Phrase>2027年度のリフォーム補助金</Phrase>
              </span>
              <Icon name="arrowRight" className="size-3.5" />
            </Link>
          </div>
          {/* 狭い画面では、金額が箱からはみ出すので、1行ずつ（項目名｜金額）に並べる */}
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
            {homeDigest.map((d) => (
              <div key={d.label} className="flex items-center justify-between gap-3 rounded-2xl bg-mist px-4 py-3 sm:flex-col sm:justify-center sm:gap-1.5 sm:px-2 sm:py-4 sm:text-center">
                <dt className="text-xs font-bold leading-snug text-navy-900">
                  <Phrase>{d.label}</Phrase>
                </dt>
                <dd className="num whitespace-nowrap text-[1rem] font-semibold leading-tight text-brand-700 xl:text-[1.125rem]">{d.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="mt-12 text-center lg:mt-16" {...reveal()}>
          <Link href="/service" className="btn btn-outline">
            <span><Phrase>サービス一覧</Phrase></span>
            <Icon name="arrowRight" className="btn-arrow size-4" />
          </Link>
        </p>
      </div>
    </section>
  );
}
