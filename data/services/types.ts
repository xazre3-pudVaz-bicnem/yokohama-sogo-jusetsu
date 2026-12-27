import type { ImageKey } from "@/lib/images";
import type { SpecialtySiteId } from "@/lib/site";

/** サービスの分類（トップページと一覧ページの並び） */
export type ServiceCategoryId = "equipment" | "energy" | "exterior" | "reform" | "site";

/** コラムのカテゴリ（lib/blog-clusters.ts の id と同じ） */
export type BlogClusterId =
  | "water-heater"
  | "ecocute"
  | "ene-farm"
  | "eco-one"
  | "air-conditioner"
  | "toilet"
  | "kitchen"
  | "range-hood"
  | "exterior-painting"
  | "roof-painting"
  | "solar"
  | "storage-battery"
  | "reform"
  | "demolition"
  | "garden"
  | "housing-equipment"
  | "subsidy"
  | "yokohama"
  | "totsuka";

/**
 * よくある質問。link は、答えの中で「〇〇のページをご覧ください」のように指しているページ
 * （答えの下にリンクを出す。構造化データ（FAQPage）の答えには入れない）。指しているページがあるときだけ書く。
 */
export type ServiceFaq = { q: string; a: string; link?: FaqLink };

/** よくある質問の答えの下に出すリンク。service … サービスのスラッグ（「〇〇のページ」）、href … それ以外のページ */
export type FaqLink = { service: string } | { href: string; label: string };

/** 出典。公式のページで確かめた数字や決まりを書いたときに、ページの最後の「このページの出典」に出す */
export type SourceRef = { label: string; url: string; checkedAt: string };

/**
 * 横棒のグラフ（公的な統計の数字だけに使う。数字は data/housing-stats.ts から）。
 * series は系列の名前（1つか2つ。1つなら凡例を出さない）、rows の values は series と同じ順
 */
export type StatChart = { caption: string; series: string[]; unit: "%" | "戸"; rows: { label: string; values: number[] }[]; note: string };

export type GuideItem = {
  title: string;
  body: string;
  /** 工程の日（「1日目」など）。steps で、番号の丸の代わりに出す（番号と日にちが食い違って見えないように） */
  day?: string;
  /** 題名に添える短い札（「水を止める時間あり」など） */
  tag?: string;
};

/** 対応している工事の1行。service … この工事をくわしく書いた、別のサービスページ（スラッグ。行の終わりにリンクを出す） */
export type MenuItem = { title: string; body: string; service?: string };

/** 解説の区画に添える図（components/service/ServiceFigures.tsx） */
export type ServiceFigureId = "bath-size" | "kitchen-height";

export type ServiceGuide = {
  /** ページ内リンク用の id */
  id: string;
  /** 内容が一目で分かる見出し（「交換時期の目安」「施工工程」など。キャッチコピーにしない） */
  heading: string;
  intro?: string;
  items: GuideItem[];
  /** この区画の下に出す表（ページに1つだけの表は、service.table と layout の table: true でもよい） */
  table?: ServiceTable;
  /** この区画に添える図 */
  figure?: ServiceFigureId;
  /**
   * この区画の話を、くわしく扱っている別のページ（区画の終わりに、リンクつきで1行ずつ案内する）。
   * 検索意図を分けたページ同士を、本文の文脈の中でつなぐために使う（同じ内容をこのページに書き足さない）。
   * リンク先が、text の内容を実際に扱っているときだけ書く。
   *   service … サービスのスラッグ（「〜は、〇〇のページにまとめています。」）
   *   post    … コラムの slug（「〜は、コラム「題名」にまとめています。」。その記事が無いときは出さない）
   * text は「〜は」に続く形で書く。
   */
  more?: GuideMore[];
};

/** 2027年度の国の補助（予算案）の短い案内。link は /subsidy/2027 か、専門サイトの /subsidy/2027（data/specialty.ts） */
export type NextSubsidyNote = { title: string; body: string; link: { href: string; label: string } };

export type GuideMore = { service: string; text: string } | { post: string; text: string };

export type ServiceTable = {
  caption: string;
  head: string[];
  rows: string[][];
  note?: string;
  /** スマホでは、行ごとに「見出し → 列の名前と中身」を縦に並べる（中身の文が長い表。横にスクロールさせない） */
  stack?: boolean;
};

/** 本文に置く写真。caption を書かない写真は「イメージ」と表示される（当社の現場の写真には、その旨を caption に書く） */
export type BlockPhoto = { image: ImageKey; alt: string; caption?: string };

/**
 * ページ本文の区画。サービスごとに、置く順番と見せ方（variant）を決める。
 *
 * すべてのサービスを同じ順番・同じ見せ方にしないこと（どのページも同じ型に見えるため）。
 * 給湯器は交換の判断と機種の比較、外壁塗装は劣化の症状と工程、解体は対応範囲と事前の確認、というように、
 * その工事で読む人がまず知りたいことを先頭に置く。
 * 「よくある質問」「関連コラム」「関連するサービス」は、どのページでも最後に出る（ここには書かない）。
 */
export type ServiceBlock =
  /** 相談のきっかけ・症状の一覧（worries）。見出しはサービスごとに自然な言葉にする */
  | { type: "signs"; heading: string; lead?: string }
  /**
   * 対応工事（menu）
   *   rows    … 見出しを左、工事名と説明の行を右に
   *   photo   … 写真を横に置く（写真は subImage）
   *   columns … 2〜3列に並べる
   */
  | { type: "menu"; heading: string; variant: "rows" | "photo" | "columns" }
  /**
   * 解説（guides のうち id が一致する1件）
   *   columns … 項目を横に並べる（種類の違い・症状など、並べて比べるもの）
   *   rows    … 見出しを左、項目の行を右に（確認事項など）
   *   steps   … 番号つきの手順（順番のある工程だけ。順番の無い項目には使わない）
   *   photo   … 写真を横に置く
   * table: true で、比較表（table）をこの区画の下に出す。
   * signs: true で、相談のきっかけ（worries）をこの区画の中に添える（内容が重なるので、別の区画にしないとき）。
   */
  | { type: "guide"; id: string; variant: "columns" | "rows" | "steps" | "photo"; photos?: BlockPhoto[]; table?: boolean; signs?: boolean }
  /** 対応範囲の注記（scope） */
  | { type: "scope"; heading: string }
  /** 当社の施工現場の写真。compact: true は、元の写真が小さいとき（幅を抑えて2枚を横に並べる） */
  | { type: "photos"; heading: string; lead?: string; photos: BlockPhoto[]; compact?: boolean }
  /** 現場の実務にもとづく補足（note） */
  | { type: "note" }
  /** 費用の考え方（cost） */
  | { type: "cost" }
  /** 補助金・支援制度（subsidyIds） */
  | { type: "subsidy" }
  /** このサービスの施工事例（data/works.ts）。事例が無いサービスでは何も出ない */
  | { type: "works" }
  /** 戸塚区・横浜市での工事（local） */
  | { type: "local" }
  /**
   * 同じ会社の専門サイトの案内（specialtySite）を、この位置に出す（直前の区画の続きとして、同じ地色で）。
   * layout に置かないときは、ページの冒頭（目次の下）に出す（給湯器のページ）。
   * （2026-12-20 までは、太陽光・蓄電池のページだけ、専門サイトが練馬区向けだったため、戸塚区の話（local）のあとに置いていた。
   * 2026-12-21 に専門サイトの地域が横浜市になり、ほかの専門サイトと同じく冒頭に出す）
   */
  | { type: "specialty" };

export type Service = {
  slug: string;
  /**
   * 親のサービス（data/services のスラッグ）。入れると、このサービスは親の下のページになる
   * （URL は /service/<親>/<slug>。パンくずにも親が入る。例：住宅リフォームの下の「キッチンリフォーム」）。
   * 親にできるのは、parent を持たないサービスだけ（2段まで）。
   */
  parent?: string;
  category: ServiceCategoryId;
  /** ページ・一覧に出す名称 */
  name: string;
  /** メニュー用の短い名称 */
  shortName: string;
  /** 主写真（イメージ写真）。実際の施工写真は施工事例のデータ側にある */
  image: ImageKey;
  imageAlt: string;
  /** 冒頭の写真の説明（当社の現場の写真のときに書く。イメージ写真には書かない） */
  imageCaption?: string;
  /** 本文の途中に置く写真 */
  subImage?: ImageKey;
  subImageAlt?: string;
  /** 一覧に添える一言（工事の内容をそのまま書く。キャッチコピーにしない） */
  catch: string;
  /** 一覧ページの説明 */
  summary: string;
  /**
   * title は検索結果向け、h1 は読む人向け。同じ検索語を入れてよいが、同じ文にそろえる必要はない。
   * どの検索語をこのページで取りにいくかは、data/seo-keyword-map.ts に書く（ここには書かない）。
   */
  seo: { title: string; description: string };
  h1: string;
  lead: string;
  /** 内容を最後に見直した日（YYYY-MM-DD）。sitemap.xml の lastmod に使う。文章や表を直したら、この日付も直す */
  updatedAt: string;
  /**
   * このページでは扱わず、別のサービスページにまとめている工事（冒頭の下に、リンクつきで案内する）。
   * 検索意図を分けたページ同士を、内容の分かる言葉でつなぐために使う（例：給湯器のページ → エコキュートのページ）。
   * text は「〜は」に続く形で書く（例：「ガス給湯器からエコキュートへの切り替え」）。
   */
  seeAlso?: { service: string; text: string }[];
  /** 対応範囲についての注意書き（例：解体はリフォームに伴うものだけ） */
  scope?: string;
  /** 相談のきっかけ・症状 */
  worries: string[];
  /** 対応している工事 */
  menu: MenuItem[];
  /** 選び方・交換時期・工程などの解説 */
  guides: ServiceGuide[];
  table?: ServiceTable;
  /** 費用の考え方（金額は書かない。何で変わるかを説明する） */
  cost: { intro: string; factors: { title: string; body: string }[] };
  /**
   * 現場の実務にもとづく補足。label は内容が分かる見出しにする
   * （「お問い合わせの前にご用意いただくとよいもの」「施工前に確認すること」など）。
   */
  note: { label: string; text: string };
  /**
   * 戸塚区・横浜市でこの工事を頼むときの話（このページだけの内容）。
   * more は、区画の終わりに案内する、くわしく扱っている別のページ（guides の more と同じ書き方）。
   * chart は、戸塚区の統計のグラフ（data/housing-stats.ts。同じグラフを2つのページに出さない）
   */
  local: { heading: string; body: string[]; chart?: StatChart; more?: GuideMore[] };
  faqs: ServiceFaq[];
  /** 出典（公式のページで確かめた数字・決まりを書いたページだけ。ページの最後に一覧で出す） */
  sources?: SourceRef[];
  /** 本文の区画の順番と見せ方 */
  layout: ServiceBlock[];
  /** 関連サービスのスラッグ */
  related: string[];
  /** 関連コラムのカテゴリ */
  blogClusters: BlogClusterId[];
  /** 関連する補助金（data/subsidies.ts の id） */
  subsidyIds?: string[];
  /**
   * 2027年度の国の補助（予算案）の短い案内（components/sections/NextSubsidy.tsx）。この工事に関係することだけを書く。
   * 数値は docs/VERIFIED_FACTS.md の「住宅省エネ2027キャンペーン（予算案）」にあるものだけ。「予定」「見込み」と分かる言い方にする
   */
  nextSubsidy?: NextSubsidyNote;
  /**
   * この工事をくわしく扱う専門サイト（同じ会社が運営）。入れると、専門サイトの案内が出る
   * （出す位置は layout の specialty。置かなければ、ページの上の方）。
   * 公式サイトは会社全体・施工実績・ほかの工事とのまとめての相談を担い、専門サイトは分野を深掘りする（同じ文章を載せない）。
   *   site  … どの専門サイトか（lib/site.ts の specialtySites）。名前と URL はそこから出す
   *   title … 案内の一言（見出しの要素にはしない）
   *   note  … 専門サイトに何があるか（1文）
   *   links … 専門サイトの、このページに近いページ（data/specialty.ts の BOILER_PAGES・SOLAR_PAGES から選ぶ）
   */
  specialtySite: { site: SpecialtySiteId; title: string; note: string; links: { label: string; url: string }[] } | null;
};

export type ServiceCategory = {
  id: ServiceCategoryId;
  name: string;
  /** 分類の一言 */
  description: string;
};
