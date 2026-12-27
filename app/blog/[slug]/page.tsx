import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdownBody } from "@/components/blog/MarkdownBody";
import { PostRow } from "@/components/cards/PostCard";
import { ServiceTile } from "@/components/cards/ServiceCard";
import { WorkCard, WorkFeature } from "@/components/cards/WorkCard";
import { CtaBand } from "@/components/sections/CtaBand";
import { SpecialtySiteBanner } from "@/components/sections/SpecialtySiteBanner";
import { airconLinkForPost, boilerLinkForPost, solarLinkForPost } from "@/data/specialty";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { FaqList } from "@/components/ui/FaqList";
import { Icon } from "@/components/ui/Icon";
import { LineIcon } from "@/components/ui/LineIcon";
import { PhotoFill } from "@/components/ui/Photo";
import { fitToScreen, Phrase } from "@/components/ui/Phrase";
import { Chunks } from "@/components/ui/Chunks";
import { SectionHeading, SectionSplit } from "@/components/ui/SectionHeading";
import { getArea } from "@/data/areas";
import { creditOf } from "@/data/company";
import { getService } from "@/data/services";
import { endedSubsidiesIn } from "@/data/subsidies";
import { worksByService } from "@/data/works";
import { getAllPosts, getPost, getRelatedPosts } from "@/lib/blog";
import { isContactFormShown } from "@/lib/contact";
import { contactHref } from "@/lib/contact-fields";
import { img } from "@/lib/images";
import { reveal } from "@/lib/reveal";
import { blogPostingSchema, faqSchema } from "@/lib/schema";
import { buildMetadata, formatDateJa } from "@/lib/seo";
import { primaryPhone, siteConfig, telHref, lineUrl } from "@/lib/site";

/**
 * コラムの記事ページ（content/blog/<slug>.md の1ファイルが1ページ）。
 * 役割：1つの検索意図に答える。答えたあと、サービスページ・施工事例・地域ページへ送る。
 * 構造化データ：BlogPosting、FAQPage（この記事に表示している質問だけ）、BreadcrumbList。
 * 問い合わせの案内は、本文を読み終えたところに1か所だけ（ほかはヘッダーとページの最後・スマホの固定ボタン）。
 * どれも、フォームの「相談したい工事」を、この記事の最初のサービスにしておく（lib/contact-fields.ts の contactHref）。
 * 記事は content/blog（Git）と Vercel Blob（2026-12-07 からの自動投稿）の両方。ビルドの後に Blob に足された記事も表示できるように、
 * dynamicParams は true（無い slug は notFound で 404）。公開の合図（Cron の revalidatePath）と1時間ごとに描き直す。
 */
export async function generateStaticParams() {
  return (await getAllPosts()).map((p) => ({ slug: p.slug }));
}

export const dynamicParams = true;
export const revalidate = 3600;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getPost(await getAllPosts(), slug);
  if (!p) return {};
  const cover = img(p.photo.image);
  return buildMetadata({
    title: p.title,
    description: p.description,
    path: `/blog/${p.slug}`,
    keywords: p.keywords,
    type: "article",
    publishedTime: p.publishedAt,
    modifiedTime: p.updatedAt,
    section: p.cluster.name,
    tags: p.keywords,
    image: { src: cover.src, width: cover.width, height: cover.height, alt: p.title },
  });
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const all = await getAllPosts();
  const p = getPost(all, slug);
  if (!p) notFound();

  const relatedServices = p.relatedServices.map(getService).filter((s) => s !== undefined);
  const primary = relatedServices[0];
  const form = isContactFormShown();
  const line = lineUrl();
  const phone = primaryPhone();
  const boilerLink = boilerLinkForPost(p);
  const airconLink = boilerLink ? null : airconLinkForPost(p);
  const solarLink = boilerLink || airconLink ? null : solarLinkForPost(p);
  const relatedAreas = p.relatedAreas.map(getArea).filter((a) => a !== undefined);
  const works = relatedServices.length ? worksByService(relatedServices[0].slug).slice(0, 3) : [];
  const relatedPosts = getRelatedPosts(all, p, 3);
  const cover = img(p.photo.image);
  const coverCredit = creditOf(p.photo.image);
  const totsuka = siteConfig.offices.totsuka;
  const toc = p.headings.filter((h) => h.level === 2);
  const ended = endedSubsidiesIn(p.sources);
  const updated = p.updatedAt !== p.publishedAt;

  return (
    <>
      <article>
        <header className="relative overflow-hidden bg-cream">
          <div className="container-x pb-9 pt-4 lg:pb-12 lg:pt-5">
            <Breadcrumbs
              items={[
                { name: "住宅設備コラム", href: "/blog" },
                { name: p.cluster.name, href: `/blog/category/${p.category}` },
                { name: p.title, href: `/blog/${p.slug}` },
              ]}
            />
            <div className="mx-auto mt-7 max-w-[50rem] lg:mt-11">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tracking-wider text-ink-mute">
                <Link href={`/blog/category/${p.category}`} className="chip">
                  {p.cluster.name}
                </Link>
                <span className="num">
                  公開 <time dateTime={p.publishedAt}>{formatDateJa(p.publishedAt)}</time>
                  {updated && (
                    <>
                      <span className="mx-2">／</span>更新 <time dateTime={p.updatedAt}>{formatDateJa(p.updatedAt)}</time>
                    </>
                  )}
                </span>
              </p>
              <h1 className="h-page mt-3 text-balance" style={fitToScreen(p.title)}>
                <Phrase>{p.title}</Phrase>
              </h1>
              <p className="lead mt-5 max-w-none">{p.description}</p>
            </div>
          </div>
          <svg className="block h-6 w-full text-white sm:h-10" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
            <path fill="currentColor" d="M0 30c180 26 420 26 720 6s540-22 720 4v20H0z" />
          </svg>
        </header>

        <div className="bg-white">
          {/* 記事の写真。イメージ写真には「イメージ」と書き、出典の表示が必要な写真には出典を添える */}
          <figure className="mx-auto mt-4 max-w-[58rem] px-[clamp(1.25rem,4vw,2.5rem)] lg:mt-6">
            <div className="photo-card relative aspect-[16/9] sm:aspect-[21/9]">
              <PhotoFill image={p.photo.image} alt={p.photo.alt} sizes="(min-width: 1000px) 848px, 100vw" priority />
            </div>
            <figcaption className="mt-3 text-xs leading-relaxed text-ink-mute">
              {coverCredit ? (
                <>
                  写真：
                  <a href={coverCredit.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                    {coverCredit.author}
                  </a>
                  （{coverCredit.license}）
                </>
              ) : p.photo.image.startsWith("works/") ? (
                "写真は、当社の施工現場で撮影したものです。"
              ) : (
                "写真はイメージです"
              )}
            </figcaption>
          </figure>

          <div className="mx-auto max-w-[50rem] px-[clamp(1.25rem,4vw,2.5rem)] pb-[clamp(3rem,6vw,5rem)] pt-9">
            {/* 記事に出てくる補助の、申請の期限が過ぎたとき（期限の翌日から、自動で出る） */}
            {ended.length > 0 && (
              <div role="note" className="mb-10 rounded-2xl bg-paper-2 px-5 py-4 text-[0.9375rem] leading-[1.9] sm:px-7 sm:py-5">
                <p className="font-heading font-bold text-navy-900">
                  <Phrase>この記事に出てくる補助は、申請の期限が過ぎました</Phrase>
                </p>
                <ul className="mt-1.5">
                  {ended.map((s) => (
                    <li key={s.id}>
                      {s.name}：<span className="ib">{formatDateJa(s.closesOn!)}まで</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5">
                  この記事の金額と条件は、2026年度の内容です。
                  {ended.some((s) => s.level === "国") && (
                    <>
                      これからの工事は、
                      <Link href="/subsidy/2027" className="text-link">
                        2027年度のリフォーム・窓の補助金（国の予算案）
                      </Link>
                      をご覧ください。
                    </>
                  )}
                  {ended.some((s) => s.level !== "国") && "市の制度の次の受付は、市の発表でお確かめください。"}
                </p>
              </div>
            )}

            {/* 目次 */}
            {toc.length >= 3 && (
              <nav aria-label="この記事の目次" className="mb-10 border-y border-silver-300 py-5">
                <p className="eyebrow">この記事の内容</p>
                <ol className="mt-2">
                  {toc.map((h, i) => (
                    <li key={h.id}>
                      <a href={`#${h.id}`} className="group flex gap-3.5 py-1.5 text-[0.9375rem] leading-relaxed text-ink hover:text-brand-700">
                        <span className="num w-4 shrink-0 text-ink-mute">{i + 1}</span>
                        <span className="underline-offset-4 group-hover:underline group-hover:[&_.ib]:underline">
                          <Phrase>{h.text}</Phrase>
                        </span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            <MarkdownBody body={p.body} />

            {/* 本文を読み終えたところに、1か所だけ、ご相談の案内を置く（本文中の問い合わせの案内は、多くて1か所。CLAUDE.md）。
                フォームの「相談したい工事」は、この記事のサービスにしておく。文は、サイトで確かめた表現（見積もり無料・現地調査）だけ */}
            {primary && (
              <aside aria-label="ご相談・お見積もり" className="mt-12 rounded-2xl bg-cream px-5 py-6 sm:px-8">
                <p className="text-base font-bold leading-[1.8] text-ink">
                  <Phrase>{primary.shortName}のお見積もりは無料です</Phrase>
                </p>
                {/* サービスのページへのリンクは、本文の中に必ずある（記事の決まり。lib/blog-generator/validate.ts）ので、ここでは繰り返さない */}
                <p className="mt-1.5 text-[0.9375rem] leading-[1.95]">現地調査にうかがい、内訳の分かる見積書をお出しします。</p>
                <div className="mt-5 grid gap-3 sm:flex sm:flex-wrap">
                  {form && (
                    <Link href={contactHref(primary.slug)} className="btn btn-primary btn-sm">
                      <span><Phrase>フォームで相談する</Phrase></span>
                      <Icon name="arrowRight" className="btn-arrow size-4" />
                    </Link>
                  )}
                  {line && (
                    <a href={line} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm" data-cv="line">
                      <LineIcon className="size-5" />
                      <span><Phrase>LINE で相談する</Phrase></span>
                    </a>
                  )}
                  {!form && phone && (
                    <a href={telHref(phone)} className="btn btn-outline btn-sm" data-cv="tel">
                      <Icon name="phone" className="size-4" />
                      <span className="num">{phone}</span>
                    </a>
                  )}
                </div>
              </aside>
            )}

            {/* この記事の質問 */}
            {p.faq.length > 0 && (
              <section aria-labelledby="post-faq" className="mt-14">
                <h2 id="post-faq" className="h-sub mb-4">
                  この記事に関する質問
                </h2>
                <FaqList faqs={p.faq} />
              </section>
            )}

            {/* 出典 */}
            {p.sources.length > 0 && (
              <section aria-labelledby="post-sources" className="mt-12 rounded-2xl bg-paper-2 p-5 sm:p-6">
                <h2 id="post-sources" className="text-sm font-bold text-ink">
                  出典・参考にした公式情報
                </h2>
                <ul className="mt-3 space-y-1.5 text-[0.8125rem] leading-relaxed">
                  {p.sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-link mr-2 inline-flex items-center gap-1 !font-normal">
                        {s.title}
                        <Icon name="arrowUpRight" className="size-3" />
                      </a>
                      <span className="ib text-ink-mute">（{formatDateJa(s.checkedAt)}に確認）</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs leading-relaxed text-ink-mute">制度の内容や受付状況は変わることがあります。最新の情報は、各公式ページでご確認ください。</p>
              </section>
            )}

            {/* 給湯器の記事：機種・補助金をくわしく扱う専門サイト（同じ会社）の、近いページの案内（data/specialty.ts） */}
            {boilerLink && (
              <SpecialtySiteBanner
                site="boiler"
                compact
                className="mt-10"
                title="機種と補助金は、給湯器専門サイトでくわしく"
                note={`この記事に近い「${boilerLink.label}」のページがあります。機種を型番で比べたり、使える補助金を確かめたりできます。`}
                links={[boilerLink]}
              />
            )}

            {/* エアコンの記事：エアコン工事をくわしく扱う専門サイト（同じ会社）の、近いページの案内（data/specialty.ts） */}
            {airconLink && (
              <SpecialtySiteBanner
                site="aircon"
                compact
                className="mt-10"
                title="エアコン工事は、専門サイトでくわしく"
                note={`この記事に近い「${airconLink.label}」のページがあります。工事の前に確かめることや、当社の施工事例を見られます。`}
                links={[airconLink]}
              />
            )}

            {/* 太陽光・蓄電池の記事：横浜市の太陽光発電・蓄電池をくわしく扱う専門サイト（同じ会社）の、近いページの案内（data/specialty.ts） */}
            {solarLink && (
              <SpecialtySiteBanner
                site="solar"
                mascot={/蓄電池/.test(solarLink.label) ? "battery" : "point"}
                compact
                className="mt-10"
                title="太陽光発電・蓄電池は、専門サイトでくわしく"
                note={`この記事に近い「${solarLink.label}」のページがあります。横浜市・神奈川県の制度の受付状況や、屋根と影の見方をまとめています。`}
                links={[solarLink]}
              />
            )}

            {/* 執筆・更新日・運営会社（「監修」とは書かない。資格のある第三者の監修ではないため） */}
            <aside aria-label="この記事について" className="card card-line mt-10 px-5 py-5 sm:px-6">
              <dl className="grid gap-x-6 gap-y-1.5 text-[0.8125rem] leading-relaxed sm:grid-cols-[6.5rem_1fr]">
                <dt className="font-bold text-ink-mute">執筆</dt>
                <dd className="font-bold text-ink">{p.author}</dd>
                <dt className="font-bold text-ink-mute">公開日</dt>
                <dd>
                  <time dateTime={p.publishedAt}>{formatDateJa(p.publishedAt)}</time>
                </dd>
                <dt className="font-bold text-ink-mute">最終更新日</dt>
                <dd>
                  <time dateTime={p.updatedAt}>{formatDateJa(p.updatedAt)}</time>
                </dd>
                <dt className="font-bold text-ink-mute">運営会社</dt>
                <dd>
                  <Chunks parts={[siteConfig.name, `（${totsuka.label}：`, totsuka.prefecture, totsuka.city, `${totsuka.street}）`]} />
                  <Link href="/company" className="text-link ml-2 inline-block">
                    会社案内
                  </Link>
                </dd>
              </dl>
            </aside>

            {/* 関連するサービス */}
            {relatedServices.length > 0 && (
              <section aria-labelledby="post-services" className="mt-12">
                <h2 id="post-services" className="h-sub">
                  この記事に関係するサービス
                </h2>
                {/* サービスのカードは1枚ずつが白いパネルなので、点線の一覧（.rows）の中に入れない（入れると幅が足りず、名前が細かく折り返す） */}
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {relatedServices.map((s) => (
                    <li key={s.slug}>
                      <ServiceTile service={s} />
                    </li>
                  ))}
                </ul>
                {relatedAreas.length > 0 && (
                  <p className="mt-6 flex flex-wrap gap-x-9 gap-y-3">
                    {relatedAreas.map((a) => (
                      <Link key={a.slug} href={`/area/${a.slug}`} className="link-arrow !text-sm">
                        <span><Phrase>{a.name}の住宅設備・リフォーム</Phrase></span>
                        <Icon name="arrowRight" className="size-3.5" />
                      </Link>
                    ))}
                  </p>
                )}
              </section>
            )}
          </div>
        </div>
      </article>

      {/* 施工事例 */}
      {works.length > 0 && (
        <section aria-labelledby="post-works" className="cv section band band-mist deco-tr">
          {works.length === 1 ? (
            <div className="container-x">
              <WorkFeature work={works[0]} heading={<SectionHeading id="post-works" title={`${relatedServices[0].shortName}の施工事例`} />} />
            </div>
          ) : (
          <div className="container-x">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
              <SectionHeading id="post-works" title={`${relatedServices[0].shortName}の施工事例`} />
              <Link href="/works" className="link-arrow shrink-0" {...reveal(80)}>
                <span><Phrase>施工事例の一覧</Phrase></span>
                <Icon name="arrowRight" className="size-4" />
              </Link>
            </div>
            <ul className={`scroller mt-9 gap-x-8 gap-y-10 sm:grid sm:grid-cols-2 ${works.length >= 3 ? "lg:grid-cols-3" : ""}`}>
              {works.map((w, i) => (
                <li key={w.slug} {...reveal(i * 80)}>
                  <WorkCard work={w} sizes="(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 78vw" />
                </li>
              ))}
            </ul>
          </div>
          )}
        </section>
      )}

      {/* 関連コラム */}
      {relatedPosts.length > 0 && (
        <section aria-labelledby="post-related" className={`cv section ${works.length > 0 ? "bg-white" : "band band-paper"}`}>
          <div className="container-x">
            <SectionSplit heading={<SectionHeading id="post-related" title="関連コラム" />}>
              <ul className="rows" {...reveal(60)}>
                {relatedPosts.map((r) => (
                  <li key={r.slug}>
                    <PostRow post={r} />
                  </li>
                ))}
              </ul>
              <p className="mt-7">
                <Link href={`/blog/category/${p.category}`} className="link-arrow">
                  <span><Phrase>「{p.cluster.name}」のコラム一覧</Phrase></span>
                  <Icon name="arrowRight" className="size-4" />
                </Link>
              </p>
            </SectionSplit>
          </div>
        </section>
      )}

      <CtaBand id={`cta-post-${p.slug}`} topic={primary?.slug} />
      <JsonLd
        data={blogPostingSchema({
          slug: p.slug,
          title: p.title,
          description: p.description,
          publishedAt: p.publishedAt,
          updatedAt: p.updatedAt,
          author: p.author,
          image: cover.src,
          category: p.cluster.name,
          keywords: p.keywords,
        })}
      />
      <JsonLd data={faqSchema(p.faq)} />
    </>
  );
}
