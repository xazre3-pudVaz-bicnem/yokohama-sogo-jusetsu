import type { ImageKey } from "@/lib/images";

/**
 * 施工事例
 *
 * 事例の元は2つ（source.type）。
 *   instagram … 公式 Instagram（@yokohamatotalhousingsolutions）の投稿
 *   line      … 会社から LINE で受け取った現場の写真と、代表の説明（2026-10-20 のアルバム「工事写真」、2026-12-07 のアルバム など）
 * 書いてよいのは、投稿文・代表の説明・アルバムの名前に書かれていることと、写真から確かに読み取れることだけ。
 *   - 施工地域・施工期間・金額は、どれにも書かれていないので null（画面に出ない）
 *   - 施工時期は、アルバムの名前に日付があるもの（2026-12-07 に受け取ったアルバム。R8＝2026年）だけ、年と月まで入れる
 *   - メーカー名は、投稿文・ハッシュタグに書かれているものと、新しい機器の銘板・リモコンに読めるものだけ
 *     （写真に写っていても、新しい機器か外した機器か分からなければ書かない）。型番は、銘板で読める字だけ
 *   - comment は Instagram の投稿文の言葉を、絵文字を除いてそのまま使う（言い換えない）。LINE の事例は null
 *   - 施工前・施工後のラベルは、写真と説明から確かに分かるものだけに付ける
 * 情報が分かったら、該当の項目に値を入れるだけで、詳細ページと一覧に表示される。
 *
 * 事例を増やすとき（Instagram の投稿や、現場で撮った写真から）
 *   1. 写真を assets/instagram/ か assets/line/ に置き、scripts/prepare-images.mjs の表に足して実行
 *      （ファイル名＝画像のキーは、内容が分かる英語にする。例：works/water-heater-wall-after）
 *   2. 下の配列に1件足す（services の先頭が、その事例の代表サービス）
 *   3. keyword に、その事例が代表になる検索語を書く（ほかのページと同じ語にしない。npm run seo:audit が重複を知らせる）
 *   4. area に地域を入れると、題名と title に地域名が付き、地域ページにもその事例が出る
 *      （市区まで。町名・番地など、お宅が特定される情報は書かない。確認できていない地域を、推測で入れない）
 * 足した事例は、何もしなくても次の場所に出る：
 *   施工事例の一覧／代表サービスのページ／サービス別の事例一覧（3件以上あるサービス）／地域ページ（area があるとき）／
 *   関係するコラムの記事の下／サイトマップ
 */

export type WorkImage = {
  key: ImageKey;
  alt: string;
  /** 写真の左上に出すラベル（施工前・施工中・施工後 など） */
  label?: string;
};

/** 機器（メーカー・型番は、投稿文や銘板の写真で確かめられたものだけ） */
export type WorkProduct = { maker?: string; name: string; model?: string };

export type Work = {
  slug: string;
  /** 題名。工事の内容が分かる言葉にする（「施工事例01」のような題名にしない）。地域名は area から自動で付くので、ここには書かない */
  title: string;
  /** この事例のページが代表になる検索語（例：エアコン 高所 取替 施工事例） */
  keyword: string;
  /** 関係するサービスのスラッグ（先頭が代表） */
  services: string[];
  /** 一覧に出す区分 */
  category: string;
  summary: string;
  cover: WorkImage;
  /**
   * 施工地域。確認できたものだけ（例：{ areaSlug: "totsuka", city: "横浜市", ward: "戸塚区", label: "横浜市戸塚区" }）。
   * 市区まで。町名・番地は書かない。areaSlug は、data/areas.ts に公開中の地域ページがあるときだけ入れる。
   */
  area: { areaSlug?: string; city?: string; ward?: string; label: string } | null;
  /** 施工時期（例："2026年8月"）。未確認なら null */
  completedAt: string | null;
  /** 施工期間（例："1日"）。未確認なら null */
  duration: string | null;
  /** 取り付けた機器・使用した商品 */
  products: WorkProduct[];
  /** 取り替える前の機器（分かるものだけ） */
  existing?: WorkProduct[];
  /** お客様のお悩み（投稿に書かれているものだけ） */
  worry: string | null;
  /** 工事で難しかった点（分かるものだけ。創作しない） */
  difficulty?: string;
  /** 施工内容 */
  content: string[];
  /** 施工のポイント */
  points: { title: string; body: string }[];
  /** 横浜総合住設からのコメント（Instagram の投稿文より） */
  comment: string | null;
  /** 施工前後の組 */
  beforeAfter: { title: string; before: WorkImage; after: WorkImage }[];
  /** そのほかの写真（工程順） */
  gallery: WorkImage[];
  /** 写真についての注記 */
  photoNote?: string;
  /** 関連するコラムの記事のスラッグ（省略すると、この事例にリンクしている記事と、同じサービスの記事から選ぶ） */
  relatedArticles?: string[];
  /**
   * 事例の元。postedAt は、Instagram の投稿日か、会社から写真を受け取った日（一覧の並び順と、構造化データの公開日に使う）。
   * LINE で受け取った写真には、公開されている元の投稿が無いので url を持たない
   */
  source: { type: "instagram"; url: string; postedAt: string } | { type: "line"; postedAt: string };
  /** 内容を最後に直した日（YYYY-MM-DD。省略時は投稿日）。sitemap.xml の lastmod と構造化データの dateModified に使う */
  updatedAt?: string;
};

/** サービス別の事例一覧のページを作るのに必要な件数（これ未満のサービスは、一覧のページを作らない） */
export const MIN_WORKS_FOR_LIST = 3;

export const works: Work[] = [
  /*
   * 2026-12-25 に依頼者（織田さん）経由で受け取った写真：太陽光発電の工事（20枚）と、LINE アルバム「エアコン修理」（16枚）。
   * 依頼者の指示で、ヨコジュウの4サイト・葛飾給湯サービス・SOLAR SHIFT に同じ写真を載せる。
   * 施工地域・日付・新設か交換か・蓄電池の有無・パネルのメーカーと容量・直した故障の内容は分からないので書かない（docs/TODO.md の D-9）。
   * 本文は、写真と、銘板・機器のラベルで読めることだけ。
   */
  {
    slug: "solar-power-conditioner-switchboard",
    title: "太陽光発電のパワーコンディショナと切り替えの盤の取り付け",
    keyword: "太陽光 パワーコンディショナ 取り付け 施工事例",
    services: ["solar"],
    category: "太陽光発電",
    summary: "太陽光発電の工事の現場です。平らな屋根に並んだパネル、外壁のパワーコンディショナ、停電のときに電気の送り元を切り替える、室内の盤の写真です。",
    cover: { key: "works/solar-roof-panels", alt: "平らな屋根の上に、枠をそろえて並べた太陽光パネル" },
    area: null,
    completedAt: null,
    duration: null,
    // 銘板の「単品名称」「単品型番」「認証取得／製造業者」の字
    products: [{ maker: "ニチコン", name: "パワーコンディショナ（定格電力5.9kW）", model: "QREADY-R59-2" }],
    worry: null,
    content: [
      "平らな屋根に太陽光パネルが並ぶ住まいの、太陽光発電の工事です。パネルからの配線は、白い管に通し、屋根の上に置いた台で支えています。",
      "屋外の壁には、パワーコンディショナを取り付けました。パネルがつくった直流の電気を、家で使える交流に変える機器です。銘板には、型番 QREADY-R59-2、定格電力5.9kW、製造業者はニチコンとあります。",
      "室内の壁には、ブレーカーと、自動切替開閉器を収めた盤を取り付けました。機器のラベルには、電力会社の電気で動く「系統運転」と、停電のときの「自立運転」の、2つの表示の見分け方が書かれています。配線をつないだあと、白いふたを付けています。",
    ],
    points: [
      { title: "配線を、屋根の面から浮かせる", body: "平らな屋根は、雨のあとに水が残ることがあります。配線は管に通し、台に載せて、屋根の面から離しています。" },
      { title: "停電のときに使う機器を、先に決める", body: "停電のときに使える電気の量には、上限があります。冷蔵庫や照明など、止めたくない機器を先に決めておくと、盤の中のつなぎ方を選びやすくなります。" },
      { title: "型番の分かる銘板を、写真に残す", body: "あとで点検や交換を頼むときは、パワーコンディショナの型番が手がかりになります。銘板は、本体の横や下にあることが多い部品です。" },
    ],
    comment: null,
    beforeAfter: [],
    gallery: [
      { key: "works/solar-roof-wiring", alt: "パネルからの配線を、白い管に通し、屋根の上に置いた台で支えているところ" },
      { key: "works/solar-power-conditioner", alt: "屋外の壁に取り付けた、パワーコンディショナ。下から白い管が出ている", label: "施工後" },
      { key: "works/solar-power-conditioner-label", alt: "パワーコンディショナの銘板。型番は QREADY-R59-2、製造業者はニチコン株式会社（製造番号はぼかしている）" },
      { key: "works/solar-switchboard-wiring", alt: "室内の壁に取り付けた盤の中。ブレーカーと自動切替開閉器に、配線をつないでいる", label: "施工中" },
      { key: "works/solar-switchboard-after", alt: "白いふたを付けて仕上げた、室内の盤", label: "施工後" },
    ],
    photoNote: "お住まいの場所が分からないよう、ご近所の家と街並みは切り落としています。銘板の製造番号と二次元コードは、ぼかしています。",
    source: { type: "line", postedAt: "2026-12-25" },
  },
  {
    slug: "aircon-repair-refrigerant-pipes",
    title: "エアコンの修理で確かめる、冷媒の配管とつなぎ目",
    keyword: "エアコン 修理 冷媒配管 施工事例",
    services: ["air-conditioner"],
    category: "エアコン",
    summary: "エアコンの修理の現場で撮った写真です。凍った配管のつなぎ目、先を広げた銅の配管、外壁のカバーの中を、見るところと一緒にまとめました。",
    cover: { key: "works/aircon-repair-flare", alt: "室外機の横で、先をラッパの形に広げた2本の銅の配管", label: "施工中" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "エアコンの修理で伺った、いくつかの現場の写真です。エアコンは、室内機と室外機を2本の銅の配管でつなぎ、その中に冷媒を流して、熱を運びます。",
      "室外機のつなぎ目が白く凍っていた現場と、つなぎ目の金具に霜が付いていた現場があります。凍る原因は1つではないので、見た目だけでは決めず、点検で確かめます。",
      "配管のつなぎ目は、銅の管の先をラッパの形に広げ、ナットで締めてつなぎます。広げた面に傷やゆがみがあると、そこから冷媒が漏れるもとになるため、つなぐ前に面を見ます。",
      "外壁を通る配管は、カバーを開けて、途中のつなぎ目と断熱材まで確かめます。",
    ],
    points: [
      { title: "凍っているときは、削らずに運転を止める", body: "配管や金具に付いた氷を、工具でたたいたり削ったりすると、配管を傷めるおそれがあります。運転を止めて、点検をご依頼ください。" },
      { title: "冷媒を足すだけで終わらせない", body: "冷媒が減っているときは、配管のつなぎ目などから漏れているおそれがあります。足す前に、漏れている所が無いかを確かめます。" },
      { title: "ご連絡のときに、型番と症状を", body: "室内機の型番、いつから、どんな症状が出ているかが分かると、点検の準備がしやすくなります。" },
    ],
    comment: null,
    beforeAfter: [],
    gallery: [
      { key: "works/aircon-repair-frost", alt: "室外機の配管のつなぎ目が、白い氷のかたまりで覆われているところ" },
      { key: "works/aircon-repair-old-valve", alt: "室外機のつなぎ目の金具に、白い霜が付いているところ。まわりのねじは、さびている" },
      { key: "works/aircon-repair-hose", alt: "室外機のつなぎ目に、作業用の青いホースをつないだところ", label: "施工中" },
      { key: "works/aircon-repair-duct", alt: "外壁の配管のカバーを開けたところ。2本の銅の配管と、途中のつなぎ目が見える", label: "施工中" },
    ],
    photoNote: "いくつかの現場の写真をまとめています。1つの工事の、はじめから終わりまでの記録ではありません。",
    source: { type: "line", postedAt: "2026-12-25" },
  },
  /*
   * 2026-12-18 に依頼者（織田さん）経由で受け取った、会社の LINE アルバム「施工写真」のうち「トイレ排水弁取替」（2026-12-16）。
   * 施工地域（横浜市戸塚区）と施工時期は、会社の LINE のノートの題名から（市区まで。町名・番地は書かない）。
   * 本文は、ノートの題名と、写真から確かに読み取れることだけ。交換したあとの写真は無いので、施工後のラベルの写真は無い。
   * 写真の切り出しと使わなかった写真は scripts/prepare-images.mjs の ALBUM_2026_12_18 と docs/IMAGE_SOURCES.md。
   * 同じアルバムのエアコン・エコキュート・TES の工事は、それぞれの専門サイトの担当なので、このサイトの事例にしない。
   */
  {
    slug: "toilet-flush-valve-replacement",
    title: "トイレのタンクの排水弁の交換",
    keyword: "トイレ 排水弁 交換 施工事例",
    services: ["toilet"],
    category: "トイレ",
    summary: "トイレのタンクの中にある排水弁を交換しました。交換する前のタンクの中と、交換の作業中の写真です。",
    cover: { key: "works/toilet-flush-valve-before-tank", alt: "交換する前の、トイレのタンクの中。ふたを外して、上から見たところ", label: "施工前" },
    area: { areaSlug: "totsuka", city: "横浜市", ward: "戸塚区", label: "横浜市戸塚区" },
    completedAt: "2026年12月",
    duration: null,
    products: [],
    worry: null,
    content: [
      "トイレのタンクの中にある排水弁を交換した工事です。",
      "排水弁は、タンクの底で水の出口をふさいでいる部品です。レバーを回すと開いて便器へ水を流し、流し終わると閉じて、またタンクに水をためます。",
      "交換する前のタンクの中は、部品やタンクの内側に、黒い汚れや茶色いしみが付いていました。作業のあいだは、タンクのふたを外し、ふちに部品を置いて交換しています。",
    ],
    points: [
      {
        title: "水が流れ続けるときは、排水弁を確かめる",
        body: "レバーを回していないのに、タンクから便器へ水が流れ続けるときは、排水弁のゴムが傷んだり、すき間に汚れが挟まったりして、出口を閉じきれていないことがあります。",
      },
      {
        title: "タンクに合う部品を選ぶ",
        body: "タンクの中の部品は、トイレのメーカーや型によって、形や大きさが違います。交換するときは、タンクの型番を確かめてから、合う部品を選びます。",
      },
      {
        title: "止水栓を閉めてから作業する",
        body: "タンクの中の部品を外す前に、止水栓を閉めて水を止め、タンクの水を流して空にします。",
      },
    ],
    comment: null,
    beforeAfter: [],
    gallery: [
      { key: "works/toilet-flush-valve-before-inside", alt: "交換する前のタンクの中を、近くから見たところ。部品やタンクの内側に、黒い汚れや茶色いしみが付いている", label: "施工前" },
      { key: "works/toilet-flush-valve-before-parts", alt: "交換する前の、タンクの中の部品。透明なケースに、黒い汚れが付いている", label: "施工前" },
      { key: "works/toilet-flush-valve-work-front", alt: "交換の作業中のタンク。ふたを外し、ふちに部品を置いている", label: "施工中" },
      { key: "works/toilet-flush-valve-work-side", alt: "交換の作業中のタンクを、別の向きから見たところ", label: "施工中" },
    ],
    source: { type: "line", postedAt: "2026-12-18" },
  },
  /*
   * ここから4件は、2026-12-07 に依頼者（織田さん）経由で受け取った、会社の LINE アルバムが元
   * （「R8.11.09 HD AC取替工事」の 01〜05／「R8.10.30屋外新規水栓取付工事」／「R8.10.08ガス接続工事」／「解体工事」）。
   * 写真の切り出しと使わなかった写真は scripts/prepare-images.mjs の ALBUM_2026_12_07 と docs/IMAGE_SOURCES.md。
   * 施工時期はアルバムの名前の日付から（「解体工事」には日付が無いので null）。本文は、写真から確かに読み取れることと、銘板・リモコンの表示だけ。
   * 施工地域・建物の種類・作業の時間・人数は分からないので書かない（会社への確認は docs/TODO.md の D-7）。
   * 同じ日に受け取ったアルバムのうち、エアコン・給湯器の工事は、それぞれの専門サイトの担当なので、このサイトの事例にしない。
   */
  {
    slug: "bathroom-heater-dryer-mitsubishi",
    title: "三菱電機の浴室暖房乾燥機への交換",
    keyword: "三菱電機 浴室暖房乾燥機 交換 施工事例",
    services: ["other", "bathroom", "reform"],
    category: "浴室暖房乾燥機",
    summary: "浴室の天井に付いていた機器を外し、三菱電機の浴室暖房乾燥機に取り替えました。取り替える前とあとの天井、屋根裏の本体、壁のリモコンの写真です。",
    cover: { key: "works/bath-dryer-mitsubishi-after-unit", alt: "浴室の天井に取り付けた、新しい浴室暖房乾燥機。白い平らなパネルの端に、吹き出し口がある", label: "施工後" },
    area: null,
    completedAt: "2026年11月",
    duration: null,
    // メーカーは、壁のリモコン（工事のあとに、この機器を動かしている）の表示から。型番は読める写真が無い
    products: [{ maker: "三菱電機", name: "浴室暖房乾燥機" }],
    worry: null,
    content: [
      "浴室の天井に付いていた機器を外し、三菱電機の浴室暖房乾燥機に取り替えた工事です。取り替える前の機器は、格子の付いたパネルでした。新しい機器は、白い平らなパネルの端に、吹き出し口があります。",
      "作業のあいだは、浴室の壁と窓を透明なシートで覆い、テープで留めています。古い機器を外したあとの天井の開口からは、屋根裏の木の骨組みが見えます。",
      "新しい機器の本体は屋根裏に収まり、銀色のダクトがつながっています。壁のリモコンは三菱電機のもので、換気・暖房・乾燥と、24時間換気のボタンがあります。",
    ],
    points: [
      {
        title: "天井の開口とダクトの位置に合う機種を選ぶ",
        body: "浴室暖房乾燥機は、本体のほとんどが天井の上に隠れ、ダクトで湿気を外へ出します。いまの天井の開口の大きさと、ダクトの位置に合う機種を選ぶと、天井を大きく切り広げずに済みます。",
      },
      {
        title: "ダクトのつなぎ目をふさぐ",
        body: "屋根裏のダクトは、つなぎ目にすき間があると、浴室の湿気が屋根裏にもれてしまいます。つなぎ目には、テープを巻いてすき間をふさぎます。",
      },
      {
        title: "24時間換気の運転を確かめる",
        body: "浴室の換気扇が、家の24時間換気を受け持っていることがあります。取り替えるときは、新しい機器にも24時間換気の運転があるかを確かめます。この現場のリモコンにも、24時間換気のボタンがあります。",
      },
    ],
    comment: null,
    beforeAfter: [
      {
        title: "浴室の天井の機器",
        before: { key: "works/bath-dryer-mitsubishi-before-unit", alt: "取り替える前の、浴室の天井の機器。格子の付いたパネル", label: "施工前" },
        after: { key: "works/bath-dryer-mitsubishi-after-unit", alt: "取り替えたあとの、新しい浴室暖房乾燥機。白い平らなパネルの端に、吹き出し口がある", label: "施工後" },
      },
    ],
    gallery: [
      { key: "works/bath-dryer-mitsubishi-opening", alt: "古い機器を外したあとの、天井の開口。浴室の壁は透明なシートで覆い、緑のテープで留めている", label: "施工中" },
      { key: "works/bath-dryer-mitsubishi-attic-duct", alt: "屋根裏に収まった、新しい機器の本体。銀色のダクトがつながり、つなぎ目にテープが巻いてある", label: "施工後" },
      { key: "works/bath-dryer-mitsubishi-remote", alt: "壁に付いた、三菱電機のリモコン。換気・暖房・乾燥・24時間換気のボタンがある", label: "施工後" },
    ],
    relatedArticles: ["bathroom-heater-dryer-replacement", "housing-equipment-ten-year-check"],
    source: { type: "line", postedAt: "2026-12-07" },
  },
  {
    slug: "outdoor-standpipe-faucet",
    title: "屋外に立水栓を新しく取り付け",
    keyword: "立水栓 取り付け 施工事例",
    services: ["other", "garden"],
    category: "屋外の水栓",
    summary: "水栓の無かった外壁の足もとに、屋外の水栓（立水栓）を新しく取り付けました。取り付ける前と、取り付けたあとの写真です。",
    cover: { key: "works/outdoor-faucet-after-side", alt: "外壁の足もとに取り付けた、白い立水栓。柱の上に、銀色の蛇口が付いている", label: "施工後" },
    area: null,
    completedAt: "2026年10月",
    duration: null,
    products: [],
    worry: null,
    content: [
      "家の外壁の足もとに、屋外の水栓（立水栓）を新しく取り付けた工事です。取り付ける前は、この場所に水栓はありませんでした。",
      "立水栓は、地面から立てた柱の上に、蛇口が付いた水栓です。白い柱を外壁に沿わせて立て、柱の上に銀色の蛇口を付けています。",
    ],
    points: [
      {
        title: "水をどこから引くかを決める",
        body: "水栓の無い場所に新しく付けるときは、近くを通る給水の管から枝分かれさせて、水を引きます。どこから引くかで、管を通す長さと工事の手間が変わるので、現地で管の位置を確かめてから決めます。",
      },
      {
        title: "使う場所の近くに立てる",
        body: "庭の水やりや外の洗いものに使う水栓は、使う場所の近くにあるほど、ホースを長く引き回さずに済みます。立水栓は柱で立つので、壁から離れた場所にも付けられます。",
      },
      {
        title: "冬の冷え込みに備える",
        body: "屋外の水栓と管は、冷え込んだ朝に、中の水が凍ることがあります。日の当たりにくい場所では、管に保温材を巻くなどして備えます。",
      },
    ],
    comment: null,
    beforeAfter: [
      {
        title: "外壁の足もと",
        before: { key: "works/outdoor-faucet-before-wall", alt: "立水栓を取り付ける前の、外壁の足もと。壁に丸いふたが付いているが、水栓は無い", label: "施工前" },
        after: { key: "works/outdoor-faucet-after-front", alt: "立水栓を取り付けたあと。丸いふたの右に、白い柱と銀色の蛇口の立水栓が立っている", label: "施工後" },
      },
    ],
    gallery: [],
    relatedArticles: ["weed-control-sheet-and-gravel", "wood-deck-foundation-steps", "garden-tree-pruning-season"],
    source: { type: "line", postedAt: "2026-12-07" },
  },
  {
    slug: "builtin-stove-gas-connection",
    title: "ノーリツのビルトインコンロのガス接続",
    keyword: "ビルトインコンロ ガス接続 施工事例",
    services: ["kitchen-equipment"],
    category: "ビルトインコンロ",
    summary: "キッチンのビルトインコンロ（ノーリツ・都市ガス用）に、ガスをつなぐ工事です。コンロの下のガスの入口、キャビネットの中の接続、銘板の写真です。",
    cover: { key: "works/stove-gas-connection-kitchen", alt: "ガスをつないだ、キッチンのビルトインコンロ。3つのバーナーがあり、真ん中にグリルの扉がある", label: "施工後" },
    area: null,
    completedAt: "2026年10月",
    duration: null,
    // 銘板の写真で読める字だけ（品名コードと「都市ガス用」）。アルバムの名前は「ガス接続工事」で、取り替えだったかは確かめていない（docs/TODO.md の D-7）
    products: [{ maker: "ノーリツ", name: "ビルトインガスコンロ（都市ガス用）", model: "品名コード N3WT6RWTSKSI" }],
    worry: null,
    content: [
      "キッチンのビルトインコンロに、ガスをつないだ工事です。コンロはノーリツの都市ガス用で、3つのバーナーがあり、真ん中にグリルがあります。",
      "つなぐ場所は、コンロの下のキャビネットの中です。奥の板の穴から出ているガスの管を、金具でコンロの下のガスの入口につないでいます。作業のあいだは、キャビネットの床に養生のマットを敷いています。",
      "コンロの銘板には、品名コード「N3WT6RWTSKSI」と、「都市ガス用」の表示があります。",
    ],
    points: [
      {
        title: "ガスの種類を銘板で確かめる",
        body: "ビルトインコンロは、都市ガス用とLPガス用で別の製品です。合わないものは使えないため、家のガスの種類と、コンロの銘板の表示が合っているかを確かめます。この現場のコンロは、都市ガス用です。",
      },
      {
        title: "つないだあとに、もれと点火を確かめる",
        body: "ガスの管をつないだあとは、つなぎ目からガスがもれていないかを確かめ、バーナーとグリルに火がつくかを確かめます。",
      },
      {
        title: "キャビネットの中を傷めない",
        body: "コンロの下のキャビネットは、ふだん鍋や調理器具をしまう場所です。作業のあいだは床にマットを敷いて、傷や汚れが付かないようにします。",
      },
    ],
    comment: null,
    beforeAfter: [],
    gallery: [
      { key: "works/stove-gas-connection-inlet", alt: "コンロの下にある、ガスの入口。ねじの付いた接続口で、まだ管をつないでいない", label: "接続前" },
      { key: "works/stove-gas-connection-cabinet", alt: "キャビネットの中。奥の板の穴から出たガスの管を、コンロのガスの入口につないだところ。床には養生のマットを敷いている", label: "接続後" },
      { key: "works/stove-gas-connection-pipe", alt: "ガスの管と、コンロのガスの入口をつないだ部分を、近くから見たところ", label: "接続後" },
      { key: "works/stove-gas-connection-nameplate", alt: "コンロの銘板。品名コード N3WT6RWTSKSI、都市ガス用、株式会社 ノーリツの表示がある（製造番号と QR コードは、ぼかしている）", label: "銘板" },
    ],
    relatedArticles: ["gas-stove-safety-sensor-check", "builtin-stove-width-60-or-75", "stove-and-range-hood-together"],
    source: { type: "line", postedAt: "2026-12-07" },
  },
  {
    slug: "reform-interior-demolition",
    title: "リフォームに伴う内装の解体 ── 床と天井を外した室内",
    keyword: "内装解体 施工事例",
    services: ["demolition", "reform"],
    category: "解体",
    summary: "リフォームに伴って、室内の内装を解体した現場です。床の仕上げ材と天井の板を外し、水まわりの設備を取り外したあとの写真です。",
    cover: { key: "works/interior-demolition-overview", alt: "内装を解体したあとの室内。天井の板が外れて上のコンクリートが見え、床は仕上げ材を外した灰色の下地になっている", label: "解体後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "リフォームに伴って、室内の内装を解体した現場です。床の仕上げ材を外し、水まわりの設備を取り外しています。広い部屋では天井の板も外し、上のコンクリートが見えるところまで解体しています。",
      "水まわりでは、設備を外したあとの床から、管が立ち上がっています。2本の細い管の先には緑のふたが付き、手前の排水の管の口は、緑の袋で覆っています。",
      "天井の中には、電線がまとめて通っています。電線には、テープの目印が付いています。",
      "当社が行う解体は、リフォームに伴うものだけです。建て替えや更地にするための、建物全体の解体のみのご依頼は承っていません。",
    ],
    points: [
      {
        title: "壊すのは内装まで",
        body: "リフォームの解体では、床・壁・天井の仕上げと下地、設備を外します。建物を支える柱や梁、コンクリートの床や壁は残します。",
      },
      {
        title: "管の口をふさいでおく",
        body: "設備を外したあとの給水・排水の管は、口をふさいでおきます。解体のごみやほこりが管に入ると、詰まりや水もれのもとになるためです。",
      },
      {
        title: "電線を見分けられるようにする",
        body: "天井や壁の中の電線は、あとでつなぎ直す線と、使わなくなる線を見分けられるようにしておきます。",
      },
    ],
    comment: null,
    beforeAfter: [],
    gallery: [
      { key: "works/interior-demolition-water-area", alt: "水まわりの設備を外したあとの床。床から立ち上がった管の先に、緑のふたと袋が付いている", label: "解体後" },
      { key: "works/interior-demolition-room-floor", alt: "床の仕上げ材を外した部屋。灰色の下地に、仕上げ材を外した跡が残っている", label: "解体後" },
      { key: "works/interior-demolition-hallway", alt: "廊下から見た奥の部屋。床の仕上げ材と天井の照明を外し、入口のまわりは下地の木が見えている", label: "解体後" },
      { key: "works/interior-demolition-ceiling-wiring", alt: "天井の板を外したところ。天井の中を通る電線の束に、テープの目印が付いている", label: "解体後" },
    ],
    photoNote: "写真は、場所が特定されないよう、窓の外が見える部分をぼかしています。",
    relatedArticles: ["reform-demolition-how-far", "reform-asbestos-pre-survey", "reform-priority-order"],
    source: { type: "line", postedAt: "2026-12-07" },
  },
  /*
   * ここから8件は、会社から LINE で受け取ったアルバム「工事写真」（2026-10-20）が元。題名は代表の説明の言葉
   * （ユニットバスリフォーム／畳→琉球畳へ／煙突付きの給湯器交換／ガスエアコンからの取り替え／特殊な形のエアコンからの取り替え／
   * 洗面所作成／マンションベランダ高圧洗浄／屋根裏配線通し工事）。本文は、その説明と写真から読み取れることだけ。
   * 同じ日に受け取った事例は、この並びで一覧に出る。
   */
  {
    slug: "tatami-ryukyu-replacement",
    title: "縁のある畳から、琉球畳への張り替え",
    keyword: "琉球畳 張り替え 施工事例",
    services: ["tatami", "reform"],
    category: "畳",
    summary: "和室の縁のある畳を、縁の無い正方形の琉球畳に替えました。張り替える前と、張り替えたあとの写真です。",
    cover: { key: "works/tatami-ryukyu-after", alt: "琉球畳に張り替えた和室。縁の無い正方形の畳が、市松模様に並んでいる", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "和室の畳を、琉球畳に替えました。張り替える前は、黒い縁の付いた長方形の畳で、表面のあちこちが、すり切れて白っぽくなっていました。",
      "張り替えたあとは、縁の無い正方形の畳が、市松模様に並んでいます。",
    ],
    points: [
      {
        title: "縁の無い畳で、和室をすっきりと",
        body: "琉球畳は、縁の無い正方形（半畳）の畳です。縁の線が無くなるので、和室がすっきりした印象になります。",
      },
      {
        title: "部屋の寸法に合わせて作る",
        body: "畳は、部屋の寸法に合わせて1枚ずつ作ります。琉球畳は半畳の大きさなので、同じ広さの部屋でも、縁のある畳の倍の枚数になります。",
      },
    ],
    comment: null,
    beforeAfter: [
      {
        title: "和室の床",
        before: { key: "works/tatami-before", alt: "張り替える前の、黒い縁の付いた畳。表面がすり切れて白っぽくなっている", label: "施工前" },
        after: { key: "works/tatami-ryukyu-after", alt: "張り替えたあとの、縁の無い琉球畳", label: "施工後" },
      },
    ],
    gallery: [],
    source: { type: "line", postedAt: "2026-10-20" },
  },
  {
    slug: "washroom-creation",
    title: "洗面所をつくる工事 ── 木のカウンターと角形の洗面ボウル",
    keyword: "洗面所 新設 施工事例",
    services: ["reform", "washroom"],
    category: "洗面所",
    summary: "洗面所を新しくつくりました。木のカウンターに角形の洗面ボウルを載せた洗面台で、壁には鏡の付いた収納と照明があります。",
    cover: { key: "works/washroom-done", alt: "完成した洗面所。木のカウンターに白い角形の洗面ボウルが載り、壁に鏡の付いた収納と照明がある", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "洗面所を新しくつくる工事です。完成した洗面所には、木のカウンターに載せた白い角形の洗面ボウル、鏡の扉が付いた収納、壁の照明があります。",
      "洗面台は、カウンターの下を空けた形です。水とお湯の管と排水の管が、床からまっすぐ立ち上がっています。",
    ],
    points: [
      {
        title: "床から立ち上げる配管",
        body: "カウンターの下を空けた洗面台は、配管が見えます。床から管をまっすぐ立ち上げ、位置をそろえておくと、見た目が整い、床の掃除もしやすくなります。",
      },
      {
        title: "カウンターと収納は、壁の下地に固定する",
        body: "洗面ボウルを載せるカウンターや、壁に掛ける収納は、重さを支えられるよう、壁の中の下地に固定します。",
      },
    ],
    comment: null,
    beforeAfter: [],
    gallery: [{ key: "works/washroom-sink-plumbing", alt: "洗面ボウルの下。床から立ち上がる水とお湯の管と、排水の管", label: "施工後" }],
    source: { type: "line", postedAt: "2026-10-20" },
  },
  {
    slug: "aircon-ceiling-unit-replacement",
    title: "特殊な形のエアコンからの取り替え ── 天井に付いた室内機を、壁掛けに",
    keyword: "天井 エアコン 壁掛け 取り替え 施工事例",
    services: ["air-conditioner"],
    category: "エアコン",
    summary: "天井に付いていた、横に長い室内機のエアコンを、壁掛けのエアコンに取り替えました。",
    cover: { key: "works/aircon-ceiling-after", alt: "取り替えたあとの、壁掛けのエアコンの室内機", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "取り替える前のエアコンは、室内機が天井に付いている、一般的な壁掛けのエアコンとは形の違う機種でした。",
      "新しいエアコンは壁掛けの機種にし、配管は壁に沿わせて通しています。",
    ],
    points: [
      {
        title: "取り付ける位置を決め直す",
        body: "形の違うエアコンに替えるときは、室内機を付ける位置と、配管の穴や通り道が変わることがあります。壁の強さと配管の経路を確かめてから、取り付ける位置を決めます。",
      },
    ],
    comment: null,
    beforeAfter: [
      {
        title: "室内機",
        before: { key: "works/aircon-ceiling-before", alt: "取り替える前の、天井に付いた横に長い室内機", label: "施工前" },
        after: { key: "works/aircon-ceiling-after", alt: "取り替えたあとの、壁掛けの室内機", label: "施工後" },
      },
    ],
    gallery: [],
    source: { type: "line", postedAt: "2026-10-20" },
  },
  {
    slug: "gas-aircon-replacement",
    title: "ガスエアコンからの取り替え",
    keyword: "ガスエアコン 取り替え 施工事例",
    services: ["air-conditioner"],
    category: "エアコン",
    summary: "ガスを使って動くエアコン（ガスエアコン）を、新しいエアコンに取り替えました。取り替える前と、取り替えたあとの室外機の写真です。",
    cover: { key: "works/gas-aircon-after-outdoor", alt: "取り替えたあとの、新しいエアコンの室外機。配管は化粧カバーに収めて、外壁に沿わせている", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "ガスエアコンを、新しいエアコンに取り替えた工事です。取り替える前の室外機には、ガスの配管がつながっていました。",
      "新しいエアコンの室外機は、建物の外の地面に近い位置に置き、配管は化粧カバーに収めて、外壁に沿わせています。",
    ],
    points: [
      {
        title: "電源を確かめる",
        body: "ガスエアコンから取り替えるときは、新しいエアコンに合う専用のコンセントがあるか、電圧が合うかを、取り付けの前に確かめます。",
      },
      {
        title: "配管を化粧カバーに収める",
        body: "室外機から室内機までの配管をカバーに収めると、日差しと雨が配管に直接当たらなくなり、外から見たときの線もそろいます。",
      },
    ],
    comment: null,
    beforeAfter: [
      {
        title: "室外機",
        before: { key: "works/gas-aircon-before-outdoor", alt: "取り替える前の、ガスエアコンの室外機。横にガスの配管がつながっている", label: "施工前" },
        after: { key: "works/gas-aircon-after-outdoor", alt: "取り替えたあとの、新しいエアコンの室外機と配管のカバー", label: "施工後" },
      },
    ],
    gallery: [{ key: "works/gas-aircon-gas-cock", alt: "取り替える前の室外機につながっていた、ガスの配管のガス栓", label: "施工前" }],
    source: { type: "line", postedAt: "2026-10-20" },
  },
  {
    slug: "unit-bath-reform",
    title: "ユニットバスリフォーム ── 壁と天井を外し、新しい浴槽を据えるまで",
    keyword: "ユニットバス リフォーム 施工事例",
    services: ["reform", "bathroom"],
    category: "浴室",
    summary: "浴室を新しいユニットバスに入れ替える工事の、途中の写真です。もとの浴室の壁と天井を外し、新しいユニットバスの床と浴槽を据えたところです。",
    cover: { key: "works/unit-bath-tub-set", alt: "新しいユニットバスの床と浴槽を据えたところ。床は保護のシートで覆われ、壁はまだ下地の板が見えている", label: "施工中" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "浴室を、新しいユニットバスに入れ替える工事です。写真は工事の途中で、もとの浴室の壁と天井を外し、新しいユニットバスの床と浴槽を据えたところです。",
      "壁と天井を外すと、柱や下地の板、換気扇のダクト、配管と配線が見えるようになります。このあと、壁と天井のパネルを組み立てていきます。",
    ],
    points: [
      {
        title: "壁の中を確かめられる機会",
        body: "壁と天井を外したときは、ふだん見えない柱や下地、配管の状態を確かめられる機会です。傷みが見つかったときは、ユニットバスを組む前に直しておくのが基本です。",
      },
      {
        title: "配管と換気の位置を合わせる",
        body: "新しいユニットバスの水栓や排水口、換気扇の位置に合わせて、配管とダクトをつなぎ直します。",
      },
    ],
    comment: null,
    beforeAfter: [],
    gallery: [{ key: "works/unit-bath-walls-open", alt: "壁と天井を外した浴室。下地の板と、換気扇のダクト、窓が見える", label: "施工中" }],
    source: { type: "line", postedAt: "2026-10-20" },
  },
  {
    slug: "balcony-high-pressure-washing",
    title: "マンションのベランダの高圧洗浄",
    keyword: "マンション ベランダ 高圧洗浄 施工事例",
    services: ["exterior-painting"],
    category: "高圧洗浄",
    summary: "マンションのベランダの床と壁の汚れを、高圧洗浄で落としました。洗浄の前と、洗浄したあとの写真です。",
    cover: { key: "works/balcony-wash-after", alt: "高圧洗浄のあとのベランダ。床の黒ずみと、壁のコケが落ちている", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "マンションのベランダを、高圧洗浄で掃除しました。洗浄の前は、床一面に黒ずみが広がり、壁の下のほうにはコケが付いていました。",
      "洗浄したあとは、床の黒ずみと壁のコケが落ち、床のもとの色が見えるようになりました。",
    ],
    points: [
      {
        title: "水の流れる先を確かめる",
        body: "マンションのベランダは、排水の溝や排水口で、となりの住戸とつながっていることがあります。洗浄の前に、水の流れる先を確かめておきます。",
      },
      {
        title: "排水口に汚れを残さない",
        body: "洗い流した汚れは、排水口に集まります。最後に排水口のまわりまで洗い、詰まりの原因を残さないことが大切です。",
      },
    ],
    comment: null,
    beforeAfter: [
      {
        title: "ベランダの床",
        before: { key: "works/balcony-wash-before", alt: "洗浄の前のベランダ。床に黒ずみが広がり、壁の下にコケが付いている", label: "施工前" },
        after: { key: "works/balcony-wash-after", alt: "高圧洗浄のあとの、ベランダの床と壁", label: "施工後" },
      },
    ],
    gallery: [],
    source: { type: "line", postedAt: "2026-10-20" },
  },
  {
    slug: "water-heater-flue-replacement",
    title: "煙突（排気筒）付きの給湯器の交換",
    keyword: "給湯器 煙突 交換 施工事例",
    services: ["water-heater"],
    category: "給湯器",
    summary: "屋内に設置された、煙突（排気筒）付きのガス給湯器の交換です。屋内に置く給湯器は、燃やしたあとの空気を、上につながる排気筒から外へ出します。",
    cover: { key: "works/water-heater-flue", alt: "上に煙突（排気筒）がつながる、屋内に設置されたガス給湯器" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "屋内に設置された、ガス給湯器の交換工事です。写真の給湯器は、壁に囲まれた屋内の場所に設置され、本体の上から煙突（排気筒）が伸びています。",
    ],
    points: [
      {
        title: "排気筒のつなぎ目と経路を確かめる",
        body: "屋内の給湯器の交換では、本体だけでなく、排気筒のつなぎ目と、外までの経路も確かめます。排気が漏れると、一酸化炭素中毒の危険があるためです。",
      },
    ],
    comment: null,
    beforeAfter: [],
    gallery: [],
    source: { type: "line", postedAt: "2026-10-20" },
  },
  {
    slug: "attic-wiring",
    title: "屋根裏に配線を通す工事",
    keyword: "屋根裏 配線 施工事例",
    services: ["other"],
    category: "配線工事",
    summary: "屋根裏（天井の上）を通して、配線を通す工事です。屋根裏を通すと、部屋の壁や天井を大きくはがさずに、離れた場所まで配線できる場合があります。",
    cover: { key: "works/attic-wiring", alt: "屋根裏の様子。屋根を支える骨組みの下に、断熱材が敷かれている" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "屋根裏を通して、配線を必要な場所まで引く工事です。写真は、配線を通す屋根裏の様子で、屋根を支える骨組みの下に、断熱材が敷かれています。",
    ],
    points: [
      {
        title: "天井を踏み抜かない",
        body: "屋根裏の床は、下の部屋の天井の板です。梁の上を伝って動き、天井の板を踏み抜かないようにすることが欠かせません。",
      },
      {
        title: "断熱材を元に戻す",
        body: "屋根裏には、断熱材が敷かれています。配線のために動かした断熱材は、すき間ができないよう元に戻すことが大切です。",
      },
    ],
    comment: null,
    beforeAfter: [],
    gallery: [],
    source: { type: "line", postedAt: "2026-10-20" },
  },
  {
    slug: "aircon-replace-decorative-cover",
    title: "エアコン取替工事 ── 配管を化粧テープ仕上げから化粧カバー仕上げへ",
    keyword: "エアコン 取替 化粧カバー 施工事例",
    services: ["air-conditioner"],
    category: "エアコン",
    summary: "古いエアコンを新しい機種に取り替え、屋外の配管をテープ巻きから化粧カバーの仕上げに変更しました。",
    cover: { key: "works/aircon-cover-after-outdoor", alt: "配管を白い化粧カバーで仕上げた、取替後のエアコン室外機", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [{ maker: "東芝（TOSHIBA）", name: "ルームエアコン" }],
    worry: null,
    content: [
      "既存のエアコンを取り外し、室内機・室外機とも新しい機種に取り替えました。",
      "屋外の配管は、取替前はテープを巻いた仕上げでした。取替に合わせて配管を新しくし、樹脂製の化粧カバーに収めています。",
    ],
    points: [
      {
        title: "配管をカバーに収める",
        body: "テープ巻きの配管は、年数がたつとテープが傷み、中の断熱材が見えてきます。カバーに収めることで、日差しと雨が配管に直接当たらなくなります。",
      },
      {
        title: "外壁に沿ってまっすぐ通す",
        body: "室内機の穴から室外機まで、カバーを外壁に沿って垂直に通しました。配管の曲がりも部材で整え、外から見たときの線をそろえています。",
      },
    ],
    comment: "エアコン取替工事。化粧テープ仕上げから、化粧カバー仕上げへ。エアコン取替は横浜総合住設へご連絡下さい。",
    beforeAfter: [
      {
        title: "室内機",
        before: { key: "works/aircon-cover-before-indoor", alt: "取替前の、年数のたったエアコンの室内機", label: "施工前" },
        after: { key: "works/aircon-cover-after-indoor", alt: "取替後の、新しいエアコンの室内機", label: "施工後" },
      },
      {
        title: "室外機と配管",
        before: { key: "works/aircon-cover-before-outdoor", alt: "取替前の室外機と、テープを巻いた配管", label: "施工前" },
        after: { key: "works/aircon-cover-after-outdoor", alt: "取替後の室外機と、化粧カバーに収めた配管", label: "施工後" },
      },
    ],
    gallery: [],
    source: { type: "instagram", url: "https://www.instagram.com/p/Ddi5h4wE-Zo/", postedAt: "2026-09-21" },
  },
  {
    slug: "aircon-high-place-replacement",
    title: "他社で断られた、高所でのエアコン取替",
    keyword: "エアコン 高所 取替 施工事例",
    services: ["air-conditioner"],
    category: "エアコン",
    summary: "別の業者に断られたエアコンの取替を、ご相談を受けて施工しました。長いはしごを使った高所での作業です。",
    cover: { key: "works/aircon-high-place", alt: "住宅の外壁に長いはしごを掛け、高い位置で作業するスタッフ", label: "施工中" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: "別の業者にエアコンの取替を依頼したところ、断られてしまった。",
    content: [
      "エアコンの取替では、室外機や配管が高い位置にあり、高所での作業になることがよくあります。この現場も、道路より高い位置に建つ住宅で、長いはしごを掛けての作業になりました。",
      "他の業者で断られたとのことでご連絡をいただき、現地を確認したうえで取替を行いました。",
    ],
    points: [
      {
        title: "まず現地を見る",
        body: "「高所なのでできない」と言われた工事でも、足場になる場所と作業の手順を現地で確かめると、できる方法が見つかることがあります。",
      },
      {
        title: "安全に作業できる方法を選ぶ",
        body: "はしごを立てる位置、固定の方法、作業する人数。高所の作業は、段取りを決めてから始めます。",
      },
    ],
    comment: "他の業者様で断られてしまった内容でも、横浜総合住設へ、1度ご相談下さい。最大限を尽くします。",
    beforeAfter: [],
    gallery: [],
    photoNote: "写真は、建物が特定されないよう一部を加工しています。",
    source: { type: "instagram", url: "https://www.instagram.com/p/Dd1IwHKTYlD/", postedAt: "2026-09-28" },
  },
  {
    slug: "aircon-replace-two-units",
    title: "エアコン取替工事（2台）── 室内機・室外機の入れ替え",
    keyword: "エアコン 2台 取替 施工事例",
    services: ["air-conditioner"],
    category: "エアコン",
    summary: "2台のエアコンを、室内機・室外機とも新しい機種に取り替えました。取替前と取替後の写真を並べてご紹介します。",
    cover: { key: "works/aircon-b-after-outdoor", alt: "取替後のエアコン室外機と、外壁に沿って立ち上げた配管カバー", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "2台のエアコンの取替工事の記録です。どちらも既存の機種を取り外し、室内機・室外機を新しい機種に入れ替えました。",
      "1台目はベランダに室外機を置く設置、2台目は建物の外の地面に近い位置に室外機を置く設置です。屋外の配管まわりも、取替に合わせて整えています。",
    ],
    points: [
      {
        title: "既存の穴と経路を活かす",
        body: "取替では、いま使っている配管用の穴と室外機の置き場所をそのまま使えるかが要点です。使える場合は、壁に新しい穴を開けずに済みます。",
      },
      {
        title: "室外機の据え付け",
        body: "室外機は水平に置き、運転中の振動で動かないよう据え付けます。配管は無理な曲げが無いよう、長さと向きを合わせます。",
      },
    ],
    comment: "エアコン取替工事。エアコン取替は横浜総合住設へご連絡下さい。お見積り無料で、現場調査に伺わせていただきます。",
    beforeAfter: [
      {
        title: "1台目：室内機",
        before: { key: "works/aircon-a-before-indoor", alt: "1台目の取替前の室内機", label: "施工前" },
        after: { key: "works/aircon-a-after-indoor", alt: "1台目の取替後の室内機", label: "施工後" },
      },
      {
        title: "1台目：室外機",
        before: { key: "works/aircon-a-before-outdoor", alt: "1台目の取替前の、ベランダに置かれた室外機と配管", label: "施工前" },
        after: { key: "works/aircon-a-after-outdoor", alt: "1台目の取替後の、ベランダに置いた室外機と配管", label: "施工後" },
      },
      {
        title: "2台目：室内機",
        before: { key: "works/aircon-b-before-indoor", alt: "2台目の取替前の室内機", label: "施工前" },
        after: { key: "works/aircon-b-after-indoor", alt: "2台目の取替後の室内機", label: "施工後" },
      },
      {
        title: "2台目：室外機",
        before: { key: "works/aircon-b-before-outdoor", alt: "2台目の取替前の、建物の外に置かれた室外機", label: "施工前" },
        after: { key: "works/aircon-b-after-outdoor", alt: "2台目の取替後の室外機と配管カバー", label: "施工後" },
      },
    ],
    gallery: [],
    source: { type: "instagram", url: "https://www.instagram.com/p/Ddi6XETk-D9/", postedAt: "2026-09-21" },
  },
  {
    slug: "air-conditioning-pipe-lagging",
    title: "空調配管のラッキングカバー施工",
    keyword: "空調配管 ラッキングカバー 施工事例",
    services: ["air-conditioner"],
    category: "業務用空調",
    summary: "屋外に並ぶ室外機につながる空調配管に、金属製のラッキングカバーを施工しました。曲がりの部分まで形を合わせて仕上げています。",
    cover: { key: "works/lagging-2", alt: "屋外の室外機につながる空調配管に、銀色のラッキングカバーを施工した様子", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "複数の室外機が並ぶ屋外の機械置き場で、空調配管にラッキングカバーを施工しました。",
      "ラッキングは、配管に巻いた保温材を金属の板で覆う仕上げです。雨と紫外線から保温材を守り、屋外の配管を長持ちさせます。",
    ],
    points: [
      {
        title: "曲がりの納まり",
        body: "配管が直角に曲がる部分は、板を細かく分けて扇のようにつなぎ、曲がりに沿わせます。継ぎ目のそろい方に、仕上げの丁寧さが出ます。",
      },
      {
        title: "壁との取り合い",
        body: "配管が壁や機器に入る部分は、すき間から水が入らないよう端部を処理します。",
      },
    ],
    comment: "空調配管のラッキングカバー施工です。キレイに仕上がっております。",
    beforeAfter: [
      {
        title: "機械置き場の配管",
        before: { key: "works/lagging-1", alt: "ラッキングカバーを施工する前の空調配管。保温材を巻いた状態", label: "施工前" },
        after: { key: "works/lagging-2", alt: "ラッキングカバーを施工したあとの空調配管", label: "施工後" },
      },
    ],
    gallery: [
      { key: "works/lagging-3", alt: "室外機の間を通る、ラッキングカバーを施工した配管" },
      { key: "works/lagging-4", alt: "配管の曲がりの部分。板を分けて曲がりに沿わせたラッキングカバー" },
      { key: "works/lagging-5", alt: "配管が機器に入る部分の、ラッキングカバーの端部" },
    ],
    source: { type: "instagram", url: "https://www.instagram.com/p/DdnqvlSEz4N/", postedAt: "2026-09-23" },
  },
  {
    slug: "bathroom-heater-dryer-rinnai",
    title: "リンナイの浴室暖房乾燥機の施工",
    keyword: "リンナイ 浴室暖房乾燥機 交換 施工事例",
    services: ["other", "bathroom", "reform"],
    category: "浴室暖房乾燥機",
    summary: "浴室の天井の暖房乾燥機を、リンナイの浴室暖房乾燥機に取り替えました。壁のリモコンも新しくしています。",
    cover: { key: "works/bath-dryer-after-unit", alt: "浴室の天井に取り付けた、新しい浴室暖房乾燥機", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [{ maker: "リンナイ", name: "浴室暖房乾燥機" }],
    worry: null,
    content: [
      "浴室の天井に付いていた暖房乾燥機を取り外し、リンナイの浴室暖房乾燥機を取り付けました。壁のリモコンも、新しい機種に合わせて交換しています。",
      "作業の前に、浴槽と壁を養生シートで覆い、天井の点検口から天井裏の配線とダクトを確認しながら進めました。",
    ],
    points: [
      {
        title: "天井裏の確認",
        body: "浴室暖房乾燥機は、本体のほとんどが天井裏に隠れています。点検口を開け、ダクトの位置と電源、配管を確かめてから機種を決めます。",
      },
      {
        title: "浴室の養生",
        body: "天井の作業では、ほこりや部材が浴槽や床に落ちます。浴槽と壁を養生してから作業することで、設備を傷つけずに済みます。",
      },
    ],
    comment: "リンナイの浴室暖房乾燥機の施工です。これからの寒い季節はヒートショックが心配です。冬がやってくる前に備えましょう。",
    beforeAfter: [
      {
        title: "天井の本体",
        before: { key: "works/bath-dryer-before-unit", alt: "取替前の、浴室の天井の暖房乾燥機", label: "施工前" },
        after: { key: "works/bath-dryer-after-room", alt: "取替後の浴室。天井に新しい浴室暖房乾燥機が付いている", label: "施工後" },
      },
      {
        title: "壁のリモコン",
        before: { key: "works/bath-dryer-before-remote", alt: "取替前の浴室暖房乾燥機のリモコン", label: "施工前" },
        after: { key: "works/bath-dryer-after-remote", alt: "取替後の、新しい浴室暖房乾燥機のリモコン", label: "施工後" },
      },
    ],
    gallery: [
      { key: "works/bath-dryer-working", alt: "養生した浴室で、天井の点検口から作業するスタッフ", label: "施工中" },
      { key: "works/bath-dryer-after-unit", alt: "天井に取り付けた浴室暖房乾燥機の吹き出し口", label: "施工後" },
    ],
    source: { type: "instagram", url: "https://www.instagram.com/p/Dd3kKouE_63/", postedAt: "2026-09-29" },
  },
  {
    slug: "wood-deck-installation",
    title: "ウッドデッキの設置 ── 整地から完成まで",
    keyword: "ウッドデッキ 設置 施工事例",
    services: ["garden"],
    category: "外構・ウッドデッキ",
    summary: "土のままだった建物の横のスペースに、ステップつきのウッドデッキを設置しました。整地から完成までの写真です。",
    cover: { key: "works/wood-deck-3-done", alt: "建物の横に完成した、ステップつきのウッドデッキ", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "フェンスに囲まれた、土のままのスペースにウッドデッキを設置しました。",
      "まず地面をならし、全面に防草シートを敷きます。その上に束石を並べて高さをそろえ、床板を張って仕上げました。庭へ下りる側にはステップを設けています。",
    ],
    points: [
      {
        title: "デッキの下の雑草対策",
        body: "デッキの下は、完成すると手が入りません。先に防草シートを全面に敷いておくことで、後から草が伸びてくるのを防ぎます。",
      },
      {
        title: "束石で水平を出す",
        body: "床を支える足元の束石を、等しい間隔で並べて高さをそろえます。ここがそろっていないと、床が波打ったり、きしんだりします。",
      },
      {
        title: "排水ますの位置を確かめる",
        body: "デッキを置く場所に排水ますがある場合は、後から点検できるよう、位置を確かめてから計画します。",
      },
    ],
    comment: "ウッドデッキの設置までの様子になります。お客様のご希望を叶えるべく横浜総合住設は動きます。",
    beforeAfter: [
      {
        title: "施工前と完成後",
        before: { key: "works/wood-deck-1-ground", alt: "施工前の、土のままのスペース", label: "施工前" },
        after: { key: "works/wood-deck-3-done", alt: "完成したウッドデッキ", label: "施工後" },
      },
    ],
    gallery: [
      { key: "works/wood-deck-2-sheet", alt: "防草シートを敷き、束石を並べたところ", label: "施工中" },
      { key: "works/wood-deck-4-top", alt: "上から見た、完成後のウッドデッキの床板", label: "施工後" },
    ],
    source: { type: "instagram", url: "https://www.instagram.com/p/DdvwRtrk-4n/", postedAt: "2026-09-26" },
  },
  {
    slug: "cupboard-installation",
    title: "キッチンのカップボード設置 ── 施工前から完成まで",
    keyword: "カップボード 設置 施工事例",
    services: ["reform", "kitchen", "kitchen-equipment"],
    category: "キッチン",
    summary: "キッチンの背面に、吊り戸棚とカウンターが一体になったカップボード（食器棚）を設置しました。施工前から完成までの写真です。",
    cover: { key: "works/cupboard", alt: "キッチンの背面に設置した、青い扉のカップボード", label: "施工後" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "キッチンの背面の壁に、カップボードを設置しました。上に吊り戸棚、下に引き出しの収納、その間が家電を置けるカウンターになっています。",
      "床に養生のマットを敷き、まず端の背の高い収納を据えました。壁に取り付け位置の印を付けてから、吊り戸棚、下の引き出し収納、カウンターの天板の順に取り付けています。",
    ],
    points: [
      {
        title: "壁の下地に固定する",
        body: "吊り戸棚は、食器を入れると重くなります。壁の中の下地の位置を確かめ、しっかり固定することが欠かせません。",
      },
      {
        title: "コンセントと家電の位置",
        body: "カウンターに置く電子レンジや炊飯器のために、コンセントの位置と数を先に決めておきます。",
      },
    ],
    comment: "カップボード設置。大掃除のシーズンが近づくと、ガスコンロ、レンジフードの取替が増えてくるはず。",
    // 施工前と工程の写真は、会社から受け取ったもの（2026-10-09。LINE のアルバム「カップボード完成まで」）。冒頭の写真は Instagram の投稿
    beforeAfter: [
      {
        title: "施工前と設置後",
        before: { key: "works/cupboard-before-wall", alt: "カップボードを設置する前の、何も置かれていないキッチン背面の壁", label: "施工前" },
        after: { key: "works/cupboard-counter-fitted", alt: "カウンターの天板まで取り付けた、設置後のカップボード", label: "施工後" },
      },
    ],
    gallery: [
      { key: "works/cupboard-step-tall-unit", alt: "端に背の高い収納を据え、壁に取り付け位置の印を付けたところ", label: "施工中" },
      { key: "works/cupboard-step-wall-cabinets", alt: "壁に吊り戸棚を取り付けたところ。下の収納は、これから据える", label: "施工中" },
      { key: "works/cupboard-step-base-cabinets", alt: "下の引き出し収納を据えたところ。カウンターの天板を載せる前", label: "施工中" },
    ],
    source: { type: "instagram", url: "https://www.instagram.com/p/DdtS3dmTOlS/", postedAt: "2026-09-25" },
    updatedAt: "2026-10-09",
  },
  {
    slug: "exterior-roof-painting-process",
    title: "外壁塗装・屋根塗装 ── 施工の工程をご紹介",
    keyword: "外壁塗装 屋根塗装 施工事例",
    services: ["exterior-painting", "roof-painting"],
    category: "外壁・屋根塗装",
    summary: "当社で外壁と屋根を塗装した現場の記録です。施工前の屋根の状態から、塗装後の仕上がり、破風の様子、塗り重ねによる違いまで。",
    cover: { key: "works/painting-process-card", alt: "外壁塗装・屋根塗装の施工工程をまとめた画像。施工前の屋根と、塗装が完了した屋根", label: "工程の紹介" },
    area: null,
    completedAt: null,
    duration: null,
    products: [],
    worry: null,
    content: [
      "当社で外壁・屋根の塗装をした現場の写真を、工程ごとにまとめました。",
      "施工前の屋根は、長年の風雨で色あせや汚れが目立っていました。塗装後は美しく、耐久性もアップしました。破風などの細部まで丁寧に仕上げています。",
    ],
    points: [
      {
        title: "1. 施工前（屋根の状態）",
        body: "長年の風雨で、色あせや汚れが目立っていました。",
      },
      {
        title: "2. 屋根塗装 完了",
        body: "塗装後は美しく、耐久性もアップしました。",
      },
      {
        title: "3. 外観・破風の様子",
        body: "塗装前は塗膜のはがれが見られた破風も、細部まで丁寧に仕上げ、美しい外観になりました。",
      },
      {
        title: "4. 塗装の仕上がり比較",
        body: "1回塗りと2回塗りでは、色の乗りと艶が違います。下塗り・中塗り・上塗りで、しっかりとした仕上がりにしています。",
      },
    ],
    comment: "弊社にて外壁・屋根の塗装をさせていただいた現場になります。キレイに仕上がっております。",
    beforeAfter: [],
    gallery: [{ key: "works/painting-process", alt: "外壁塗装・屋根塗装の施工工程。施工前の屋根、屋根塗装の完了、破風の塗装前と塗装後、1回塗りと2回塗りの仕上がり比較" }],
    source: { type: "instagram", url: "https://www.instagram.com/p/DeEXKZwzic1/", postedAt: "2026-10-04" },
  },
];

/** 新しい順（Instagram の投稿日・写真を受け取った日。同じ日の事例は、配列の順） */
export const worksSorted: Work[] = [...works].sort((a, b) => b.source.postedAt.localeCompare(a.source.postedAt));

export function getWork(slug: string): Work | undefined {
  return works.find((w) => w.slug === slug);
}

/** そのサービスに関係する事例（代表サービスが一致するものを先に） */
export function worksByService(serviceSlug: string): Work[] {
  const primary = worksSorted.filter((w) => w.services[0] === serviceSlug);
  const secondary = worksSorted.filter((w) => w.services[0] !== serviceSlug && w.services.includes(serviceSlug));
  return [...primary, ...secondary];
}

/** その地域の事例（area.areaSlug が一致するもの） */
export function worksByArea(areaSlug: string): Work[] {
  return worksSorted.filter((w) => w.area?.areaSlug === areaSlug);
}

/** 代表サービスがそのサービスの事例（サービス別の事例一覧のページに出すもの） */
export function worksOfMainService(serviceSlug: string): Work[] {
  return worksSorted.filter((w) => w.services[0] === serviceSlug);
}

/** サービス別の事例一覧のページを持つサービスのスラッグ（事例が MIN_WORKS_FOR_LIST 件以上あるもの） */
export function serviceSlugsWithWorkList(): string[] {
  const count = new Map<string, number>();
  for (const w of works) count.set(w.services[0], (count.get(w.services[0]) ?? 0) + 1);
  return [...count.entries()].filter(([, n]) => n >= MIN_WORKS_FOR_LIST).map(([slug]) => slug);
}

/** サービス別の事例一覧のページの URL（ページが無いサービスでは undefined） */
export function workListPath(serviceSlug: string): string | undefined {
  return serviceSlugsWithWorkList().includes(serviceSlug) ? `/works/service/${serviceSlug}` : undefined;
}

/** サービス別の事例一覧のページの検索語（例：エアコン 施工事例） */
export function workListKeyword(serviceShortName: string): string {
  return `${serviceShortName} 施工事例`;
}

/** 題名の主な部分（「 ── 」より前） */
export function workShortTitle(w: Work): string {
  return w.title.split(" ── ")[0];
}

/** 画面の見出し・一覧に出す題名（地域が分かっている事例は、先頭に地域名を付ける。例：横浜市戸塚区｜給湯器交換） */
export function workDisplayTitle(w: Work): string {
  return w.area ? `${w.area.label}｜${w.title}` : w.title;
}

/** 内容を最後に直した日 */
export function workUpdatedAt(w: Work): string {
  return w.updatedAt ?? w.source.postedAt;
}

/** 一覧の絞り込みに使う区分 */
export const workCategories: string[] = Array.from(new Set(worksSorted.map((w) => w.category)));
