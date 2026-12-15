import type { Metadata } from "next";
import { AboutSection } from "@/components/home/AboutSection";
import { FirstNote, Hero } from "@/components/home/Hero";
import { AreaSection, BlogSection, BusinessSection, CompanySection, FaqSection, FlowSection, InstagramSection } from "@/components/home/LocalSections";
import { ServicesSection } from "@/components/home/ServicesSection";
import { WorksSection } from "@/components/home/WorksSection";
import { CtaBand } from "@/components/sections/CtaBand";
import { keywordsFor } from "@/data/seo-keyword-map";
import { buildMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

/**
 * トップページ
 * 役割：①何の会社か ②どんな工事ができるか ③実績 ④戸塚区を中心に対応していること ⑤信頼できる会社であること
 *       を伝え、⑥必要なサービスページへ送る。
 * 取りにいく検索語と検索意図は data/seo-keyword-map.ts に書く。
 * 書かないこと：個々の工事のくわしい説明（サービスページ）、地域のくわしい話（/area/totsuka）。
 *               トップですべてを説明し切ろうとしない。サービスの紹介は「事業内容」の1か所だけにし、同じ一覧を繰り返さない。
 * 問い合わせの案内は、ヘッダー・ページの最後・スマホ下部の固定ボタンだけ（冒頭や区画の途中には置かない）。
 * コラムの区画は、毎日の自動投稿（Vercel Cron → Vercel Blob）の公開の合図（revalidatePath）と1時間ごとに描き直す（ISR）。
 */
export const revalidate = 3600;

export const metadata: Metadata = buildMetadata({
  // 「横浜市 リフォーム」「横浜 リフォーム会社」をトップが受け持つ（2026-12-15 の依頼。data/seo-keyword-map.ts）。
  // 12/14 の Search Console では、トップの社名以外の検索語は「横浜市 住宅設備」36.5位だけで、変えて失うものが無いことを確かめた。社名は title に残す。
  // /area/totsuka（横浜市戸塚区の住宅設備・リフォーム）・/area/yokohama（横浜市の住宅設備工事）と同じ文にしない。
  title: `横浜市のリフォーム・住宅設備工事なら${siteConfig.shortName}｜戸塚区`,
  description:
    "横浜市のリフォーム・住宅設備工事なら、戸塚区にオフィスのある株式会社 横浜総合住設へ。水まわり・内装・外壁塗装・外構から給湯器・エアコンまで、住まいの工事をまとめてご相談いただけます。見積もり・現地調査は無料です。",
  path: "/",
  keywords: keywordsFor("/"),
});

export default function HomePage() {
  return (
    <>
      <Hero />
      <FirstNote />
      <ServicesSection />
      <WorksSection />
      <AboutSection />
      <AreaSection />
      <BusinessSection />
      <FlowSection />
      <InstagramSection />
      <BlogSection />
      <FaqSection />
      <CompanySection />
      <CtaBand />
    </>
  );
}
