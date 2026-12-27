/**
 * 補助金・支援制度（変動する情報）
 *
 * 載せてよいのは、官公庁・自治体・事務局の公式ページを開いて確かめた内容だけ。
 * 1件ごとに「出典 URL」と「確認日」を持たせ、画面にも必ず確認日を出す。
 * 金額・期限・受付状況を書き換えるときは、公式ページを開き直して checkedAt を更新する。
 * 確認できない数字は書かない（空にする）。
 *
 * 更新の目安
 * - 国の3事業（給湯省エネ・窓リノベ・みらいエコ住宅）… 毎年、年度の切り替わり（11〜12月に翌年分の発表、3月末ごろ受付開始）
 * - 受付状況（statusText）… 予算の消化で早く終わることがある。月に1回は公式サイトを見る
 * - 神奈川県・横浜市 … 4〜6月に当年度の募集開始
 * - 2027年度の国の補助（status: "planned"）… 2026-12-25 に閣議決定された予算案。国会で予算が成立したとき、受付の開始日が発表されたときに、
 *   公式ページを開き直して書き直す（docs/TODO.md の G-1）
 *
 * 申請の期限（closesOn）を過ぎた制度は、画面では自動で「申請の期限が過ぎました」に替わる（subsidyState）。
 * ページは1時間ごとに描き直されるので、期限の翌日に「受付中」のまま残らない。文の中（statusText など）に「受付中」と書かず、札に任せる。
 */

/**
 * open    … 受付中（closesOn を過ぎると、画面では expired と同じ表示になる）
 * expired … 申請の期限が過ぎた（公式ページに「終了しました」と書かれていないときは、「受付終了」と書かずにこちらを使う）
 * closed  … 受付終了と、公式ページに書かれている
 * planned … 予算案・発表の段階で、まだ受付が始まっていない
 */
export type SubsidyStatus = "open" | "expired" | "closed" | "planned";

export type Subsidy = {
  id: string;
  /** 通称 */
  name: string;
  /** 正式名称 */
  officialName: string;
  /** 市の名前は、地域ページ（data/areas.ts の name）と同じ字で書く（その市のページの「支援制度」の区画に出る） */
  level: "国" | "神奈川県" | "横浜市" | "相模原市";
  operator: string;
  /** 何に使える制度か（1〜2文） */
  summary: string;
  status: SubsidyStatus;
  /** 確認日時点の受付状況（「受付中」「受付終了」は札で出すので、ここには書かない） */
  statusText: string;
  /** 申請の最終日（YYYY-MM-DD）。この日を過ぎると、札と受付状況が「申請の期限が過ぎました」に替わる */
  closesOn?: string;
  /** 受付状況（statusText）だけを、あとから公式ページで確かめ直した日（checkedAt と違うときだけ） */
  statusCheckedAt?: string;
  amounts: { label: string; value: string; note?: string }[];
  /** だれが申請するか */
  applicant: string;
  /** 期間 */
  period: string;
  /** 主な条件・注意点 */
  conditions: string[];
  sources: { label: string; url: string }[];
  /** 公式ページで内容を確かめた日（YYYY-MM-DD） */
  checkedAt: string;
  /** 関係するサービスのスラッグ */
  services: string[];
};

/** 2027年度の国の補助（予算案）に共通する、受付状況・申請する人・期間の文 */
const PLANNED_STATUS = "まだ始まっていません。2026年12月25日に閣議決定された予算案の段階で、国会で2027年度の予算が成立することが前提です。内容は変わることがあります";
const PLANNED_APPLICANT = "申請の手続き（事務局・登録事業者・受付の開始日）は、まだ発表されていません。2026年度の事業は、登録された事業者が申請する仕組みです。";
const PLANNED_PERIOD = "2026年12月25日以降に工事に着手し、2027年4月1日以降に工事が完了するもの（予定。国の資料には、調整中の印が付いています）";

export const subsidies: Subsidy[] = [
  {
    id: "kyutou-shoene",
    name: "給湯省エネ2026事業",
    officialName: "高効率給湯器導入促進による家庭部門の省エネルギー推進事業費補助金（給湯省エネ2026事業）",
    level: "国",
    operator: "経済産業省（資源エネルギー庁）",
    summary: "エコキュート・ハイブリッド給湯機・エネファームなど、高効率給湯器の導入に対する国の補助です。",
    status: "open",
    statusText: "予算に対する申請額の割合は74％（2026年12月26日時点の事務局の表示）",
    closesOn: "2026-12-31",
    statusCheckedAt: "2026-12-26",
    amounts: [
      { label: "エコキュート", value: "7万円／台", note: "性能の要件を満たす機種は3万円／台を加算（合計10万円／台）" },
      { label: "ハイブリッド給湯機", value: "10万円／台", note: "性能の要件を満たす機種は2万円／台を加算（合計12万円／台）" },
      { label: "エネファーム", value: "17万円／台", note: "性能による加算はありません" },
      { label: "電気蓄熱暖房機の撤去", value: "4万円／台", note: "2台まで。撤去の加算は、専用の予算に達し次第終了" },
      { label: "電気温水器の撤去", value: "2万円／台", note: "補助を受ける給湯器と同じ台数まで" },
    ],
    applicant: "登録された事業者（給湯省エネ事業者）が申請します。お客様ご自身が直接申請することはできません。",
    period: "2025年11月28日以降に着手した工事が対象。交付申請は遅くとも2026年12月31日まで（予約は2026年11月16日まで）",
    conditions: [
      "補助対象製品として登録された機種であること",
      "戸建住宅は2台まで、共同住宅等は1台まで",
      "機器をご自身で購入し、取り付けだけを依頼する工事（施主支給）は対象外",
      "予算の上限に達した時点で、期限の前でも受付が終了します",
    ],
    sources: [
      { label: "給湯省エネ2026事業（事務局）", url: "https://kyutou-shoene2026.meti.go.jp/" },
      { label: "事業概要", url: "https://kyutou-shoene2026.meti.go.jp/about/" },
      { label: "撤去加算について", url: "https://kyutou-shoene2026.meti.go.jp/about_tekkyo_kasan/" },
    ],
    checkedAt: "2026-10-06",
    services: ["ecocute", "eco-one", "ene-farm"],
  },
  {
    id: "mado-reno",
    name: "先進的窓リノベ2026事業",
    officialName: "断熱窓への改修促進等による住宅の省エネ・省CO2加速化支援事業（先進的窓リノベ2026事業）",
    level: "国",
    operator: "環境省",
    summary: "内窓の設置、ガラスの交換、外窓の交換など、窓の断熱改修に対する国の補助です。",
    status: "open",
    statusText: "予算に対する申請額の割合は54％（2026年12月26日時点の事務局の表示）",
    closesOn: "2026-12-31",
    statusCheckedAt: "2026-12-26",
    amounts: [
      { label: "上限", value: "1戸あたり100万円" },
      { label: "内窓の設置（戸建住宅・性能区分S）", value: "1か所あたり22,000円〜76,000円", note: "窓の大きさ（小〜特大）で決まる定額" },
      { label: "内窓の設置（戸建住宅・性能区分P）", value: "1か所あたり36,000円〜140,000円", note: "窓の大きさ（小〜特大）で決まる定額" },
    ],
    applicant: "登録された事業者（施工業者など）が申請します。お客様ご自身が直接申請することはできません。",
    period: "2025年11月28日以降に着手した工事が対象。交付申請は遅くとも2026年12月31日まで（予約は2026年11月16日まで）",
    conditions: [
      "1回の申請の合計補助額が5万円以上であること",
      "工事の前の写真が必要（提出できない箇所は補助を受けられません）",
      "過去の窓リノベ事業で補助を受けた窓は対象外",
      "予算の上限に達した時点で、期限の前でも受付が終了します",
    ],
    sources: [
      { label: "先進的窓リノベ2026事業（事務局）", url: "https://window-renovation2026.env.go.jp/" },
      { label: "内窓設置の対象と補助額", url: "https://window-renovation2026.env.go.jp/construction/inner-window.html" },
    ],
    checkedAt: "2026-10-06",
    services: ["window", "reform"],
  },
  {
    id: "mirai-eco",
    name: "みらいエコ住宅2026事業（リフォーム）",
    officialName: "みらいエコ住宅2026事業（Me住宅2026）",
    level: "国",
    operator: "国土交通省",
    summary: "窓や壁の断熱改修と、高効率給湯器・高効率エアコンなどの設置を組み合わせた省エネリフォームに対する国の補助です。",
    status: "open",
    statusText: "リフォームの予算に対する申請額の割合は29％（2026年12月26日時点の事務局の表示）。事務局は、リフォームの交付申請の追加の受付は行わないと案内しています",
    closesOn: "2026-12-31",
    statusCheckedAt: "2026-12-26",
    amounts: [
      { label: "上限（1戸あたり）", value: "40万円〜100万円", note: "住宅の新築時期と、工事の内容によって決まります" },
      { label: "エコキュート・ハイブリッド給湯機", value: "45,000円／戸" },
      { label: "エコジョーズ", value: "30,000円／戸" },
      { label: "高効率エアコン", value: "52,000円／箇所" },
      { label: "節水型トイレ", value: "31,500円〜34,500円／箇所" },
      { label: "高断熱浴槽", value: "48,000円／戸" },
    ],
    applicant: "登録された事業者（工事施工業者）が申請します。お客様ご自身が直接申請することはできません。",
    period: "2025年11月28日以降に着手した工事が対象。交付申請は遅くとも2026年12月31日まで",
    conditions: [
      "原則、平成28年12月31日以前に新築された住宅が対象",
      "窓などの開口部の断熱改修を含む、決められた工事の組み合わせで行うこと（給湯器やエアコンの交換だけでは使えません）",
      "1回の申請の合計補助額が5万円以上であること",
      "同じ給湯器に、給湯省エネ2026事業と重ねて補助を受けることはできません",
    ],
    sources: [
      { label: "みらいエコ住宅2026事業（事務局）", url: "https://mirai-eco2026.mlit.go.jp/" },
      { label: "リフォームの対象要件", url: "https://mirai-eco2026.mlit.go.jp/reform/" },
    ],
    checkedAt: "2026-10-06",
    services: ["reform", "toilet", "air-conditioner"],
  },
  {
    id: "yokohama-gep",
    name: "横浜グリーンエネルギーパートナーシップ事業",
    officialName: "横浜グリーンエネルギーパートナーシップ事業（令和8年度。略称 YGrEP）",
    level: "横浜市",
    operator: "横浜市（脱炭素・GREEN×EXPO推進局）",
    summary: "太陽光発電・蓄電池・エコキュート・エネファームなどを導入した横浜市民に、キャッシュレスポイント等を還元する事業です（補助金ではありません）。",
    status: "expired",
    statusText: "参加・導入支援の申請の期限（2026年12月25日）が過ぎました。期限までに申請した方は、2027年1月22日までに設置完了の申請が必要です。2027年度（令和9年度）に実施するかどうかは、まだ発表されていません",
    closesOn: "2026-12-25",
    amounts: [
      {
        label: "太陽光発電設備",
        value: "15,000円分／kW",
        note: "上限4kW。蓄電池・エコキュート・電気自動車（プラグインハイブリッド自動車を含む）のいずれかを同時に設置するか、すでに設置していること。太陽光発電設備の買い替えと増設は対象外",
      },
      { label: "蓄電池", value: "120,000円分／件", note: "太陽光発電設備を同時に設置するか、すでに設置していること。増設も対象（買い替えは対象外）" },
      { label: "エコキュート", value: "20,000円分／件", note: "太陽光発電設備を同時に設置するか、すでに設置していること。エコキュートからの買い替えは対象外" },
      { label: "燃料電池（エネファーム）", value: "30,000円分／件", note: "エネファームからの買い替えは対象外" },
    ],
    applicant: "設備を導入する市民の方ご自身が申請します。",
    period: "参加・導入支援の申請の受付期間は、2026年6月15日から12月25日まで（先着順）。設置完了の申請の期限は2027年1月22日。令和9年度の事業についての記載は、市のページ・特設サイトのどちらにもありません",
    conditions: [
      "設置の前に申請が必要です（設置後の申請はできません。設置できるのは、申請した日の翌日以降）",
      "設置完了の申請の受付期間が終わった後に設置した設備は対象外",
      "新しく導入する、未使用の設備が対象（中古品は対象外）",
      "買い替えは対象外（エコキュートからエコキュートへの交換、蓄電池の買い替えなど）",
      "それぞれの設備について、1戸につき1回まで",
      "ハイブリッド給湯機は対象設備に含まれていません",
    ],
    sources: [
      { label: "横浜市：横浜グリーンエネルギーパートナーシップ事業", url: "https://www.city.yokohama.lg.jp/kurashi/machizukuri-kankyo/ondanka/hojo-sien/YGrEP.html" },
      { label: "申請の特設サイト", url: "https://ygrep2026.city.yokohama.lg.jp/" },
    ],
    checkedAt: "2026-12-26",
    services: ["solar", "storage-battery", "ecocute"],
  },
  {
    id: "kanagawa-solar",
    name: "神奈川県 住宅用太陽光発電・蓄電池導入費補助金",
    officialName: "令和8年度神奈川県住宅用太陽光発電・蓄電池導入費補助金",
    level: "神奈川県",
    operator: "神奈川県（環境農政局 脱炭素戦略本部室）",
    summary: "県内の住宅に、太陽光発電設備と蓄電システムを同時に導入する場合の補助です。",
    status: "closed",
    statusText: "令和8年度の募集は終わりました（第1期は5月12日に、申請額が予算額に達する見込みのため締め切り。第2期は9月7日に、申請額が予算額に達して締め切り）",
    amounts: [
      { label: "太陽光発電設備", value: "1kWあたり7万円", note: "発電出力が1kW以上10kW未満。補助対象経費が上限" },
      { label: "蓄電システム", value: "1台あたり15万円", note: "補助対象経費が上限" },
    ],
    applicant: "申請者ご本人が申請します。施工業者による代行申請はできません。",
    period: "令和8年度の第1期・第2期の募集は終了（追加の募集と、令和9年度の募集についての記載は、県のページにありません）",
    conditions: [
      "太陽光発電と蓄電システムの両方を同時に導入する場合のみ対象",
      "交付決定を受ける前に工事を始めると対象外",
      "先着順で、受付開始から短い期間で締め切られています",
    ],
    sources: [
      { label: "神奈川県：住宅用太陽光発電・蓄電池導入費補助金", url: "https://www.pref.kanagawa.jp/docs/ap4/solar_home/taiyoukouchikudenchi.html" },
      { label: "かながわ脱炭素ポータルサイト（補助金一覧）", url: "https://www.pref.kanagawa.jp/osirase/0502/kanagawa-datsutanso-portal/supports/" },
    ],
    checkedAt: "2026-12-26",
    services: ["solar", "storage-battery"],
  },
  {
    id: "yokohama-dannetsu",
    name: "横浜市 既存住宅断熱改修補助制度",
    officialName: "令和8年度 既存住宅断熱改修補助制度（横浜市既存住宅断熱改修補助金）",
    level: "横浜市",
    operator: "横浜市（建築局 住宅部 住宅政策課）",
    summary: "戸建ての既存住宅を、断熱性能の高い省エネ住宅へ改修する工事に対する横浜市の補助です。",
    status: "open",
    statusText: "2026年12月8日に申請の受付を再開し、本申請の最終締切は2027年1月31日です。予算の残りは、市のページには書かれていません",
    closesOn: "2027-01-31",
    amounts: [
      { label: "子育て世代の住替え", value: "最大150万円" },
      { label: "定住世帯", value: "最大120万円", note: "住宅の一部を改修する場合は最大100万円" },
    ],
    applicant: "市の制度に登録された（または実績報告までに登録する予定の）事業者が申請します。個人の方が直接申請することはできません。",
    period: "本申請の最終締切は2027年1月31日（当初の締め切りの2026年11月30日から延ばして、受付を再開）。2027年2月28日までに、工事の完了・引き渡しなどの要件を満たすことが条件",
    conditions: [
      "外壁、屋根・天井または床（基礎）に、一定量以上の断熱材を使う断熱改修であること",
      "外壁塗装だけ、屋根の葺き替えだけ、窓の改修だけ、浴室・トイレの改修だけの工事は対象外",
    ],
    sources: [
      { label: "横浜市：既存住宅断熱改修補助制度", url: "https://www.city.yokohama.lg.jp/kurashi/sumai-kurashi/jutaku/sien/shoene/event/r8kizondannetuhojo.html" },
      {
        label: "横浜市：既存住宅断熱改修補助制度の制度概要（PDF）",
        url: "https://www.city.yokohama.lg.jp/kurashi/sumai-kurashi/jutaku/sien/shoene/event/r8kizondannetuhojo.files/0095_20260325.pdf",
      },
    ],
    checkedAt: "2026-12-26",
    services: ["reform"],
  },

  /* ── 相模原市（本社のある市。/area/sagamihara の「支援制度」に出る。2026-12-27 に市のページで確認） ──
     くわしい一覧は、コラム reform-subsidy-sagamihara と docs/VERIFIED_FACTS.md の「相模原市の住まいの補助と手続きの制度」。
     太陽光・蓄電池の奨励金は、太陽光の専門サイトの /subsidy/sagamihara が受け持つ */
  {
    id: "sagamihara-kaishu",
    name: "相模原市 子育て世帯等の住宅の改修費補助",
    officialName: "子育て世帯等中古住宅購入・改修費補助（親世帯との同居に伴う住宅の改修）",
    level: "相模原市",
    operator: "相模原市（住宅課）",
    summary: "子育て世帯や若い夫婦の世帯が、市内の親の家で同居するために、その家を改修する工事への市の補助です。壁紙の張り替え、トイレ・浴室・キッチンなどの工事が例に挙がっています。",
    status: "open",
    statusText: "申し込みの期限は2027年2月26日（必着）です。予算に達すると、期限の前に受付が終わることがあります",
    closesOn: "2027-02-26",
    amounts: [
      { label: "基本の額", value: "上限40万円", note: "工事費の5分の1" },
      { label: "加算を含めた最大", value: "80万円", note: "市外から転入する場合。市内での転居は75万円" },
    ],
    applicant: "39歳以下の夫婦（パートナーシップ宣誓者を含む）、18歳以下の子と同じ世帯の親、39歳以下の妊婦のどれかに当たる世帯です。補助のあと、5年以上住み続ける意思があることも条件です。",
    period: "2026年4月1日〜2027年2月26日（必着）。工事が終わったあとの実績報告は2027年3月12日まで（必着）",
    conditions: [
      "交付の決定を受ける前に、契約したり工事を始めたりすると対象外",
      "市内の施工業者と契約し、その業者が工事をすること",
      "自己負担の額が50万円（税抜き）以上の改修",
      "居住誘導区域など、市が決めた区域にある、親の世帯が持っている家",
    ],
    sources: [
      { label: "相模原市：子育て世帯等中古住宅購入・改修費補助事業について", url: "https://www.city.sagamihara.kanagawa.jp/kurashi/1026489/sumai/1026513/1025296.html" },
      { label: "相模原市：補助金申請の手引き（PDF）", url: "https://www.city.sagamihara.kanagawa.jp/_res/projects/default_project/_page_/001/025/296/2026/tebiki.pdf" },
    ],
    checkedAt: "2026-12-27",
    services: ["reform"],
  },
  {
    // 受付の締め切りが無い制度。金額・手続きが変わったら、docs/VERIFIED_FACTS.md とコラム reform-subsidy-sagamihara も直す
    id: "sagamihara-kaigo",
    name: "介護保険の住宅改修費（相模原市）",
    officialName: "介護保険居宅介護（介護予防）住宅改修費",
    level: "相模原市",
    operator: "相模原市（介護保険課。申請は各区の高齢・障害者相談課など）",
    summary: "要支援・要介護の認定を受けている方の家で、手すりの取り付けや段差の解消、和式から洋式へのトイレの取り替えなどをしたときに、工事費の一部が介護保険から出る制度です。",
    status: "open",
    statusText: "申請の締め切りについての記載は、市のページにありません。工事を始める前に、市の確認を受けることが条件です",
    amounts: [
      { label: "1割負担の方", value: "最大18万円", note: "対象になる工事費は20万円まで" },
      { label: "3割負担の方", value: "最大14万円" },
    ],
    applicant: "介護保険の要支援・要介護の認定を受けているご本人です。工事の前に、担当のケアマネジャーか地域包括支援センターに相談します。",
    period: "事前の申請は毎週木曜日に締め切り、不備が無ければ翌週の木曜日に決まります（市の事業者向けの資料、2026年3月）",
    conditions: [
      "老朽化を理由にした工事、新築や増築に合わせた工事は対象外",
      "工事代金は、いったん全額を支払い、あとから戻る形が基本（市に登録した事業者に頼むと、自己負担分だけの支払いにできる）",
    ],
    sources: [
      { label: "相模原市：住宅改修費支給申請書（注意事項・窓口）", url: "https://www.city.sagamihara.kanagawa.jp/shinseisho_menu/kaigohoken/1011568.html" },
      { label: "相模原市：介護保険住宅改修の制度と申請書作成のポイント（2026年3月・PDF）", url: "https://www.city.sagamihara.kanagawa.jp/_res/projects/default_project/_page_/001/011/568/2026/r07_siryou.pdf" },
    ],
    checkedAt: "2026-12-27",
    services: ["toilet", "reform"],
  },

  /* ── 2027年度（令和9年度）の国の補助。2026-12-25 に閣議決定された予算案で、国会で予算が成立することが前提 ──
     くわしい説明は /subsidy/2027（data/subsidy-2027.ts）。給湯器は給湯器専門サイト、太陽光・蓄電池は太陽光の専門サイトが受け持つ */
  {
    // 受付の締め切りが無い制度（年度の予算の話は、市のページに書かれていない）。金額・対象の工事が変わったら、
    // docs/VERIFIED_FACTS.md の「介護保険の住宅改修の制度」と、コラム toilet-care-insurance-yokohama も直す
    id: "kaigo-jutaku",
    name: "介護保険の住宅改修費（横浜市）",
    officialName: "居宅介護住宅改修費・介護予防住宅改修費",
    level: "横浜市",
    operator: "横浜市（健康福祉局 介護保険課。申請は各区の区役所 保険年金課）",
    summary: "要支援・要介護の認定を受けている方の家で、手すりの取り付けや、和式から洋式へのトイレの取り替えなどをしたときに、工事費の一部が介護保険から戻る制度です。",
    status: "open",
    statusText: "申請の締め切りについての記載は、市のページにありません。工事を始める前の申請が条件です",
    amounts: [
      { label: "1割負担の方", value: "最大18万円", note: "対象になる工事費は20万円まで" },
      { label: "2割負担の方", value: "最大16万円" },
      { label: "3割負担の方", value: "最大14万円" },
    ],
    applicant: "介護保険の要支援・要介護の認定を受けているご本人です。ケアマネジャーなどが作る「住宅改修が必要な理由書」が要ります。",
    period: "工事を始める前に区役所の保険年金課へ申請し、「住宅改修に関するお知らせ」を受け取ってから工事を始めます。工事のあとに書類を出し、払い戻しを受けます",
    conditions: [
      "対象は、手すりの取り付け、段差の解消、滑り止めなどのための床材の変更、引き戸などへの扉の取り替え、和式から洋式などへの便器の取り替えと、それに伴う工事",
      "いまの洋式便器に、暖房便座や洗浄機能を付けるだけの工事は対象外",
      "工事代金は、いったん全額を支払い、あとから戻る形が基本（市の名簿に載っている事業者に頼むと、自己負担分だけの支払いにできる）",
    ],
    sources: [
      { label: "横浜市：介護保険の住宅改修費について", url: "https://www.city.yokohama.lg.jp/kenko-iryo-fukushi/fukushi-kaigo/koreisha-kaigo/kaigo-hoken/kaishuhi/juukai.html" },
      { label: "厚生労働省：住宅改修の取扱いについての通知（PDF）", url: "https://www.mhlw.go.jp/content/001762862.pdf" },
    ],
    checkedAt: "2026-12-26",
    services: ["toilet", "reform"],
  },
  {
    id: "mado-reno-2027",
    name: "先進的窓リノベ2027",
    officialName: "断熱窓への改修促進等による住宅の省エネ・省CO2加速化支援事業（先進的窓リノベ2027事業。2027年度予算案）",
    level: "国",
    operator: "環境省",
    summary: "いまある住宅の窓を、断熱性能の高い窓に改修する工事への国の補助です。2026年度の「先進的窓リノベ2026事業」に続く予定の事業です。",
    status: "planned",
    statusText: PLANNED_STATUS,
    amounts: [
      { label: "上限", value: "1戸あたり100万円", note: "工事の内容に応じた定額。工事ごとの単価は、まだ公表されていません" },
      { label: "予算案の額", value: "780億円" },
    ],
    applicant: PLANNED_APPLICANT,
    period: PLANNED_PERIOD,
    conditions: ["熱の通しにくさを示す値（Uw値）が1.9以下などの、性能の高い窓に改修すること", "改修する前の住宅が、断熱等性能等級6以上のときは対象外"],
    sources: [
      { label: "環境省：2027年度の住宅の省エネ化の支援（2026年12月25日）", url: "https://www.env.go.jp/press/press_06026.html" },
      { label: "環境省：先進的窓リノベ2027", url: "https://www.env.go.jp/earth/earth/ondanka/building_insulation/window_00005.html" },
      { label: "窓の支援の資料（PDF）", url: "https://www.mlit.go.jp/report/press/content/002052432.pdf" },
    ],
    checkedAt: "2026-12-26",
    services: ["window", "reform"],
  },
  {
    id: "mirai-eco-stock-2027",
    name: "みらいエコ・ストック2027（住みつぐエコリフォーム）",
    officialName: "みらいエコ・ストック2027事業（住みつぐエコリフォーム。2027年度予算案）",
    level: "国",
    operator: "国土交通省・環境省",
    summary: "いまある住宅の窓などの断熱改修や、省エネ設備への改修を行うリフォームへの国の補助です。必須の工事をすると、あわせて行う工事も対象になる予定です。",
    status: "planned",
    statusText: PLANNED_STATUS,
    amounts: [
      { label: "断熱の改修だけ", value: "上限50万円／戸" },
      { label: "省エネ設備の改修だけ", value: "上限50万円／戸" },
      { label: "断熱と省エネ設備の両方", value: "上限100万円／戸" },
      { label: "上限への加算", value: "30万円・10万円", note: "長寿命化の工事をするときは30万円、インスペクション（建物の状況の調査）などをするときは10万円" },
      { label: "予算案の額", value: "1,801億円", note: "新築の住宅への補助などの分を含む、事業全体の額" },
    ],
    applicant: PLANNED_APPLICANT,
    period: PLANNED_PERIOD,
    conditions: [
      "必須の工事は、①断熱等級4相当の開口部（窓など）の断熱改修、②一次エネルギー消費量等級4相当の省エネ設備の改修、のどちらか",
      "②は、高断熱浴槽・節湯水栓（台所・洗面・風呂）・高効率給湯器の、すべての改修が必要",
      "工事を発注する方の合計所得金額が、2,000万円以下であること",
    ],
    sources: [
      { label: "国土交通省：2027年度の住宅の省エネ化の支援（2026年12月25日）", url: "https://www.mlit.go.jp/report/press/house04_hh_001386.html" },
      { label: "みらいエコ・ストック2027の資料（PDF）", url: "https://www.mlit.go.jp/report/press/content/002052428.pdf" },
      { label: "3省の連携（リフォーム）の資料（PDF）", url: "https://www.mlit.go.jp/report/press/content/002052431.pdf" },
    ],
    checkedAt: "2026-12-26",
    services: ["reform", "window", "toilet", "other"],
  },
  {
    id: "kyutou-shoene-2027",
    name: "給湯省エネ2027",
    officialName: "高効率給湯器導入促進による家庭部門の省エネルギー推進事業費補助金（2027年度予算案）",
    level: "国",
    operator: "経済産業省（資源エネルギー庁）",
    summary: "エコキュート・ハイブリッド給湯機・エネファームへの取り替えに対する国の補助です。従来型の給湯器からの取り替えと、より性能の高い機種への取り替えに重点が置かれる予定です。",
    status: "planned",
    statusText: PLANNED_STATUS,
    amounts: [
      { label: "エコキュート", value: "7万〜13万円／台", note: "従来型の給湯器から取り替えるときは10万円か13万円" },
      { label: "ハイブリッド給湯機", value: "9万〜15万円／台", note: "従来型の給湯器から取り替えるときは13万円か15万円" },
      { label: "エネファーム", value: "14万・20万円／台", note: "従来型の給湯器から取り替えるときは20万円" },
      { label: "予算案の額", value: "398億円" },
    ],
    applicant: PLANNED_APPLICANT,
    period: PLANNED_PERIOD,
    conditions: ["金額は、いまの給湯器の種類と、取り替える機種の性能の要件で決まります", "同じくらいの性能の高効率給湯器どうしの取り替えは、支援がしぼられる予定です"],
    sources: [
      { label: "給湯器の支援の資料（資源エネルギー庁・PDF）", url: "https://www.mlit.go.jp/report/press/content/002052611.pdf" },
      { label: "3省の連携（リフォーム）の資料（PDF）", url: "https://www.mlit.go.jp/report/press/content/002052431.pdf" },
    ],
    checkedAt: "2026-12-26",
    services: ["water-heater", "ecocute", "eco-one", "ene-farm"],
  },
  {
    id: "chintai-ecojozu-2027",
    name: "賃貸集合住宅のエコジョーズへの取り替えの補助",
    officialName: "既存賃貸集合住宅の省エネ化支援事業（2027年度予算案）",
    level: "国",
    operator: "経済産業省（資源エネルギー庁）",
    summary: "いまある賃貸の集合住宅で、従来型の給湯器をエコジョーズ・エコフィールに取り替える工事への国の補助です。アパート・マンションのオーナーの方に関係する制度です。",
    status: "planned",
    statusText: PLANNED_STATUS,
    amounts: [
      { label: "追いだきの機能なし", value: "3万円／台" },
      { label: "追いだきの機能あり", value: "5万円／台" },
      { label: "工事の内容による加算", value: "3万円／台", note: "ドレン（結露水）の排水の工事など" },
      { label: "予算案の額", value: "30億円" },
    ],
    applicant: PLANNED_APPLICANT,
    period: PLANNED_PERIOD,
    conditions: ["賃貸の集合住宅に設置する場合だけが対象", "従来型の給湯器からの取り替えだけが対象", "戸建てと、分譲マンションのご自宅のエコジョーズへの取り替えは対象外"],
    sources: [
      { label: "賃貸集合住宅の給湯器の支援の資料（資源エネルギー庁・PDF）", url: "https://www.mlit.go.jp/report/press/content/002052612.pdf" },
      { label: "3省の連携（リフォーム）の資料（PDF）", url: "https://www.mlit.go.jp/report/press/content/002052431.pdf" },
    ],
    checkedAt: "2026-12-26",
    services: ["water-heater"],
  },
];

export function getSubsidy(id: string): Subsidy | undefined {
  return subsidies.find((s) => s.id === id);
}

export function subsidiesByIds(ids: string[] | undefined): Subsidy[] {
  if (!ids) return [];
  return ids.map(getSubsidy).filter((s): s is Subsidy => Boolean(s));
}

/** 日本時間のきょうの日付（YYYY-MM-DD） */
export function todayJst(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const dateJa = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}年${m}月${d}日`;
};

/**
 * 画面に出す、いまの受付状況（札の言葉・受付状況の文）。申請の最終日（closesOn）を過ぎた制度は、自動で「申請の期限が過ぎました」にする。
 * 確認日のあとに日付が変わっても「受付中」と出さないため、画面では status を直接見ずに、これを使う。
 */
export function subsidyState(s: Subsidy, today: string = todayJst()): { status: SubsidyStatus; label: string; text: string } {
  if (s.status === "open" && s.closesOn && today > s.closesOn) {
    return { status: "expired", label: "期限が過ぎました", text: `申請の期限（${dateJa(s.closesOn)}）が過ぎました` };
  }
  const label = { open: "受付中", expired: "期限が過ぎました", closed: "受付終了", planned: "予算案" }[s.status];
  return { status: s.status, label, text: s.statusText };
}

/**
 * 記事の出典に載っている制度のうち、申請の期限が過ぎたもの（コラムの冒頭の案内に使う。期限の翌日から、自動で出る。2026-12-27）。
 * 事務局の専用サイトがある制度は、そのサイトのどのページが出典でも、その制度の記事とみなす。市のページは、同じ URL のときだけ。
 * 記事を書いたときに終わっていた制度（status が open でないもの）は、記事の中にそう書いてあるので、出さない。
 */
export function endedSubsidiesIn(sources: readonly { url: string }[], today: string = todayJst()): Subsidy[] {
  return subsidies.filter((s) => {
    if (s.status !== "open" || !s.closesOn || today <= s.closesOn) return false;
    const site = s.sources[0].url;
    return new URL(site).pathname === "/" ? sources.some((x) => x.url.startsWith(site)) : sources.some((x) => s.sources.some((y) => y.url === x.url));
  });
}

/** 受付中の制度を先に、期限が過ぎた制度・終わった制度をあとに並べる（同じ状況どうしは、元の順のまま） */
export function openFirst(list: Subsidy[]): Subsidy[] {
  const order: Record<SubsidyStatus, number> = { open: 0, planned: 1, expired: 2, closed: 2 };
  return [...list].sort((a, b) => order[subsidyState(a).status] - order[subsidyState(b).status]);
}

/** 補助金の情報をまとめて見直した日（一番新しい確認日） */
export const subsidyInfoDate: string = subsidies.map((s) => s.checkedAt).sort().at(-1) ?? "";
