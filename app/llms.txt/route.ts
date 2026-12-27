import { publishedAreas } from "@/data/areas";
import { mainServices, servicePath, withChildren } from "@/data/services";
import { AIRCON_SERVICES, BOILER_SERVICES, SOLAR_SERVICES } from "@/data/specialty";
import { SUBSIDY_2027_PATH } from "@/data/subsidy-2027";
import { works } from "@/data/works";
import { getAllPosts } from "@/lib/blog";
import { isContactFormShown } from "@/lib/contact";
import { absoluteUrl } from "@/lib/seo";
import { contactWays, officeAddressWithPostal, primaryPhone, receptionHours, siteConfig } from "@/lib/site";

/**
 * /llms.txt … AI のサービス（ChatGPT・Gemini・Perplexity・Claude など）に、このサイトの概要と主なページを伝える案内（llmstxt.org の形）。
 * 専門サイト（給湯器・エアコン・太陽光）にはあり、このサイトにだけ無かった（2026-12-15）。
 * - 文はすべて、サイトのデータ（lib/site.ts・data/services・data/areas・data/works・コラム）から作る。新しい事実を書き足さない。
 * - 料金・施工件数・資格・保証年数など、サイトに載せていないことは「載せていない」と書く（推測で答えられないように）。
 */
export const dynamic = "force-static";
// 自動投稿（Vercel Blob）の新しい記事を、再デプロイなしで載せる（ISR）
export const revalidate = 3600;

// 本番の URL が決まっていない出力（手元・プレビュー）では、サイトの中の道すじで書く
const url = (path: string) => absoluteUrl(path) ?? path;
const link = (label: string, path: string, note?: string) => `- [${label}](${url(path)})${note ? `: ${note}` : ""}`;

export async function GET(): Promise<Response> {
  const s = siteConfig;
  const phone = primaryPhone();
  const hours = receptionHours();
  const posts = (await getAllPosts()).slice(0, 12);
  const sites = [s.specialtySites.boiler, s.specialtySites.aircon, s.specialtySites.solar];
  // 専門サイトが受け持つサービスには、その旨を添える（data/specialty.ts の分担）
  const note = (slug: string): string => {
    if (BOILER_SERVICES.includes(slug)) return "（機種・補助金のくわしい案内は給湯器専門サイト）";
    if (AIRCON_SERVICES.includes(slug)) return "（工事のくわしい案内はエアコン専門サイト）";
    if (SOLAR_SERVICES.includes(slug)) return "（横浜市の制度と屋根の見方のくわしい案内は、太陽光・蓄電池専門サイト）";
    return "";
  };

  const body = [
    `# ${s.name}（${s.nickname}）`,
    "",
    `> ${s.description}`,
    "",
    "## 会社",
    `- 社名：${s.name}（愛称 ${s.nickname}）`,
    `- 本社：${officeAddressWithPostal("head")}`,
    `- 戸塚オフィス：${officeAddressWithPostal("totsuka")}`,
    phone ? `- 電話：${phone}${hours ? `（受付 ${hours}）` : ""}` : null,
    `- ご相談の方法：${contactWays({ form: isContactFormShown() }).join("、")}`,
    `- 対応エリア：${s.primaryArea.city}${s.primaryArea.ward}を中心に、神奈川県と東京都`,
    // AI のサービスがそのまま引用するので、docs/VERIFIED_FACTS.md の「会社」の節の言い方だけで書く（2026-12-16 の Codex のレビュー）
    "- お見積もりは無料。現地調査にうかがう。補助金の申請のサポート、法人・工務店からのご依頼にも対応",
    "- 解体工事は、リフォームに伴う解体だけ（建物全体の解体のご依頼は受けていない）",
    "- 料金表・施工件数・資格・保証の年数は、このサイトに載せていない",
    "",
    "## サービス",
    ...withChildren(mainServices).map((x) => link(x.name, servicePath(x), `${x.summary}${note(x.slug)}`)),
    "",
    "## 同じ会社の専門サイト",
    ...sites.map((x) => `- [${x.name}](${x.url}): ${x.about}`),
    "",
    "## 地域",
    ...publishedAreas.map((a) => link(`${a.name}`, `/area/${a.slug}`, a.seo.description)),
    "",
    "## 施工事例",
    link("施工事例の一覧", "/works", `当社が施工した事例 ${works.length} 件（地域は確認できたものだけ、市区まで）`),
    "",
    "## 主なページ",
    link("会社案内", "/company"),
    link("工事の流れ", "/flow"),
    link("よくある質問", "/faq"),
    link(
      "2027年度のリフォーム補助金（国の予算案）",
      SUBSIDY_2027_PATH,
      "2026年12月25日に閣議決定された予算案の内容（国会で予算が成立することが前提）。先進的窓リノベ2027と、住みつぐエコリフォームの上限額・条件、対象になる工事の時期。給湯器の分は給湯器専門サイト、太陽光・蓄電池の分は太陽光・蓄電池専門サイト",
    ),
    link("お問い合わせ", "/contact"),
    link("法人・工務店の方へ", "/business"),
    "",
    "## コラム（新しい順）",
    ...posts.map((p) => link(p.title, `/blog/${p.slug}`)),
    link("コラムの一覧", "/blog"),
    "",
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
