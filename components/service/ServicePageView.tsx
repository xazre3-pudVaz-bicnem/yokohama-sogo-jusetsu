import type { Metadata } from "next";
import Link from "next/link";
import { PostRow } from "@/components/cards/PostCard";
import { ServiceTile } from "@/components/cards/ServiceCard";
import { CtaBand } from "@/components/sections/CtaBand";
import { SpecialtySiteBanner } from "@/components/sections/SpecialtySiteBanner";
import { JsonLd } from "@/components/seo/JsonLd";
import { ServiceBlockView, blockLabel, type GuideMoreLink, type Tone } from "@/components/service/ServiceBlocks";
import { ServiceSources } from "@/components/service/ServiceSources";
import { FaqList } from "@/components/ui/FaqList";
import { Icon } from "@/components/ui/Icon";
import { PhotoHero } from "@/components/ui/PageHero";
import { Illust } from "@/components/ui/Photo";
import { SectionHeading, SectionSplit } from "@/components/ui/SectionHeading";
import { categoryOf, childServices, getService, servicePath, type Service } from "@/data/services";
import type { GuideMore } from "@/data/services/types";
import { openFirst, subsidiesByIds } from "@/data/subsidies";
import { worksByService } from "@/data/works";
import { getAllPosts, getPostsByCluster, getPostsByClusters, getPostsByService } from "@/lib/blog";
import { getCluster } from "@/lib/blog-clusters";
import { img } from "@/lib/images";
import { reveal } from "@/lib/reveal";
import { faqSchema, serviceSchema } from "@/lib/schema";
import { buildMetadata } from "@/lib/seo";
import { keywordsFor } from "@/data/seo-keyword-map";
import { Phrase } from "@/components/ui/Phrase";

/**
 * サービスの詳細ページの中身（data/services/*.ts の1件が1ページになる）。
 * /service/[slug]（親を持たないサービス）と /service/[slug]/[sub]（親を持つサービス）の両方が、これを使う。
 *
 * 役割：その工事についての公式の案内（読みもの）。
 * 冒頭は「区分・見出し・短い説明・写真」だけ。問い合わせのボタンは置かない（ヘッダーとページの最後にある）。
 * 本文の区画の順番と見せ方は、サービスごとに data/services/*.ts の layout で決める（全ページを同じ型にしない）。
 * 「よくある質問」「関連コラム」「関連するサービス」だけは、どのページでも最後に同じ順で出す。
 *
 * 内部リンク：別のページにまとめた工事（seeAlso）／解説の区画と戸塚区・横浜市の区画の終わりの、くわしく扱っている別のページ（guides・local の more）／
 *            下のページ（親のとき）／施工事例（同じサービス）／
 *            給湯器のページだけ、給湯器専門サイト（同じ会社）の案内（specialtySite）／
 *            関連コラム（同じクラスタ）／地域ページ／関連サービス。
 *            出典（sources のあるページだけ。末尾の案内のすぐ上）。
 * 構造化データ：Service、BreadcrumbList（パンくず内）、FAQPage（このページに表示している質問だけ）。
 */
export function serviceMetadata(s: Service): Metadata {
  const image = img(s.image);
  const path = servicePath(s);
  return buildMetadata({
    title: s.seo.title,
    description: s.seo.description,
    path,
    keywords: keywordsFor(path),
    image: { src: image.src, width: image.width, height: image.height, alt: s.imageAlt },
  });
}

export async function ServicePageView({ service: s }: { service: Service }) {
  // コラムは Git と Vercel Blob を合わせた一覧（毎日の自動投稿は Vercel Blob。lib/blog.ts）
  const allPosts = await getAllPosts();
  const category = categoryOf(s);
  const parent = s.parent ? getService(s.parent) : undefined;
  const children = childServices(s.slug);
  const works = worksByService(s.slug);
  const subsidies = openFirst(subsidiesByIds(s.subsidyIds));
  const posts = [...getPostsByService(allPosts, s.slug, 5), ...getPostsByClusters(allPosts, s.blogClusters, 5)].filter((p, i, a) => a.findIndex((x) => x.slug === p.slug) === i).slice(0, 5);
  const related = s.related.map(getService).filter((x) => x !== undefined);
  const seeAlso = (s.seeAlso ?? []).map((x) => ({ text: x.text, service: getService(x.service) })).filter((x): x is { text: string; service: Service } => x.service !== undefined);
  // 区画の終わりに出す、くわしく扱っている別のページ（guides と local の more）。リンク先が無いもの（消えた記事など）は出さない
  const resolveMore = (more: GuideMore[] = []): GuideMoreLink[] =>
    more.flatMap((m): GuideMoreLink[] => {
      if ("service" in m) {
        const target = getService(m.service);
        return target ? [{ text: m.text, href: servicePath(target), label: `${target.name}のページ`, kind: "service" }] : [];
      }
      const post = allPosts.find((p) => p.slug === m.post);
      return post ? [{ text: m.text, href: `/blog/${post.slug}`, label: post.title, kind: "post" }] : [];
    });
  const guideMore: Record<string, GuideMoreLink[]> = Object.fromEntries(s.guides.map((g) => [g.id, resolveMore(g.more)]));
  const localMore = resolveMore(s.local.more);
  // カテゴリの一覧ページは、記事が1本以上あるときだけ存在する
  const mainCluster = s.blogClusters.map(getCluster).find((c) => c && getPostsByCluster(allPosts, c.id).length > 0);

  // 出すものが無い区画（事例の無いサービスの「施工事例」など）は、先に外す
  const blocks = s.layout.filter((b) => {
    if (b.type === "works") return works.length > 0;
    if (b.type === "subsidy") return subsidies.length > 0;
    if (b.type === "scope") return Boolean(s.scope);
    if (b.type === "guide") return s.guides.some((g) => g.id === b.id);
    if (b.type === "specialty") return Boolean(s.specialtySite);
    return true;
  });
  // 専門サイトの案内を layout の中に置いたページ（太陽光・蓄電池）は、冒頭には出さない
  const specialtyInBody = blocks.some((b) => b.type === "specialty");
  const toc = [...blocks.map((b) => blockLabel(b, s)).filter((x) => x !== null), { id: "faq", label: "よくある質問" }];

  // 区画の地色は、白と色つきの帯を交互に（色は 淡い青 → クリーム → 淡いグレー の順に回す）。
  // 補足だけの短い区画（補足・専門サイトの案内）は、直前の区画と同じ色にする
  const TINTS: Tone[] = ["mist", "cream", "paper"];
  const counts = blocks.reduce<number[]>((acc, b) => [...acc, (acc.at(-1) ?? 0) + (b.type === "note" || b.type === "specialty" ? 0 : 1)], []);
  const tones = counts.map((c): Tone => (c % 2 === 1 ? "white" : TINTS[(c / 2 - 1) % TINTS.length]));
  const total = counts.at(-1) ?? 0;
  // よくある質問は、直前の区画が白ならクリーム、色つきなら白
  const faqOnCream = total % 2 === 1;

  return (
    <>
      <PhotoHero
        eyebrow={category.name}
        title={s.h1}
        lead={s.lead}
        image={s.image}
        imageAlt={s.imageAlt}
        caption={s.imageCaption ?? (s.image.startsWith("photos/") ? "写真はイメージです" : undefined)}
        crumbs={[{ name: "サービス", href: "/service" }, ...(parent ? [{ name: parent.name, href: servicePath(parent) }] : []), { name: s.name, href: servicePath(s) }]}
      />

      {/* ページ内の案内（丸いラベルを横に並べる。スマホでは横にスクロール） */}
      <nav aria-label="このページの内容" className="bg-white">
        <div className="container-x">
          <ul className="flex gap-2 overflow-x-auto pb-1 pt-5 [scrollbar-width:none] lg:flex-wrap">
            {toc.map((t) => (
              <li key={t.id} className="shrink-0">
                <a href={`#${t.id}`} className="chip">
                  {t.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {/* 別のページにまとめた工事・このサービスの下のページへの案内（検索意図を分けたページ同士をつなぐ） */}
      {(seeAlso.length > 0 || children.length > 0) && (
        <aside aria-label="関連する専門ページ" className="bg-white">
          <div className="container-x pt-5">
            <div className="rounded-3xl border-2 border-dashed border-brand-200 bg-mist/50 px-5 py-4 sm:px-7 sm:py-5">
              {children.length > 0 && (
                <ul className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {children.map((c) => (
                    <li key={c.slug}>
                      <ServiceTile service={c} headingLevel="h3" />
                    </li>
                  ))}
                </ul>
              )}
              {seeAlso.length > 0 && (
                <ul className="space-y-1.5 text-[0.9063rem] leading-[1.85]">
                  {seeAlso.map((x) => (
                    <li key={x.service.slug}>
                      {x.text}は、
                      <Link href={servicePath(x.service)} className="text-link">
                        <Phrase>{`${x.service.name}のページ`}</Phrase>
                      </Link>
                      にまとめています。
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* 給湯器のページ：機種・補助金をくわしく扱う専門サイト（同じ会社）の案内を、本文の前に出す（data/specialty.ts）。
          layout に specialty を置いたページ（太陽光・蓄電池）は、その位置に出す */}
      {s.specialtySite && !specialtyInBody && (
        <div className="bg-white">
          <div className="container-x pt-6">
            <SpecialtySiteBanner site={s.specialtySite.site} title={s.specialtySite.title} note={s.specialtySite.note} links={s.specialtySite.links} />
          </div>
        </div>
      )}

      {blocks.map((b, i) => (
        <ServiceBlockView key={`${b.type}-${"id" in b ? b.id : i}`} block={b} service={s} tone={tones[i]} lazy={i > 0} works={works} subsidies={subsidies} guideMore={guideMore} localMore={localMore} />
      ))}

      {/* よくある質問 */}
      <section aria-labelledby="faq" className={`cv section ${faqOnCream ? "band band-cream deco-bl" : "bg-white"}`}>
        <div className="container-x grid gap-x-12 gap-y-8 lg:grid-cols-12 lg:items-start">
          <div className="@container min-w-0 lg:col-span-4">
            <SectionHeading id="faq" eyebrow="よくある質問" title={`${s.shortName}のよくある質問`} />
            <div className="mt-4 hidden lg:block" {...reveal(120, "pop")}>
              <Illust image="illust/people-woman-think" width={152} className="h-auto w-32 animate-float-slow" />
            </div>
            <p className="mt-6">
              <Link href="/faq" className="btn btn-outline btn-sm">
                <span><Phrase>よくある質問の一覧</Phrase></span>
                <Icon name="arrowRight" className="btn-arrow size-4" />
              </Link>
            </p>
          </div>
          <div className="lg:col-span-8" {...reveal(60)}>
            <FaqList faqs={s.faqs} />
          </div>
        </div>
      </section>

      {/* 関連コラム・関連するサービス */}
      <section aria-labelledby="columns" className={`cv section ${faqOnCream ? "bg-white" : "band band-paper"}`}>
        <div className="container-x space-y-14 lg:space-y-20">
          <SectionSplit heading={<SectionHeading id="columns" eyebrow="コラム" title="関連コラム" />}>
            {posts.length > 0 ? (
              <ul className="rows" {...reveal(60)}>
                {posts.map((p) => (
                  <li key={p.slug}>
                    <PostRow post={p} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="card card-line px-6 py-5 text-[0.9375rem] leading-[1.95]" {...reveal(60)}>
                このテーマのコラムは準備中です。住宅設備コラムでは、設備の選び方や交換の時期について、順次お伝えしていきます。
              </p>
            )}
            <p className="mt-6">
              <Link href={mainCluster ? `/blog/category/${mainCluster.id}` : "/blog"} className="link-arrow">
                <span>
                  <Phrase>{mainCluster ? `「${mainCluster.name}」のコラム一覧` : "住宅設備コラム"}</Phrase>
                </span>
                <Icon name="arrowRight" className="size-4" />
              </Link>
            </p>
          </SectionSplit>

          <SectionSplit heading={<SectionHeading id="related" eyebrow="あわせて" color="navy" title="関連するサービス" />}>
            <ul className="grid gap-3 sm:grid-cols-2" {...reveal(60)}>
              {related.map((r) => (
                <li key={r.slug}>
                  <ServiceTile service={r} />
                </li>
              ))}
            </ul>
          </SectionSplit>
        </div>
      </section>

      {s.sources && <ServiceSources sources={s.sources} />}

      {/* お問い合わせの「相談したい工事」の選択肢は、親を持たないサービスだけ。下のページからは、親のサービスを選んでおく */}
      <CtaBand id={`cta-${s.slug}`} topic={s.parent ?? s.slug} />

      <JsonLd data={serviceSchema({ name: s.name, slug: s.slug, summary: s.summary, image: img(s.image).src, h1: s.h1 })} />
      <JsonLd data={faqSchema(s.faqs)} />
    </>
  );
}
