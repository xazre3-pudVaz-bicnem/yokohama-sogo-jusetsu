/**
 * 検索語の割り当て表（どの検索語を、どの URL で取りにいくか）。
 *
 * 決まり
 *   - **1つの検索意図は、1つの URL だけが担当する。** 同じ検索語を2つのページに割り当てない。
 *   - ページを増やす前に、ここに1行足す。すでに担当のページがある検索語なら、新しいページは作らず、担当のページを直す。
 *   - コラムの記事と施工事例は、数が増えていくので、ここには書かない。記事は frontmatter の keywords（先頭が主キーワード）、
 *     施工事例は data/works.ts の keyword、これから書く題材は lib/blog-generator/topics.ts の keyword に書く。
 *     ここの表と合わせた全体は lib/seo-map.ts が組み立て、重複は npm run seo:audit が知らせる（重複があるとビルド後の検査が失敗する）。
 *   - 関連するサービス・施工事例・記事は、それぞれのデータのつながり（works の services、記事の relatedServices など）から
 *     自動で求める（ここに二重に書かない）。一覧は docs/seo-audit-report.md に出る。
 *
 * 項目
 *   url               … ページの URL
 *   primaryKeyword    … 代表の検索語（title と h1 に、この語の言葉が入っていること）
 *   secondaryKeywords … 同じページで拾う、近い検索語
 *   searchIntent      … 検索する人が知りたいこと・したいこと
 *   contentType       … ページの種類
 *   parentTopic       … 上位のページ（Topic Cluster の親）。トップは null
 *   cedes             … このページでは取りにいかない検索語と、その担当のページ（取り合いを避けた記録）。
 *                       同じ会社の専門サイトに譲るときは、to に専門サイトの URL を書く（data/specialty.ts の BOILER_PAGES・SOLAR_PAGES）
 *
 * 給湯器（ガス給湯器・エコジョーズ・エコキュート・ハイブリッド給湯器・エネファームからの交換）の地域＋工事の検索語は、
 * 給湯器専門サイト（https://www.yokoju-boiler.com）が担当する。このサイトの給湯器のページは、会社名つきの検索語を担当する。
 *
 * 太陽光発電・蓄電池の地域＋工事の検索語（「戸塚区 太陽光発電」「横浜市 蓄電池」など）と一般的な疑問は、太陽光発電・蓄電池の専門サイト
 * 「横浜太陽光相談センター」（https://www.yokoju-solar.com）が担当する（2026-12-21 に専門サイトの地域が東京都練馬区から横浜市になった）。
 * このサイトの太陽光・蓄電池のページは、会社名つきの検索語を担当する（給湯器・エアコンと同じ分け方）。
 *
 * エアコン（家庭用・業務用の取り付け・交換・修理、TESエアコン・ガスエアコンからの交換など）の地域＋工事の検索語は、
 * エアコン・空調工事の専門サイト（https://www.yokoju-aircon.com）が担当する（2026-11-04）。このサイトのエアコンのページは、会社名つきの検索語を担当する。
 *
 * このファイルは、クライアント側のコンポーネントからも読めるよう、fs などサーバー専用のモジュールを import しない。
 */
import { AIRCON_PAGES, BOILER_PAGES, SOLAR_PAGES } from "@/data/specialty";

export type SeoContentType = "home" | "hub" | "service" | "area" | "company" | "support" | "blog-hub" | "works-hub" | "works-list" | "work" | "article" | "blog-category";

export type SeoPageEntry = {
  url: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  searchIntent: string;
  contentType: SeoContentType;
  parentTopic: string | null;
  cedes?: { keyword: string; to: string }[];
};

export const seoPages: SeoPageEntry[] = [
  /* ── トップ・案内のページ ── */
  {
    url: "/",
    primaryKeyword: "横浜総合住設",
    // 「横浜市 リフォーム」系は 2026-12-15 の依頼でトップへ（ほかのページの検索語と重ならないことは seo:audit で確かめる）
    secondaryKeywords: ["ヨコジュウ", "株式会社横浜総合住設", "横浜 総合住宅設備会社", "横浜市 リフォーム", "横浜 リフォーム会社"],
    // 工事ごとの検索意図（「戸塚区 リフォーム」の水まわり・内装など）は各サービスのページ。トップは、横浜市で依頼する会社を選ぶ段階
    searchIntent: "会社を名前で探している／横浜市で、リフォームと住宅設備の工事を任せる会社を選びたい（工事ごとのくわしい内容は、各サービスのページへ進む）",
    contentType: "home",
    parentTopic: null,
    cedes: [
      { keyword: "戸塚区 住宅設備", to: "/area/totsuka" },
      { keyword: "戸塚区 リフォーム", to: "/service/reform" },
      { keyword: "戸塚区 給湯器交換", to: BOILER_PAGES.totsuka.url },
      { keyword: "戸塚区 エアコン工事", to: AIRCON_PAGES.area.url },
    ],
  },
  {
    url: "/service",
    primaryKeyword: "横浜総合住設 事業内容",
    secondaryKeywords: ["横浜総合住設 サービス一覧", "住宅設備工事 種類"],
    searchIntent: "この会社に何を頼めるのかを、一覧で知りたい",
    contentType: "hub",
    parentTopic: "/",
  },
  {
    url: "/works",
    primaryKeyword: "横浜総合住設 施工事例",
    secondaryKeywords: ["住宅設備 施工事例 横浜", "横浜総合住設 実績"],
    searchIntent: "この会社が実際にどんな工事をしているのかを、写真で確かめたい",
    contentType: "works-hub",
    parentTopic: "/",
  },
  {
    url: "/area",
    primaryKeyword: "横浜総合住設 対応エリア",
    secondaryKeywords: ["住宅設備工事 対応エリア 神奈川 東京"],
    searchIntent: "自分の住んでいる地域に来てもらえるかを知りたい",
    contentType: "hub",
    parentTopic: "/",
  },
  {
    url: "/business",
    primaryKeyword: "住宅設備 協力業者 横浜",
    secondaryKeywords: ["設備工事 協力会社 神奈川", "工務店 設備工事 依頼", "ハウスメーカー 設備工事 外注"],
    searchIntent: "工務店・法人として、設備工事を任せられる協力先を探している",
    contentType: "support",
    parentTopic: "/",
  },
  {
    url: "/company",
    primaryKeyword: "横浜総合住設 会社概要",
    secondaryKeywords: ["横浜総合住設 所在地", "横浜総合住設 戸塚オフィス", "横浜総合住設 代表", "横浜総合住設 代表挨拶"],
    searchIntent: "会社の所在地・連絡先・事業内容と、代表の考えを確かめたい",
    contentType: "company",
    parentTopic: "/",
  },
  {
    url: "/flow",
    primaryKeyword: "住宅設備 工事の流れ",
    secondaryKeywords: ["現地調査 見積もり 流れ", "横浜総合住設 工事の流れ"],
    searchIntent: "問い合わせてから工事が終わるまで、何がどの順に進むのかを知りたい",
    contentType: "support",
    parentTopic: "/",
  },
  {
    url: "/faq",
    primaryKeyword: "横浜総合住設 よくある質問",
    secondaryKeywords: ["住宅設備工事 見積もり 無料 質問"],
    searchIntent: "見積もり・対応エリア・補助金など、頼む前の疑問を確かめたい",
    contentType: "support",
    parentTopic: "/",
  },
  {
    // 2026-12-26：2026-12-25 に閣議決定された2027年度の予算案。窓・水まわり・断熱のリフォームの分だけを受け持つ
    url: "/subsidy/2027",
    primaryKeyword: "リフォーム 補助金 2027 横浜",
    secondaryKeywords: [
      "先進的窓リノベ2027",
      "住宅省エネ2027キャンペーン",
      "みらいエコ・ストック2027",
      "住みつぐエコリフォーム",
      "窓 補助金 2027",
      "内窓 補助金 2027",
      "断熱リフォーム 補助金 2027",
      "リフォーム 補助金 令和9年度",
    ],
    searchIntent: "2027年度に、窓の断熱や水まわりのリフォームで使える国の補助の上限と条件、対象になる工事の時期、待つべきかを知りたい",
    contentType: "support",
    parentTopic: "/",
    cedes: [
      { keyword: "給湯器 補助金 2027", to: BOILER_PAGES.subsidy2027.url },
      { keyword: "給湯省エネ2027", to: BOILER_PAGES.subsidy2027.url },
      { keyword: "エコキュート 補助金 2027", to: BOILER_PAGES.subsidy2027.url },
      { keyword: "太陽光 補助金 2027 横浜", to: SOLAR_PAGES.subsidy2027.url },
      { keyword: "蓄電池 補助金 2027 横浜", to: SOLAR_PAGES.subsidy2027.url },
      { keyword: "内窓 補助金 2026", to: "/blog/inner-window-subsidy-2026" },
      { keyword: "横浜市 住宅設備 補助制度", to: "/area/yokohama" },
    ],
  },
  {
    url: "/contact",
    primaryKeyword: "横浜総合住設 問い合わせ",
    secondaryKeywords: ["横浜総合住設 見積もり 依頼", "横浜総合住設 LINE"],
    searchIntent: "見積もり・相談を、電話・LINE・フォームで申し込みたい",
    contentType: "support",
    parentTopic: "/",
  },
  {
    url: "/privacy",
    primaryKeyword: "横浜総合住設 プライバシーポリシー",
    secondaryKeywords: [],
    searchIntent: "個人情報の取り扱いを確かめたい",
    contentType: "support",
    parentTopic: "/",
  },
  {
    url: "/blog",
    primaryKeyword: "住宅設備 コラム",
    secondaryKeywords: ["横浜総合住設 コラム"],
    searchIntent: "設備の選び方・交換の時期・制度について、読みものを探している",
    contentType: "blog-hub",
    parentTopic: "/",
  },

  /* ── 地域 ── */
  {
    url: "/area/totsuka",
    primaryKeyword: "戸塚区 住宅設備",
    secondaryKeywords: ["横浜市戸塚区 住宅設備", "戸塚区 住宅設備工事", "戸塚区 住宅設備 業者"],
    searchIntent: "戸塚区で、住宅設備の工事を頼める地元の会社と、この地域の住まいならではの注意点を知りたい",
    contentType: "area",
    parentTopic: "/area",
    cedes: [
      { keyword: "戸塚区 リフォーム", to: "/service/reform" },
      { keyword: "戸塚区 給湯器交換", to: BOILER_PAGES.totsuka.url },
      { keyword: "戸塚区 エコキュート", to: BOILER_PAGES.totsuka.url },
      { keyword: "戸塚区 エアコン工事", to: AIRCON_PAGES.area.url },
      { keyword: "戸塚区 外壁塗装", to: "/service/exterior-painting" },
    ],
  },
  {
    url: "/area/yokohama",
    primaryKeyword: "横浜市 住宅設備",
    secondaryKeywords: ["横浜市 住宅設備工事", "横浜市 住宅設備 補助制度", "横浜市 省エネ設備 ポイント還元"],
    searchIntent: "横浜市で住宅設備の工事を頼める会社と、市の支援制度を知りたい",
    contentType: "area",
    parentTopic: "/area",
    cedes: [
      { keyword: "横浜市 給湯器交換", to: BOILER_PAGES.yokohama.url },
      { keyword: "横浜市 外壁塗装", to: "/service/exterior-painting" },
      { keyword: "横浜市 エコキュート", to: BOILER_PAGES.ecocute.url },
      { keyword: "横浜市 外壁塗装 補助金", to: "/blog/exterior-painting-subsidy-yokohama" },
      { keyword: "横浜市 介護保険 住宅改修 トイレ", to: "/blog/toilet-care-insurance-yokohama" },
    ],
  },
  {
    // 本社のある市（2026-12-27）。施工事例はまだ無い。固有の内容は、地形・住宅団地・市の補助の有無・色の決まり・「市内の施工業者」が条件の制度・本社
    url: "/area/sagamihara",
    primaryKeyword: "相模原市 リフォーム",
    secondaryKeywords: ["相模原市 リフォーム会社", "相模原市南区 リフォーム", "相模原市 住宅設備", "相模原市 外壁塗装", "相模原市 屋根塗装"],
    searchIntent: "相模原市で、リフォーム・外壁塗装・住宅設備の工事を頼める市内の会社と、市の補助や決まりを知りたい",
    contentType: "area",
    parentTopic: "/area",
    cedes: [
      { keyword: "相模原市 給湯器交換", to: BOILER_PAGES.sagamihara.url },
      { keyword: "相模原市 太陽光 補助金", to: SOLAR_PAGES.subsidySagamihara.url },
      { keyword: "相模原市 リフォーム 補助金", to: "/blog/reform-subsidy-sagamihara" },
      { keyword: "相模原市 外壁塗装 色", to: "/blog/exterior-color-rules-sagamihara" },
    ],
  },

  /* ── サービス（Pillar） ── */
  {
    url: "/service/water-heater",
    primaryKeyword: "横浜総合住設 給湯器",
    secondaryKeywords: ["ヨコジュウ 給湯器", "給湯器 交換 浴室リフォーム 同時"],
    searchIntent: "横浜総合住設に、ガス給湯器（エコジョーズを含む）の交換を、ほかの住まいの工事とあわせて頼めるかを知りたい",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "戸塚区 給湯器交換", to: BOILER_PAGES.totsuka.url },
      { keyword: "横浜市 給湯器交換", to: BOILER_PAGES.yokohama.url },
      { keyword: "ガス給湯器 交換", to: BOILER_PAGES.gas.url },
      { keyword: "エコジョーズ 交換", to: BOILER_PAGES.ecoJozu.url },
      { keyword: "給湯器 補助金", to: BOILER_PAGES.subsidy.url },
      { keyword: "ヨコジュウ エコキュート", to: "/service/ecocute" },
      { keyword: "横浜総合住設 エネファーム", to: "/service/ene-farm" },
      { keyword: "給湯器 交換時期", to: "/blog/water-heater-replacement-signs" },
      { keyword: "給湯器 号数", to: "/blog/water-heater-capacity-guide" },
    ],
  },
  {
    url: "/service/ecocute",
    primaryKeyword: "横浜総合住設 エコキュート",
    secondaryKeywords: ["ヨコジュウ エコキュート", "エコキュート 太陽光 同時 設置"],
    searchIntent: "横浜総合住設に、エコキュートの交換・新設を、基礎・電気の工事や太陽光発電とあわせて頼めるかを知りたい",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "戸塚区 エコキュート", to: BOILER_PAGES.totsuka.url },
      { keyword: "横浜市 エコキュート", to: BOILER_PAGES.ecocute.url },
      { keyword: "エコキュート 交換", to: BOILER_PAGES.ecocute.url },
      { keyword: "エコキュート 補助金", to: BOILER_PAGES.subsidyEcocute.url },
      { keyword: "エコキュート 搬入経路", to: "/blog/totsuka-ecocute-carry-in-route" },
      { keyword: "給湯省エネ2026事業", to: "/blog/kyutou-shoene-2026-outline" },
    ],
  },
  {
    url: "/service/ene-farm",
    primaryKeyword: "横浜総合住設 エネファーム",
    secondaryKeywords: ["エネファーム 撤去 床暖房 つなぎ替え"],
    searchIntent: "横浜総合住設に、エネファームの撤去と、床暖房・浴室乾燥機のつなぎ替えを含めた取り替えを頼めるかを知りたい",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "エネファーム 交換", to: BOILER_PAGES.eneFarm.url },
      { keyword: "エネファーム 補助金", to: BOILER_PAGES.subsidyEneFarm.url },
    ],
  },
  {
    url: "/service/eco-one",
    primaryKeyword: "横浜総合住設 ECO ONE",
    secondaryKeywords: ["ヨコジュウ エコワン", "ECO ONE 床暖房 つなぎ替え"],
    searchIntent: "横浜総合住設に、ECO ONE（ハイブリッド給湯暖房）の設置を、床暖房や浴室暖房乾燥機とのつなぎ込みまで含めて頼めるかを知りたい",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "ECO ONE 設置", to: BOILER_PAGES.hybrid.url },
      { keyword: "ハイブリッド給湯器 横浜", to: BOILER_PAGES.hybrid.url },
      { keyword: "ECO ONE 補助金", to: BOILER_PAGES.subsidyEcoOne.url },
    ],
  },
  {
    url: "/service/toilet",
    primaryKeyword: "戸塚区 トイレ交換",
    secondaryKeywords: ["戸塚区 トイレリフォーム", "横浜市 トイレ交換", "トイレ 交換 費用", "トイレ 水漏れ 交換"],
    searchIntent: "戸塚区・横浜市で、便器の交換やトイレのリフォームを頼める会社を探している",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "トイレ 排水芯", to: "/blog/toilet-drain-position-check" },
      { keyword: "トイレ 介護保険 住宅改修", to: "/blog/toilet-care-insurance-yokohama" },
    ],
  },
  {
    url: "/service/air-conditioner",
    primaryKeyword: "横浜総合住設 エアコン",
    secondaryKeywords: ["ヨコジュウ エアコン", "エアコン 交換 外壁塗装 同時"],
    searchIntent: "横浜総合住設に、エアコンの取り付け・交換を、外壁塗装やリフォームなど、ほかの住まいの工事とあわせて頼めるかを知りたい",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "戸塚区 エアコン工事", to: AIRCON_PAGES.area.url },
      { keyword: "戸塚区 エアコン取り付け", to: AIRCON_PAGES.area.url },
      { keyword: "横浜市 エアコン工事", to: AIRCON_PAGES.yokohama.url },
      { keyword: "戸塚区 エアコン交換", to: AIRCON_PAGES.replacement.url },
      { keyword: "エアコン 高所 工事", to: AIRCON_PAGES.highPlace.url },
      { keyword: "業務用エアコン 横浜", to: AIRCON_PAGES.business.url },
      { keyword: "エアコン 化粧カバー", to: "/blog/aircon-pipe-tape-or-cover" },
    ],
  },
  {
    url: "/service/exterior-painting",
    primaryKeyword: "戸塚区 外壁塗装",
    secondaryKeywords: ["横浜市戸塚区 外壁塗装", "横浜市 外壁塗装", "戸塚区 外壁 塗り替え", "戸塚区 外壁塗装 見積もり"],
    searchIntent: "戸塚区・横浜市で、外壁の塗り替えを頼める会社と、塗り替えの判断材料を知りたい",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "戸塚区 屋根塗装", to: "/service/roof-painting" },
      { keyword: "外壁塗装 3回塗り", to: "/blog/exterior-painting-three-coats" },
      { keyword: "横浜市 外壁塗装 補助金", to: "/blog/exterior-painting-subsidy-yokohama" },
      { keyword: "横浜市 外壁塗装 色 決まり", to: "/blog/exterior-color-rules-yokohama" },
      { keyword: "外壁塗装 訪問業者 指摘", to: "/blog/exterior-painting-door-to-door-warning" },
    ],
  },
  {
    url: "/service/roof-painting",
    primaryKeyword: "戸塚区 屋根塗装",
    secondaryKeywords: ["横浜市 屋根塗装", "戸塚区 屋根 塗り替え", "屋根塗装 費用", "屋根塗装 時期", "スレート屋根 塗装"],
    searchIntent: "戸塚区・横浜市で、屋根の塗り替えを頼める会社と、塗装が要るかどうかの判断材料を知りたい",
    contentType: "service",
    parentTopic: "/service",
    cedes: [{ keyword: "戸塚区 外壁塗装", to: "/service/exterior-painting" }],
  },
  {
    url: "/service/solar",
    primaryKeyword: "横浜総合住設 太陽光",
    secondaryKeywords: ["ヨコジュウ 太陽光", "太陽光発電 屋根塗装 同時 工事"],
    searchIntent: "横浜総合住設に、太陽光発電の設置を、屋根塗装や蓄電池などほかの工事とあわせて頼めるかを知りたい",
    contentType: "service",
    parentTopic: "/service",
    // 地域＋太陽光の検索語は、太陽光発電・蓄電池の専門サイト（横浜市）に譲る（2026-12-21。data/specialty.ts）
    cedes: [
      { keyword: "戸塚区 太陽光発電", to: SOLAR_PAGES.top.url },
      { keyword: "横浜 太陽光発電", to: SOLAR_PAGES.top.url },
      { keyword: "横浜市 太陽光発電 設置", to: SOLAR_PAGES.top.url },
      { keyword: "横浜市 太陽光 補助金", to: SOLAR_PAGES.subsidy.url },
      { keyword: "横浜 住宅用太陽光発電", to: SOLAR_PAGES.solar.url },
      { keyword: "太陽光 屋根 方角 影", to: SOLAR_PAGES.solar.url },
      { keyword: "太陽光 自家消費 売電", to: SOLAR_PAGES.solar.url },
      // すでに太陽光がある家のパワコン交換・点検（2026-12-22。専門サイトの /power-conditioner）
      { keyword: "横浜 パワコン 交換", to: SOLAR_PAGES.powerConditioner.url },
      { keyword: "横浜 太陽光 点検", to: SOLAR_PAGES.powerConditioner.url },
      { keyword: "太陽光パネル 屋根塗装 順番", to: "/blog/roof-painting-before-solar-panels" },
    ],
  },
  {
    url: "/service/storage-battery",
    primaryKeyword: "横浜総合住設 蓄電池",
    secondaryKeywords: ["ヨコジュウ 蓄電池", "蓄電池 給湯器 エアコン まとめて 相談"],
    searchIntent: "横浜総合住設に、家庭用蓄電池の設置を、給湯器やエアコンなど家の設備全体とあわせて頼めるかを知りたい",
    contentType: "service",
    parentTopic: "/service",
    // 地域＋蓄電池の検索語は、太陽光発電・蓄電池の専門サイト（横浜市）に譲る（2026-12-21。data/specialty.ts）
    cedes: [
      { keyword: "戸塚区 蓄電池", to: SOLAR_PAGES.battery.url },
      { keyword: "横浜 蓄電池", to: SOLAR_PAGES.battery.url },
      { keyword: "横浜市 蓄電池 設置", to: SOLAR_PAGES.battery.url },
      { keyword: "横浜市 蓄電池 補助金", to: SOLAR_PAGES.subsidy.url },
      { keyword: "家庭用蓄電池 全負荷 特定負荷", to: SOLAR_PAGES.battery.url },
      // すでにある太陽光への蓄電池の後付けは、2026-12-22 から専門サイトの /battery-retrofit
      { keyword: "既設 太陽光 蓄電池 追加", to: SOLAR_PAGES.batteryRetrofit.url },
      { keyword: "蓄電池 後付け 横浜", to: SOLAR_PAGES.batteryRetrofit.url },
      { keyword: "横浜 太陽光 蓄電池", to: SOLAR_PAGES.solarBattery.url },
    ],
  },
  {
    url: "/service/kitchen-equipment",
    primaryKeyword: "戸塚区 ビルトインコンロ 交換",
    secondaryKeywords: ["戸塚区 レンジフード 交換", "横浜市 ガスコンロ 交換", "レンジフード 交換 費用", "ビルトインコンロ 交換 費用"],
    searchIntent: "戸塚区・横浜市で、ビルトインコンロやレンジフードの交換を頼める会社を探している",
    contentType: "service",
    parentTopic: "/service",
  },
  {
    url: "/service/reform",
    primaryKeyword: "戸塚区 リフォーム",
    secondaryKeywords: ["横浜市戸塚区 リフォーム会社", "戸塚区 水まわりリフォーム"],
    searchIntent: "戸塚区で、水まわりや内装のリフォームをまとめて頼める会社を探している",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "戸塚区 浴室リフォーム", to: "/service/reform/bathroom" },
      { keyword: "戸塚区 キッチンリフォーム", to: "/service/reform/kitchen" },
      { keyword: "戸塚区 洗面台 交換", to: "/service/reform/washroom" },
      { keyword: "戸塚区 内装リフォーム", to: "/service/reform/interior" },
      { keyword: "戸塚区 トイレリフォーム", to: "/service/toilet" },
      { keyword: "リフォーム 解体工事", to: "/service/demolition" },
      { keyword: "リフォーム 補助金 2027 横浜", to: "/subsidy/2027" },
    ],
  },
  /* 住宅リフォームの下のページ（2026-12-27。それまでは /service/reform の中の短い説明だけだった） */
  {
    url: "/service/reform/bathroom",
    primaryKeyword: "戸塚区 浴室リフォーム",
    secondaryKeywords: ["横浜市 ユニットバス 交換", "戸塚区 お風呂 リフォーム", "在来浴室 ユニットバス 工期", "ユニットバス サイズ 1616 見かた"],
    searchIntent: "戸塚区・横浜市で、浴室の入れ替えを頼める会社と、工事の日数・入る大きさ・寒さや段差の直し方を知りたい",
    contentType: "service",
    parentTopic: "/service/reform",
    cedes: [
      { keyword: "浴室暖房乾燥機 交換 横浜", to: "/service/other" },
    ],
  },
  {
    url: "/service/reform/kitchen",
    primaryKeyword: "戸塚区 キッチンリフォーム",
    secondaryKeywords: ["横浜市 システムキッチン 交換", "キッチン 交換 工期 何日", "キッチン 高さ 選び方 身長"],
    searchIntent: "戸塚区・横浜市で、キッチンの入れ替えを頼める会社と、工事の日数・幅と高さの選び方・工事中の暮らし方を知りたい",
    contentType: "service",
    parentTopic: "/service/reform",
    cedes: [{ keyword: "ビルトインコンロ 交換 戸塚区", to: "/service/kitchen-equipment" }],
  },
  {
    url: "/service/reform/washroom",
    primaryKeyword: "戸塚区 洗面台 交換",
    secondaryKeywords: ["戸塚区 洗面所リフォーム", "横浜市 洗面化粧台 交換", "洗面台 交換 サイズ 測り方"],
    searchIntent: "戸塚区・横浜市で、洗面台の交換や洗面所の内装を頼める会社と、測る場所・日数・床や壁まで直すかの決め方を知りたい",
    contentType: "service",
    parentTopic: "/service/reform",
  },
  {
    url: "/service/reform/interior",
    primaryKeyword: "戸塚区 壁紙 張り替え",
    secondaryKeywords: ["戸塚区 内装リフォーム", "戸塚区 クロス 張り替え", "横浜市 フローリング 張り替え", "フローリング 張り替え 重ね張り 違い"],
    searchIntent: "戸塚区・横浜市で、壁紙や床の張り替えを頼める会社と、床を剥がすか重ねて張るかの決め方・日数・壁紙の選び方を知りたい",
    contentType: "service",
    parentTopic: "/service/reform",
    cedes: [
      { keyword: "戸塚区 畳 張り替え", to: "/service/tatami" },
      { keyword: "マンション リフォーム 管理規約 確認", to: "/blog/mansion-reform-rules-check" },
    ],
  },
  {
    url: "/service/window",
    primaryKeyword: "内窓 設置 戸塚区",
    secondaryKeywords: ["横浜市 内窓 設置", "戸塚区 窓 交換", "横浜市 窓 交換", "窓リフォーム 戸塚区"],
    searchIntent: "戸塚区・横浜市で、内窓の設置や窓の取り替えを頼める会社と、内窓と取り替えの違い・使える補助制度を知りたい",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "窓 補助金 2027", to: "/subsidy/2027" },
      { keyword: "内窓 補助金 2026", to: "/blog/inner-window-subsidy-2026" },
    ],
  },
  {
    url: "/service/tatami",
    primaryKeyword: "戸塚区 畳 張り替え",
    secondaryKeywords: ["横浜市 畳 張り替え", "戸塚区 襖 張り替え", "戸塚区 畳 表替え", "琉球畳 張り替え 横浜"],
    searchIntent: "戸塚区・横浜市で、畳や襖の張り替え（琉球畳への張り替えを含む）を頼める会社と、張り替えの方法の違いを知りたい",
    contentType: "service",
    parentTopic: "/service",
  },
  {
    url: "/service/demolition",
    primaryKeyword: "リフォーム 解体工事",
    secondaryKeywords: ["内装解体 横浜", "戸塚区 解体 リフォーム", "キッチン 浴室 解体 撤去", "戸塚区 解体工事"],
    searchIntent: "リフォームに伴う解体（内装・設備の撤去）を、工事と合わせて頼みたい。※建物をまるごと壊す解体は対応していないことを、ページの冒頭で伝える",
    contentType: "service",
    parentTopic: "/service",
  },
  {
    url: "/service/garden",
    primaryKeyword: "戸塚区 外構工事",
    secondaryKeywords: ["戸塚区 外構", "戸塚区 造園", "戸塚区 庭木 剪定", "戸塚区 ウッドデッキ", "横浜市 庭木 伐採"],
    searchIntent: "戸塚区・横浜市で、庭木の手入れや外構の工事を頼める会社を探している",
    contentType: "service",
    parentTopic: "/service",
  },
  {
    url: "/service/other",
    primaryKeyword: "浴室暖房乾燥機 交換 横浜",
    secondaryKeywords: ["戸塚区 浴室暖房乾燥機", "カップボード 設置 横浜", "水栓 交換 戸塚区"],
    searchIntent: "浴室暖房乾燥機・カップボード・水栓・配線など、専用のページが無い設備の工事を頼めるかを知りたい",
    contentType: "service",
    parentTopic: "/service",
    cedes: [
      { keyword: "戸塚区 住宅設備工事", to: "/area/totsuka" },
      // 2026-10-20 に、内窓を専用のページに分けた
      { keyword: "内窓 設置 戸塚区", to: "/service/window" },
    ],
  },
];

/** 比べるために、検索語をそろえる（空白の違い・語の順番の違いを同じものとして扱う） */
export function normalizeKeyword(k: string): string {
  return k
    .toLowerCase()
    .replace(/[\s　]+/g, " ")
    .trim()
    .split(" ")
    .sort()
    .join(" ");
}

/** 固定ページが担当している検索語（そろえた形）→ 担当の URL。記事や題材が同じ語を狙っていないかの判定に使う */
export function fixedKeywordOwners(): Map<string, string> {
  const map = new Map<string, string>();
  for (const p of seoPages) for (const k of [p.primaryKeyword, ...p.secondaryKeywords]) map.set(normalizeKeyword(k), p.url);
  return map;
}

export function seoPageFor(url: string): SeoPageEntry | undefined {
  return seoPages.find((p) => p.url === url);
}

/** そのページの検索語（meta keywords 用。先頭が主キーワード）。表に無いページは undefined */
export function keywordsFor(url: string): string[] | undefined {
  const p = seoPageFor(url);
  return p ? [p.primaryKeyword, ...p.secondaryKeywords] : undefined;
}
