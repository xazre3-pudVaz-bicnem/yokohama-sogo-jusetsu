import type { BlogClusterId } from "@/data/services/types";
import { airconSiteUrl, boilerSiteUrl, siteConfig, solarSiteUrl, type SpecialtySiteId } from "@/lib/site";

/**
 * 同じ会社が運営する専門サイト（lib/site.ts の specialtySites）との分担と、案内のリンク先。
 *   1. 給湯器専門サイト（boiler）… 下の「給湯器」
 *   2. 太陽光発電・蓄電池の専門サイト「横浜太陽光相談センター」（solar）… 下の「太陽光発電・蓄電池」
 *   3. エアコン・空調工事の専門サイト（aircon）… 下の「エアコン」
 * 専門サイトに任せた題材は、このサイトのコラムの自動投稿では書かない（isHandedOverTopic）。
 */

/* ------------------------------------------------------------------ */
/* 給湯器                                                              */
/* ------------------------------------------------------------------ */
/**
 * 給湯器専門サイト（https://www.yokoju-boiler.com）との分担と、案内のリンク先。
 *
 * 専門サイトが受け持つもの：給湯器（ガス給湯器・エコジョーズ・エコキュート・ハイブリッド給湯器・エネファームからの交換）の
 *   機種・価格の考え方・補助金・故障の症状・地域ごとの給湯器の案内（「戸塚区 給湯器交換」など）。
 * このサイトが受け持つもの：会社全体の紹介・給湯器以外の工事・給湯器と「ほかの工事」をまとめて頼む相談。
 *
 * - 給湯器のサービスページ（BOILER_SERVICES）は残し、ページの上の方に専門サイトの案内を出す（data/services/*.ts の specialtySite）。
 *   主な検索語は「横浜総合住設 給湯器」のように会社名つきにし、地域＋給湯器の検索語は専門サイトに譲る（data/seo-keyword-map.ts の cedes）。
 * - コラムの自動投稿は、給湯器の題材を書かない（専門サイトの自動投稿が書く。isBoilerTopic）。
 *   公開済みの給湯器の記事は残し、末尾に専門サイトのくわしいページの案内を出す（boilerLinkForPost）。
 * - 専門サイトの URL を変えるときは、ここと lib/site.ts の specialtySites だけを直す。
 * 背景：専門サイトのリポジトリの docs/CORPORATE_SITE_LINKS.md（2026-10-14 の提案）。
 */

/** 専門サイトが受け持つ工事（このサイトのサービスの slug） */
export const BOILER_SERVICES: readonly string[] = ["water-heater", "ecocute", "ene-farm", "eco-one"];

/** 専門サイトが受け持つコラムのカテゴリ */
export const BOILER_CLUSTERS: readonly BlogClusterId[] = ["water-heater", "ecocute", "ene-farm", "eco-one"];

/** 給湯器の話かどうかを見分ける語 */
const BOILER_WORDS = /給湯|エコキュート|エコジョーズ|エネファーム|ECO\s?ONE|エコワン|ハイブリッド給湯/i;

/** 題材（または記事）が、専門サイトの受け持ちか（カテゴリが給湯器まわり、または主キーワードに給湯器の語がある） */
export function isBoilerTopic(cluster: string, keyword: string): boolean {
  return (BOILER_CLUSTERS as readonly string[]).includes(cluster) || BOILER_WORDS.test(keyword);
}

export type SpecialtyLink = { label: string; url: string };

/** 専門サイトのページ（ラベルは専門サイトの見出しに合わせる。2026-10-16 に確認） */
export const BOILER_PAGES = {
  top: { label: siteConfig.specialtySites.boiler.label, url: boilerSiteUrl("/") },
  gas: { label: "ガス給湯器の交換", url: boilerSiteUrl("/gas-water-heater") },
  ecoJozu: { label: "エコジョーズの交換", url: boilerSiteUrl("/eco-jozu") },
  ecocute: { label: "エコキュートの交換", url: boilerSiteUrl("/ecocute") },
  hybrid: { label: "ハイブリッド給湯器（ECO ONE）", url: boilerSiteUrl("/hybrid") },
  eneFarm: { label: "エネファームから替えるとき", url: boilerSiteUrl("/ene-farm") },
  capacity: { label: "給湯器の号数の選び方", url: boilerSiteUrl("/guide/capacity") },
  timing: { label: "給湯器の交換時期の目安", url: boilerSiteUrl("/guide/timing") },
  subsidy: { label: "給湯器の補助金", url: boilerSiteUrl("/subsidy") },
  subsidyKyutou: { label: "給湯省エネ2026事業", url: boilerSiteUrl("/subsidy/kyutou-shoene-2026") },
  // 2026-12-26：2027年度の国の補助（2026-12-25 に閣議決定された予算案）の、給湯器の分。窓・リフォームの分は、このサイトの /subsidy/2027
  subsidy2027: { label: "2027年度の給湯器の補助金", url: boilerSiteUrl("/subsidy/2027") },
  subsidyEcocute: { label: "エコキュートの補助金", url: boilerSiteUrl("/subsidy/ecocute") },
  subsidyEneFarm: { label: "エネファームから交換するときの補助金", url: boilerSiteUrl("/subsidy/ene-farm") },
  subsidyEcoOne: { label: "ECO ONE の補助金", url: boilerSiteUrl("/subsidy/eco-one") },
  totsuka: { label: "戸塚区の給湯器交換", url: boilerSiteUrl("/area/totsuka") },
  yokohama: { label: "横浜市の給湯器交換", url: boilerSiteUrl("/area/yokohama") },
  sagamihara: { label: "相模原市の給湯器交換", url: boilerSiteUrl("/area/sagamihara") },
  photo: { label: "写真でかんたん見積もり", url: boilerSiteUrl("/contact/photo") },
  products: { label: "給湯器を条件から探す", url: boilerSiteUrl("/products") },
  // 専門サイトの施工事例の一覧（2026-12-07 に、会社の LINE アルバムから5件が載った。このサイトには同じ事例を載せない）
  works: { label: "給湯器の施工事例", url: boilerSiteUrl("/works") },
} satisfies Record<string, SpecialtyLink>;

/** 公開済みの記事ごとの、専門サイトのくわしいページ */
const POST_LINKS: Record<string, SpecialtyLink> = {
  "water-heater-capacity-guide": BOILER_PAGES.capacity,
  "water-heater-replacement-signs": BOILER_PAGES.timing,
  "kyutou-shoene-2026-outline": BOILER_PAGES.subsidyKyutou,
  "ecojozu-drain-water-yokohama": BOILER_PAGES.ecoJozu,
  "ecocute-tank-capacity-choice": BOILER_PAGES.ecocute,
  "ene-farm-replacement-checkpoints": BOILER_PAGES.eneFarm,
  "totsuka-ecocute-carry-in-route": BOILER_PAGES.totsuka,
};

/** カテゴリごとの既定（記事ごとの指定が無いとき） */
const CLUSTER_LINKS: Partial<Record<BlogClusterId, SpecialtyLink>> = {
  "water-heater": BOILER_PAGES.gas,
  ecocute: BOILER_PAGES.ecocute,
  "ene-farm": BOILER_PAGES.eneFarm,
  "eco-one": BOILER_PAGES.hybrid,
};

/** 記事の末尾に出す、専門サイトのくわしいページ（給湯器の記事でなければ null） */
export function boilerLinkForPost(p: { slug: string; category: string; keywords: string[] }): SpecialtyLink | null {
  if (POST_LINKS[p.slug]) return POST_LINKS[p.slug];
  if (!isBoilerTopic(p.category, p.keywords[0] ?? "")) return null;
  return CLUSTER_LINKS[p.category as BlogClusterId] ?? BOILER_PAGES.top;
}

/** 地域ページの給湯器の項目から案内する、専門サイトの地域のページ */
export function boilerLinkForArea(areaSlug: string): SpecialtyLink | null {
  if (areaSlug === "totsuka") return BOILER_PAGES.totsuka;
  if (areaSlug === "yokohama") return BOILER_PAGES.yokohama;
  if (areaSlug === "sagamihara") return BOILER_PAGES.sagamihara;
  return null;
}

/* ------------------------------------------------------------------ */
/* 太陽光発電・蓄電池                                                  */
/* ------------------------------------------------------------------ */
/**
 * 太陽光発電・蓄電池の専門サイト「横浜太陽光相談センター」（https://www.yokoju-solar.com）との分担と、案内のリンク先。
 *
 * 2026-10-26 から 2026-12-20 までは「練馬区太陽光相談センター」（東京都練馬区の住宅向け）で、地域が違うため、このサイトが
 * 戸塚区・横浜市の太陽光発電・蓄電池を受け持っていた。2026-12-21 に依頼者の「エリアを練馬じゃなくて横浜にして　SEO最強にして」で、
 * 専門サイトの地域が横浜市になった。給湯器・エアコンと同じく地域も同じになったので、分け方も同じにした：
 *
 * 専門サイトが受け持つもの：横浜市（戸塚区を含む）の戸建て住宅の太陽光発電・蓄電池と、地域＋太陽光・蓄電池の検索語
 *   （「横浜 太陽光発電」「戸塚区 太陽光発電」「横浜市 蓄電池」「横浜市 太陽光 補助金」など）、横浜市・神奈川県・国の太陽光と蓄電池の制度、
 *   太陽光発電・蓄電池の一般的な疑問（しくみ・屋根の向きと影・自家消費と売電・蓄電池の種類と容量・寿命・売電価格など）。
 * このサイトが受け持つもの：会社全体の紹介・会社名つきの検索語（「横浜総合住設 太陽光」「横浜総合住設 蓄電池」）・
 *   屋根塗装などのほかの工事と太陽光をまとめて頼む相談・横浜市のポイント還元の制度の全体（エコキュート・エネファームを含む。
 *   コラム yokohama-energy-point-program-2026）。
 *
 * - 太陽光・蓄電池のサービスページ（SOLAR_SERVICES）は残し、ページの上の方に専門サイトの案内を出す（給湯器・エアコンと同じ）。
 *   主な検索語は会社名つきにし、地域＋太陽光・蓄電池の検索語は専門サイトに譲る（data/seo-keyword-map.ts の cedes）。
 * - コラムの自動投稿は、太陽光・蓄電池の題材を書かない（専門サイトの自動投稿が書く。isSolarTopic）。屋根塗装・外壁・リフォームと
 *   まとめて扱う題材は、このサイトで書く。公開済みの太陽光・蓄電池の記事は残し、末尾に専門サイトのくわしいページの案内を出す（solarLinkForPost）。
 * - 専門サイトの URL を変えるときは、ここと lib/site.ts の specialtySites だけを直す。
 */

/** 専門サイトと分担する工事（このサイトのサービスの slug） */
export const SOLAR_SERVICES: readonly string[] = ["solar", "storage-battery"];

/** 太陽光・蓄電池のコラムのカテゴリ */
export const SOLAR_CLUSTERS: readonly BlogClusterId[] = ["solar", "storage-battery"];

/** 太陽光・蓄電池の話かどうかを見分ける語（パワコン（パワーコンディショナ）の交換と点検も、専門サイトの受け持ち。2026-12-22 から。専門サイトの /power-conditioner） */
const SOLAR_WORDS = /太陽光|ソーラー|蓄電池|V2H|卒FIT|売電|パワコン|パワーコンディショナ/;

/** 太陽光と、このサイトが受け持つほかの工事（屋根塗装・外壁・リフォームなど）をまとめて扱う話は、このサイトで書く */
const SOLAR_COMBINED_WORDS = /屋根塗装|外壁|塗装|リフォーム|足場|葺き替え/;

/**
 * 題材（または記事）が、専門サイトの受け持ちか。カテゴリが太陽光・蓄電池、または主キーワードに太陽光・蓄電池の語がある
 * （ほかの工事とまとめて扱う話は除く。例：「太陽光パネル 屋根塗装 順番」はこのサイト）
 */
export function isSolarTopic(cluster: string, keyword: string): boolean {
  if (SOLAR_COMBINED_WORDS.test(keyword)) return false;
  return (SOLAR_CLUSTERS as readonly string[]).includes(cluster) || SOLAR_WORDS.test(keyword);
}

/** 専門サイトのページ（ラベルは専門サイトの見出しに合わせる。2026-12-21 に地域を横浜市に替えたときの見出し） */
export const SOLAR_PAGES = {
  top: { label: "横浜市の太陽光発電・蓄電池", url: solarSiteUrl("/") },
  solar: { label: "横浜市の住宅用太陽光発電", url: solarSiteUrl("/solar") },
  battery: { label: "横浜市の家庭用蓄電池", url: solarSiteUrl("/battery") },
  solarBattery: { label: "太陽光と蓄電池を組み合わせる", url: solarSiteUrl("/solar-battery") },
  // 2026-12-22：すでに太陽光がある家の、パワコンの交換と点検・蓄電池の後付け（依頼者「足してもよい」。会社はパワコンの交換と点検を「できる」、ほかの会社が設置した太陽光も「受ける」と確認）
  powerConditioner: { label: "横浜市のパワコン交換と太陽光の点検", url: solarSiteUrl("/power-conditioner") },
  batteryRetrofit: { label: "横浜市の蓄電池の後付け", url: solarSiteUrl("/battery-retrofit") },
  subsidy: { label: "横浜市・神奈川県の太陽光・蓄電池の補助金", url: solarSiteUrl("/subsidy") },
  // 2026-12-26：2027年度の太陽光・蓄電池の補助（国の予算案と、横浜市・神奈川県の発表の状況）
  subsidy2027: { label: "2027年度の太陽光・蓄電池の補助金", url: solarSiteUrl("/subsidy/2027") },
  // 2026-12-26：神奈川県内の市町村ごとの補助のページのうち、本社のある相模原市の分（市の奨励金）
  subsidySagamihara: { label: "相模原市の太陽光・蓄電池の奨励金", url: solarSiteUrl("/subsidy/sagamihara") },
  price: { label: "太陽光発電・蓄電池の費用", url: solarSiteUrl("/price") },
  flow: { label: "太陽光発電の設置までの流れ", url: solarSiteUrl("/flow") },
  faq: { label: "太陽光発電・蓄電池のよくある質問", url: solarSiteUrl("/faq") },
} satisfies Record<string, SpecialtyLink>;

/** 公開済みの記事ごとの、専門サイトのくわしいページ（記事が無い間は空。カテゴリの既定を使う） */
const SOLAR_POST_LINKS: Record<string, SpecialtyLink> = {};

/** 記事の末尾に出す、専門サイトのくわしいページ（太陽光・蓄電池の記事でなければ null。給湯器の記事を先に見分ける） */
export function solarLinkForPost(p: { slug: string; category: string; keywords: string[] }): SpecialtyLink | null {
  if (SOLAR_POST_LINKS[p.slug]) return SOLAR_POST_LINKS[p.slug];
  if (specialtySiteForTopic(p.category, p.keywords[0] ?? "") !== "solar") return null;
  return p.category === "storage-battery" || /蓄電池/.test(p.keywords[0] ?? "") ? SOLAR_PAGES.battery : SOLAR_PAGES.solar;
}

/** 地域ページの太陽光・蓄電池の項目から案内する、専門サイトのページ（戸塚区・横浜市は、サービスのページから案内しているので出さない） */
export function solarLinkForArea(areaSlug: string): SpecialtyLink | null {
  if (areaSlug === "sagamihara") return SOLAR_PAGES.subsidySagamihara;
  return null;
}

/* ------------------------------------------------------------------ */
/* エアコン                                                            */
/* ------------------------------------------------------------------ */
/**
 * エアコン・空調工事の専門サイト（https://www.yokoju-aircon.com）との分担と、案内のリンク先（2026-11-04）。
 *
 * 専門サイトが受け持つもの：横浜市（戸塚区を中心）の家庭用・業務用エアコンの取り付け・交換・修理、TESエアコン・ガスエアコンからの交換、
 *   高所・隠ぺい配管の工事、ガスチャージと、地域＋エアコン工事の検索語（「戸塚区 エアコン工事」「横浜市 エアコン工事」など）、
 *   エアコン工事の一般的な疑問（専門サイトの柱のページと自動投稿のコラムが書く）。
 * このサイトが受け持つもの：会社全体の紹介・エアコン以外の工事・エアコンと「ほかの工事」（外壁塗装の足場・リフォームなど）を
 *   まとめて頼む相談。
 *
 * - エアコンのサービスページ（AIRCON_SERVICES）は残し、ページの上の方に専門サイトの案内を出す（給湯器と同じ。読み手も専門サイトも横浜市）。
 *   主な検索語は「横浜総合住設 エアコン」のように会社名つきにし、地域＋エアコンの検索語は専門サイトに譲る（data/seo-keyword-map.ts の cedes）。
 * - コラムの自動投稿は、エアコンの題材を書かない（専門サイトの自動投稿が書く。isAirconTopic）。
 *   公開済みのエアコンの記事は残し、末尾に専門サイトのくわしいページの案内を出す（airconLinkForPost）。
 * - 専門サイトの URL を変えるときは、ここと lib/site.ts の specialtySites だけを直す。
 */

/** 専門サイトが受け持つ工事（このサイトのサービスの slug） */
export const AIRCON_SERVICES: readonly string[] = ["air-conditioner"];

/** 専門サイトが受け持つコラムのカテゴリ */
export const AIRCON_CLUSTERS: readonly BlogClusterId[] = ["air-conditioner"];

/** エアコンの話かどうかを見分ける語 */
const AIRCON_WORDS = /エアコン|空調/;

/** エアコンと、このサイトが受け持つほかの工事（外壁塗装・屋根・リフォームなど）をまとめて扱う話は、このサイトで書く */
const COMBINED_WORDS = /外壁|屋根|塗装|リフォーム|足場/;

/**
 * 題材（または記事）が、専門サイトの受け持ちか。カテゴリがエアコン、または主キーワードにエアコン・空調の語がある
 * （ほかの工事とまとめて扱う話は除く。例：「外壁塗装 エアコン 室外機 配管」はこのサイト）
 */
export function isAirconTopic(cluster: string, keyword: string): boolean {
  return (AIRCON_CLUSTERS as readonly string[]).includes(cluster) || (AIRCON_WORDS.test(keyword) && !COMBINED_WORDS.test(keyword));
}

/** 専門サイトのページ（ラベルは専門サイトの見出しに合わせる。2026-11-04 に確認） */
export const AIRCON_PAGES = {
  top: { label: siteConfig.specialtySites.aircon.label, url: airconSiteUrl("/") },
  yokohama: { label: "横浜のエアコン工事", url: airconSiteUrl("/") },
  home: { label: "家庭用エアコン工事", url: airconSiteUrl("/home-aircon") },
  installation: { label: "エアコン取付工事", url: airconSiteUrl("/home-aircon/installation") },
  replacement: { label: "エアコン交換", url: airconSiteUrl("/home-aircon/replacement") },
  highPlace: { label: "エアコン高所工事・取り付けにくい場所の工事", url: airconSiteUrl("/home-aircon/difficult-installation") },
  concealed: { label: "隠蔽配管のエアコン工事", url: airconSiteUrl("/home-aircon/concealed-piping") },
  tes: { label: "TESエアコンから電気のエアコンへの交換", url: airconSiteUrl("/home-aircon/tes-aircon") },
  gas: { label: "ガスエアコンから電気のエアコンへの交換", url: airconSiteUrl("/home-aircon/gas-aircon") },
  // 天井・壁の中に入ったエアコンと、室外機1台のマルチエアコンの入れ替え（2026-12-27 に専門サイトにできた）
  builtIn: { label: "天井・壁に埋め込むエアコンの交換", url: airconSiteUrl("/home-aircon/built-in-aircon") },
  multi: { label: "マルチエアコンの交換", url: airconSiteUrl("/home-aircon/multi-aircon") },
  business: { label: "業務用エアコン工事", url: airconSiteUrl("/business-aircon") },
  // 「戸塚区 エアコン工事」を受け持つ、専門サイトの戸塚区のページ（2026-11-04 にできた。それまでは /area）
  area: { label: "戸塚区のエアコン工事", url: airconSiteUrl("/area/totsuka") },
  coverWork: { label: "エアコンの取り替えと、配管の化粧カバー仕上げ（施工事例）", url: airconSiteUrl("/works/aircon-replace-decorative-cover") },
  laggingWork: { label: "業務用空調の屋外配管のラッキングカバー（施工事例）", url: airconSiteUrl("/works/air-conditioning-pipe-lagging") },
  // 専門サイトの施工事例の一覧（2026-12-07 に、会社の LINE アルバムから6件が増えた。このサイトには同じ事例を載せない）
  works: { label: "エアコン工事の施工事例", url: airconSiteUrl("/works") },
  photo: { label: "写真でかんたん見積もり", url: airconSiteUrl("/contact/photo") },
} satisfies Record<string, SpecialtyLink>;

/** 公開済みの記事ごとの、専門サイトのくわしいページ */
const AIRCON_POST_LINKS: Record<string, SpecialtyLink> = {
  "aircon-installation-pre-check": AIRCON_PAGES.installation,
  "aircon-pipe-tape-or-cover": AIRCON_PAGES.coverWork,
  "aircon-pipe-lagging-cover": AIRCON_PAGES.laggingWork,
  "aircon-work-refused-high-place": AIRCON_PAGES.highPlace,
};

/** 記事の末尾に出す、専門サイトのくわしいページ（エアコンの記事でなければ null。給湯器の記事を先に見分ける） */
export function airconLinkForPost(p: { slug: string; category: string; keywords: string[] }): SpecialtyLink | null {
  if (AIRCON_POST_LINKS[p.slug]) return AIRCON_POST_LINKS[p.slug];
  if (specialtySiteForTopic(p.category, p.keywords[0] ?? "") !== "aircon") return null;
  return AIRCON_PAGES.yokohama;
}

/** 地域ページのエアコンの項目から案内する、専門サイトのページ */
export function airconLinkForArea(areaSlug: string): SpecialtyLink | null {
  if (areaSlug === "totsuka") return AIRCON_PAGES.area;
  if (areaSlug === "yokohama") return AIRCON_PAGES.yokohama;
  return null;
}

/* ------------------------------------------------------------------ */
/* 共通                                                                */
/* ------------------------------------------------------------------ */
/** 題材（または記事）を受け持つ専門サイト（このサイトで書く題材なら null） */
export function specialtySiteForTopic(cluster: string, keyword: string): SpecialtySiteId | null {
  if (isBoilerTopic(cluster, keyword)) return "boiler";
  if (isSolarTopic(cluster, keyword)) return "solar";
  if (isAirconTopic(cluster, keyword)) return "aircon";
  return null;
}

/** 専門サイトに任せた題材か（このサイトのコラムの自動投稿では書かない） */
export function isHandedOverTopic(cluster: string, keyword: string): boolean {
  return specialtySiteForTopic(cluster, keyword) !== null;
}

/** 外部（専門サイト）の URL か。検索語の割り当て表で、検索語を譲った先として使う */
export function isSpecialtySiteUrl(url: string): boolean {
  return Object.values(siteConfig.specialtySites).some((s) => url === s.url || url.startsWith(`${s.url}/`));
}
