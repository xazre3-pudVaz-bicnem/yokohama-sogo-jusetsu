import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { Icon } from "@/components/ui/Icon";
import { LineIcon } from "@/components/ui/LineIcon";
import { mainNav, subNav, serviceNav } from "@/lib/nav";
import { siteConfig, primaryPhone, telHref, lineUrl, receptionHours } from "@/lib/site";
import { Phrase, phrases } from "@/components/ui/Phrase";

/**
 * ヘッダー。
 * - 上段（PC のみ・スクロールで隠れる）：対応エリアの一言と補助メニュー
 * - 下段（常に上部に固定）：ロゴ／主メニュー／電話番号／お問い合わせ
 * 「サービス」はホバー・フォーカスで全サービスの一覧が開く（JS なしで動く）。
 * スマホのメニューは MobileMenu（クライアントコンポーネント）。メニューの中身は props で渡し、
 * データファイルをブラウザ側のバンドルに含めない。
 *
 * サービスの一覧（メガメニュー）の組み方
 * - 文字と細い線だけで組む（アイコンや色分けは使わない）。
 * - サービスの数は分類ごとに違う（7・3・2・6・2）。列の高さをそろえるため、
 *   数の多い「住宅設備」は2列に分け、数の少ない「外装」と「外構・解体」は1つの列に重ねる。
 *   「リフォーム」は、下のページ（浴室・キッチン・洗面）が入って6つになったので、1つの列を使う（2026-12-27）。
 */
const MEGA_COLUMNS: string[][] = [["equipment"], ["energy"], ["exterior", "site"], ["reform"]];

/** スマホのメニューの項目。MobileMenu は "use client" なので、文字はここ（サーバー側）で文節に区切って渡す（BudouX をブラウザに送らない） */
const withParts = (links: { href: string; label: string }[]) => links.map((l) => ({ href: l.href, parts: phrases(l.label) }));

export function Header() {
  const phone = primaryPhone();
  const hours = receptionHours();
  const line = lineUrl();
  const category = (id: string) => serviceNav.find((c) => c.id === id);

  return (
    <>
      {/* data-ga-location：この帯は header 要素の外にあるため、アクセス解析で「ヘッダーから押された」と数える目印を付ける */}
      <nav aria-label="サブメニュー" className="hidden bg-navy-950 text-white lg:block" data-ga-location="header">
        <div className="container-x flex h-9 items-center justify-between text-xs tracking-wider">
          {/* 幅の狭い画面（1280px 未満）では、右の項目が収まるよう、この一言を出さない。
              帯の幅は 1280px 以上でも 1104px で止まるので、専門サイトが3つになった 2026-11-04 から「神奈川・東京エリア対応」は外した
              （フッターと対応エリアのページにある）。それでも入りきらないときは、右の項目を折り返さず、この一言を省略する */}
          <p className="hidden min-w-0 truncate text-silver-200 xl:block">
            {siteConfig.primaryArea.city}
            {siteConfig.primaryArea.ward}の住宅設備・リフォーム
          </p>
          <ul className="ml-auto flex shrink-0 items-center gap-4">
            {subNav.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-flex items-center whitespace-nowrap py-2 text-silver-200 transition-colors hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
            {/* 同じ会社の専門サイト（給湯器・エアコン・太陽光発電と蓄電池。data/specialty.ts） */}
            {Object.values(siteConfig.specialtySites).map((site) => (
              <li key={site.url}>
                <a href={site.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 whitespace-nowrap py-2 text-silver-200 transition-colors hover:text-white">
                  {site.navLabel}
                  <Icon name="arrowUpRight" className="size-3" />
                </a>
              </li>
            ))}
            {line && (
              <li>
                <a href={line} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 whitespace-nowrap py-2 text-silver-200 transition-colors hover:text-white" data-cv="line">
                  <LineIcon onDark className="size-4" />
                  LINE
                </a>
              </li>
            )}
            {siteConfig.social.instagram && (
              <li>
                <a href={siteConfig.social.instagram} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 whitespace-nowrap py-2 text-silver-200 transition-colors hover:text-white">
                  <Icon name="instagram" className="size-4" />
                  Instagram
                </a>
              </li>
            )}
          </ul>
        </div>
      </nav>

      <header className="sticky top-0 z-50 border-b border-silver-200 bg-white">
        <div className="container-x relative flex h-16 items-center justify-between gap-2 max-[359px]:px-4 sm:gap-4 lg:h-[4.5rem]">
          <Logo priority />

          <nav aria-label="メインメニュー" className="hidden h-full lg:block">
            <ul className="flex h-full items-stretch">
              {mainNav.map((l) => {
                const isService = l.href === "/service";
                return (
                  <li key={l.href} className={`flex ${isService ? "group/mega" : ""}`}>
                    <Link
                      href={l.href}
                      className="relative flex items-center gap-1 whitespace-nowrap px-3 text-[0.9375rem] font-bold tracking-wider text-navy-900 transition-colors hover:text-brand-700 xl:px-4"
                    >
                      {l.label}
                      {isService && <Icon name="chevronDown" className="size-3.5 text-silver-500 transition-transform duration-300 group-hover/mega:rotate-180" />}
                    </Link>
                    {isService && (
                      <div className="invisible absolute inset-x-0 top-full z-40 px-[clamp(1.25rem,4vw,2.5rem)] opacity-0 transition-[opacity,visibility] duration-200 group-focus-within/mega:visible group-focus-within/mega:opacity-100 group-hover/mega:visible group-hover/mega:opacity-100">
                        <div className="card-pop mx-auto max-w-[64rem] rounded-t-none border border-t-0 border-silver-200 px-8 pb-5 pt-7">
                          <div className="grid grid-cols-[2.5fr_1fr_1fr_1fr] gap-x-9">
                            {MEGA_COLUMNS.map((ids) => (
                              <div key={ids.join("-")} className="space-y-6">
                                {ids.map((id) => {
                                  const cat = category(id);
                                  if (!cat) return null;
                                  const wide = cat.id === "equipment";
                                  return (
                                    <div key={cat.id}>
                                      <p className="border-b-2 border-brand-500 pb-2 font-heading text-[0.8125rem] font-bold tracking-[0.08em] text-brand-700">{cat.name}</p>
                                      <ul className={wide ? "grid grid-cols-2 gap-x-7" : ""}>
                                        {cat.links.map((s) => (
                                          <li key={s.href} className="border-b-2 border-dotted border-silver-200">
                                            <Link href={s.href} className="block py-2.5 text-[0.9375rem] font-bold leading-snug text-navy-900 transition-colors hover:text-brand-700">
                                              <Phrase>{s.label}</Phrase>
                                            </Link>
                                          </li>
                                        ))}
                                      </ul>
                                    </div>
                                  );
                                })}
                              </div>
                            ))}
                          </div>
                          <p className="mt-5 text-right">
                            <Link href="/service" className="inline-flex items-center gap-1.5 text-[0.8125rem] font-bold tracking-wider text-navy-900 transition-colors hover:text-brand-700">
                              サービス一覧
                              <Icon name="arrowRight" className="size-3.5" />
                            </Link>
                          </p>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            {phone && (
              <a href={telHref(phone)} className="hidden whitespace-nowrap text-right leading-tight xl:block" data-cv="tel">
                <span className="num block text-[1.375rem] font-medium tracking-wider text-navy-900">{phone}</span>
                {hours && <span className="block text-[0.6875rem] tracking-wider text-ink-mute">受付 {hours}</span>}
              </a>
            )}
            {phone && (
              <a
                href={telHref(phone)}
                className="grid size-11 place-items-center rounded-sm border border-silver-300 text-navy-900 sm:hidden"
                aria-label={`電話で相談する（${phone}）`}
                data-cv="tel"
              >
                <Icon name="phone" className="size-5" />
              </a>
            )}
            <Link href="/contact" className="btn btn-primary btn-sm hidden sm:inline-flex">
              <span><Phrase>お問い合わせ</Phrase></span>
            </Link>
            <MobileMenu
              main={withParts(mainNav)}
              sub={withParts(subNav)}
              services={serviceNav.map((c) => ({ name: c.name, links: withParts(c.links) }))}
              sites={Object.values(siteConfig.specialtySites).map((s) => ({ url: s.url, parts: phrases(s.label), about: phrases(s.about) }))}
              phone={phone}
              telHref={telHref(phone)}
              hours={hours}
              instagram={siteConfig.social.instagram}
              line={line}
            />
          </div>
        </div>
      </header>
    </>
  );
}
