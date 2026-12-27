# SEO 監査の結果

このファイルは `npm run seo:audit` が書き出します（手で直さない）。作成日：2026-12-27

- 調べたページ：140（検索結果に出すページ：130）
- ビルドの種類：本番 URL あり（https://www.yokohama-sogo-jusetsu.com）。canonical と index / noindex まで確認
- 検索語の割り当て：136 ページ／これから書く題材 53 件／候補 183 件（ほかに、給湯器専門サイトに任せた題材 18 件・候補 94 件、練馬区の太陽光発電・蓄電池のサイトに任せた題材 4 件・候補 55 件、エアコン専門サイトに任せた題材 8 件・候補 27 件）
- **誤り：0 件**／注意：6 件

## 誤り（直すまで公開しない）

ありません。

## 注意（確かめて、必要なら直す）

- /works/service/air-conditioner … description の長さ（全角換算 126 字）
- title が近いページ（0.80）：/blog/category/air-conditioner「「エアコン」のコラム一覧｜住宅設備コラム｜横浜総合住設」と /blog/category/kitchen「「キッチン」のコラム一覧｜住宅設備コラム｜横浜総合住設」
- title が近いページ（0.87）：/blog/category/exterior-painting「「外壁塗装」のコラム一覧｜住宅設備コラム｜横浜総合住設」と /blog/category/roof-painting「「屋根塗装」のコラム一覧｜住宅設備コラム｜横浜総合住設」
- title が近いページ（0.81）：/blog/category/garden「「造園」のコラム一覧｜住宅設備コラム｜横浜総合住設」と /blog/category/subsidy「「補助金」のコラム一覧｜住宅設備コラム｜横浜総合住設」
- title が近いページ（0.81）：/blog/category/garden「「造園」のコラム一覧｜住宅設備コラム｜横浜総合住設」と /blog/category/toilet「「トイレ」のコラム一覧｜住宅設備コラム｜横浜総合住設」
- title が近いページ（0.81）：/blog/category/garden「「造園」のコラム一覧｜住宅設備コラム｜横浜総合住設」と /blog/category/yokohama「「横浜市」のコラム一覧｜住宅設備コラム｜横浜総合住設」

## 検索語の割り当て（どの検索語を、どの URL で取りにいくか）

1つの検索意図は、1つの URL だけが担当します。表の元は `data/seo-keyword-map.ts`（トップ・案内・地域・サービス）、
`data/works.ts` の keyword（施工事例）、記事の frontmatter の keywords（コラム）です。

| URL | 種類 | 主キーワード | 副キーワード | 検索意図 | 親ページ | 関連サービス | 関連する事例 | 関連する記事 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| / | トップ | 横浜総合住設 | ヨコジュウ、株式会社横浜総合住設、横浜 総合住宅設備会社、横浜市 リフォーム、横浜 リフォーム会社 | 会社を名前で探している／横浜市で、リフォームと住宅設備の工事を任せる会社を選びたい（工事ごとのくわしい内容は、各サービスのページへ進む） | — | — | — | — |
| /area | 一覧・案内 | 横浜総合住設 対応エリア | 住宅設備工事 対応エリア 神奈川 東京 | 自分の住んでいる地域に来てもらえるかを知りたい | / | — | — | — |
| /service | 一覧・案内 | 横浜総合住設 事業内容 | 横浜総合住設 サービス一覧、住宅設備工事 種類 | この会社に何を頼めるのかを、一覧で知りたい | / | — | — | — |
| /works | 施工事例一覧 | 横浜総合住設 施工事例 | 住宅設備 施工事例 横浜、横浜総合住設 実績 | この会社が実際にどんな工事をしているのかを、写真で確かめたい | / | — | — | — |
| /blog | コラム一覧 | 住宅設備 コラム | 横浜総合住設 コラム | 設備の選び方・交換の時期・制度について、読みものを探している | / | — | — | — |
| /company | 会社 | 横浜総合住設 会社概要 | 横浜総合住設 所在地、横浜総合住設 戸塚オフィス、横浜総合住設 代表、横浜総合住設 代表挨拶 | 会社の所在地・連絡先・事業内容と、代表の考えを確かめたい | / | — | — | — |
| /business | 案内 | 住宅設備 協力業者 横浜 | 設備工事 協力会社 神奈川、工務店 設備工事 依頼、ハウスメーカー 設備工事 外注 | 工務店・法人として、設備工事を任せられる協力先を探している | / | — | — | — |
| /contact | 案内 | 横浜総合住設 問い合わせ | 横浜総合住設 見積もり 依頼、横浜総合住設 LINE | 見積もり・相談を、電話・LINE・フォームで申し込みたい | / | — | — | — |
| /faq | 案内 | 横浜総合住設 よくある質問 | 住宅設備工事 見積もり 無料 質問 | 見積もり・対応エリア・補助金など、頼む前の疑問を確かめたい | / | — | — | — |
| /flow | 案内 | 住宅設備 工事の流れ | 現地調査 見積もり 流れ、横浜総合住設 工事の流れ | 問い合わせてから工事が終わるまで、何がどの順に進むのかを知りたい | / | — | — | — |
| /privacy | 案内 | 横浜総合住設 プライバシーポリシー |  | 個人情報の取り扱いを確かめたい | / | — | — | — |
| /subsidy/2027 | 案内 | リフォーム 補助金 2027 横浜 | 先進的窓リノベ2027、住宅省エネ2027キャンペーン、みらいエコ・ストック2027、住みつぐエコリフォーム、窓 補助金 2027、内窓 補助金 2027、断熱リフォーム 補助金 2027、リフォーム 補助金 令和9年度 | 2027年度に、窓の断熱や水まわりのリフォームで使える国の補助の上限と条件、対象になる工事の時期、待つべきかを知りたい | / | — | — | — |
| /area/sagamihara | 地域 | 相模原市 リフォーム | 相模原市 リフォーム会社、相模原市南区 リフォーム、相模原市 住宅設備、相模原市 外壁塗装、相模原市 屋根塗装 | 相模原市で、リフォーム・外壁塗装・住宅設備の工事を頼める市内の会社と、市の補助や決まりを知りたい | /area | exterior-painting、roof-painting、reform、toilet、window、water-heater、solar、storage-battery | — | 2 |
| /area/totsuka | 地域 | 戸塚区 住宅設備 | 横浜市戸塚区 住宅設備、戸塚区 住宅設備工事、戸塚区 住宅設備 業者 | 戸塚区で、住宅設備の工事を頼める地元の会社と、この地域の住まいならではの注意点を知りたい | /area | water-heater、ecocute、air-conditioner、exterior-painting、roof-painting、solar、storage-battery、toilet、reform、bathroom、kitchen、garden | 1 | 4 |
| /area/yokohama | 地域 | 横浜市 住宅設備 | 横浜市 住宅設備工事、横浜市 住宅設備 補助制度、横浜市 省エネ設備 ポイント還元 | 横浜市で住宅設備の工事を頼める会社と、市の支援制度を知りたい | /area | ecocute、solar、reform、air-conditioner | — | 4 |
| /service/air-conditioner | サービス | 横浜総合住設 エアコン | ヨコジュウ エアコン、エアコン 交換 外壁塗装 同時 | 横浜総合住設に、エアコンの取り付け・交換を、外壁塗装やリフォームなど、ほかの住まいの工事とあわせて頼めるかを知りたい | /service | other、water-heater、reform、solar | 7 | 5 |
| /service/demolition | サービス | リフォーム 解体工事 | 内装解体 横浜、戸塚区 解体 リフォーム、キッチン 浴室 解体 撤去、戸塚区 解体工事 | リフォームに伴う解体（内装・設備の撤去）を、工事と合わせて頼みたい。※建物をまるごと壊す解体は対応していないことを、ページの冒頭で伝える | /service | reform、interior、bathroom、kitchen、garden | 1 | 5 |
| /service/eco-one | サービス | 横浜総合住設 ECO ONE | ヨコジュウ エコワン、ECO ONE 床暖房 つなぎ替え | 横浜総合住設に、ECO ONE（ハイブリッド給湯暖房）の設置を、床暖房や浴室暖房乾燥機とのつなぎ込みまで含めて頼めるかを知りたい | /service | water-heater、ene-farm、solar、storage-battery | — | 5 |
| /service/ecocute | サービス | 横浜総合住設 エコキュート | ヨコジュウ エコキュート、エコキュート 太陽光 同時 設置 | 横浜総合住設に、エコキュートの交換・新設を、基礎・電気の工事や太陽光発電とあわせて頼めるかを知りたい | /service | water-heater、eco-one、solar、storage-battery | — | 5 |
| /service/ene-farm | サービス | 横浜総合住設 エネファーム | エネファーム 撤去 床暖房 つなぎ替え | 横浜総合住設に、エネファームの撤去と、床暖房・浴室乾燥機のつなぎ替えを含めた取り替えを頼めるかを知りたい | /service | water-heater、eco-one、storage-battery、other | — | 4 |
| /service/exterior-painting | サービス | 戸塚区 外壁塗装 | 横浜市戸塚区 外壁塗装、横浜市 外壁塗装、戸塚区 外壁 塗り替え、戸塚区 外壁塗装 見積もり | 戸塚区・横浜市で、外壁の塗り替えを頼める会社と、塗り替えの判断材料を知りたい | /service | roof-painting、solar、reform、garden | 2 | 5 |
| /service/garden | サービス | 戸塚区 外構工事 | 戸塚区 外構、戸塚区 造園、戸塚区 庭木 剪定、戸塚区 ウッドデッキ、横浜市 庭木 伐採 | 戸塚区・横浜市で、庭木の手入れや外構の工事を頼める会社を探している | /service | exterior-painting、reform、demolition、other | 2 | 4 |
| /service/kitchen-equipment | サービス | 戸塚区 ビルトインコンロ 交換 | 戸塚区 レンジフード 交換、横浜市 ガスコンロ 交換、レンジフード 交換 費用、ビルトインコンロ 交換 費用 | 戸塚区・横浜市で、ビルトインコンロやレンジフードの交換を頼める会社を探している | /service | kitchen、reform、water-heater、other | 2 | 5 |
| /service/other | サービス | 浴室暖房乾燥機 交換 横浜 | 戸塚区 浴室暖房乾燥機、カップボード 設置 横浜、水栓 交換 戸塚区 | 浴室暖房乾燥機・カップボード・水栓・配線など、専用のページが無い設備の工事を頼めるかを知りたい | /service | bathroom、kitchen、washroom、window、water-heater、air-conditioner | 4 | 5 |
| /service/reform | サービス | 戸塚区 リフォーム | 横浜市戸塚区 リフォーム会社、戸塚区 水まわりリフォーム | 戸塚区で、水まわりや内装のリフォームをまとめて頼める会社を探している | /service | window、tatami、toilet、kitchen-equipment、demolition、other | 7 | 5 |
| /service/reform/bathroom | サービス | 戸塚区 浴室リフォーム | 横浜市 ユニットバス 交換、戸塚区 お風呂 リフォーム、在来浴室 ユニットバス 工期、ユニットバス サイズ 1616 見かた | 戸塚区・横浜市で、浴室の入れ替えを頼める会社と、工事の日数・入る大きさ・寒さや段差の直し方を知りたい | /service/reform | washroom、kitchen、window、toilet、water-heater、reform | 3 | 5 |
| /service/reform/interior | サービス | 戸塚区 壁紙 張り替え | 戸塚区 内装リフォーム、戸塚区 クロス 張り替え、横浜市 フローリング 張り替え、フローリング 張り替え 重ね張り 違い | 戸塚区・横浜市で、壁紙や床の張り替えを頼める会社と、床を剥がすか重ねて張るかの決め方・日数・壁紙の選び方を知りたい | /service/reform | tatami、washroom、toilet、kitchen、demolition、reform | — | 5 |
| /service/reform/kitchen | サービス | 戸塚区 キッチンリフォーム | 横浜市 システムキッチン 交換、キッチン 交換 工期 何日、キッチン 高さ 選び方 身長 | 戸塚区・横浜市で、キッチンの入れ替えを頼める会社と、工事の日数・幅と高さの選び方・工事中の暮らし方を知りたい | /service/reform | kitchen-equipment、bathroom、washroom、other、demolition、reform | 1 | 5 |
| /service/reform/washroom | サービス | 戸塚区 洗面台 交換 | 戸塚区 洗面所リフォーム、横浜市 洗面化粧台 交換、洗面台 交換 サイズ 測り方 | 戸塚区・横浜市で、洗面台の交換や洗面所の内装を頼める会社と、測る場所・日数・床や壁まで直すかの決め方を知りたい | /service/reform | bathroom、toilet、kitchen、other、reform、window | 1 | 5 |
| /service/roof-painting | サービス | 戸塚区 屋根塗装 | 横浜市 屋根塗装、戸塚区 屋根 塗り替え、屋根塗装 費用、屋根塗装 時期、スレート屋根 塗装 | 戸塚区・横浜市で、屋根の塗り替えを頼める会社と、塗装が要るかどうかの判断材料を知りたい | /service | exterior-painting、solar、storage-battery、reform | 1 | 5 |
| /service/solar | サービス | 横浜総合住設 太陽光 | ヨコジュウ 太陽光、太陽光発電 屋根塗装 同時 工事 | 横浜総合住設に、太陽光発電の設置を、屋根塗装や蓄電池などほかの工事とあわせて頼めるかを知りたい | /service | storage-battery、exterior-painting、eco-one、water-heater | 1 | 5 |
| /service/storage-battery | サービス | 横浜総合住設 蓄電池 | ヨコジュウ 蓄電池、蓄電池 給湯器 エアコン まとめて 相談 | 横浜総合住設に、家庭用蓄電池の設置を、給湯器やエアコンなど家の設備全体とあわせて頼めるかを知りたい | /service | solar、eco-one、water-heater、ene-farm | — | 5 |
| /service/tatami | サービス | 戸塚区 畳 張り替え | 横浜市 畳 張り替え、戸塚区 襖 張り替え、戸塚区 畳 表替え、琉球畳 張り替え 横浜 | 戸塚区・横浜市で、畳や襖の張り替え（琉球畳への張り替えを含む）を頼める会社と、張り替えの方法の違いを知りたい | /service | interior、reform、window、air-conditioner | 1 | 4 |
| /service/toilet | サービス | 戸塚区 トイレ交換 | 戸塚区 トイレリフォーム、横浜市 トイレ交換、トイレ 交換 費用、トイレ 水漏れ 交換 | 戸塚区・横浜市で、便器の交換やトイレのリフォームを頼める会社を探している | /service | washroom、interior、bathroom、reform、other | 1 | 5 |
| /service/water-heater | サービス | 横浜総合住設 給湯器 | ヨコジュウ 給湯器、給湯器 交換 浴室リフォーム 同時 | 横浜総合住設に、ガス給湯器（エコジョーズを含む）の交換を、ほかの住まいの工事とあわせて頼めるかを知りたい | /service | ecocute、ene-farm、eco-one、kitchen-equipment | 1 | 5 |
| /service/window | サービス | 内窓 設置 戸塚区 | 横浜市 内窓 設置、戸塚区 窓 交換、横浜市 窓 交換、窓リフォーム 戸塚区 | 戸塚区・横浜市で、内窓の設置や窓の取り替えを頼める会社と、内窓と取り替えの違い・使える補助制度を知りたい | /service | bathroom、reform、tatami、air-conditioner | — | 5 |
| /works/service/air-conditioner | サービス別の事例一覧 | エアコン 施工事例 |  | エアコンの工事の実例を、まとめて見たい | /works | air-conditioner | 7 | 4 |
| /works/service/other | サービス別の事例一覧 | その他の設備工事 施工事例 |  | その他の設備工事の工事の実例を、まとめて見たい | /works | other | 4 | 1 |
| /works/service/reform | サービス別の事例一覧 | 住宅リフォーム 施工事例 |  | 住宅リフォームの工事の実例を、まとめて見たい | /works | reform | 3 | 4 |
| /works/air-conditioning-pipe-lagging | 施工事例 | 空調配管 ラッキングカバー 施工事例 |  | 「空調配管のラッキングカバー施工」の工事の内容と、施工前後の写真を見たい | /works/service/air-conditioner | air-conditioner | 6 | 3 |
| /works/aircon-ceiling-unit-replacement | 施工事例 | 天井 エアコン 壁掛け 取り替え 施工事例 |  | 「特殊な形のエアコンからの取り替え ── 天井に付いた室内機を、壁掛けに」の工事の内容と、施工前後の写真を見たい | /works/service/air-conditioner | air-conditioner | 6 | 3 |
| /works/aircon-high-place-replacement | 施工事例 | エアコン 高所 取替 施工事例 |  | 「他社で断られた、高所でのエアコン取替」の工事の内容と、施工前後の写真を見たい | /works/service/air-conditioner | air-conditioner | 6 | 3 |
| /works/aircon-repair-refrigerant-pipes | 施工事例 | エアコン 修理 冷媒配管 施工事例 |  | 「エアコンの修理で確かめる、冷媒の配管とつなぎ目」の工事の内容と、施工前後の写真を見たい | /works/service/air-conditioner | air-conditioner | 6 | 3 |
| /works/aircon-replace-decorative-cover | 施工事例 | エアコン 取替 化粧カバー 施工事例 |  | 「エアコン取替工事 ── 配管を化粧テープ仕上げから化粧カバー仕上げへ」の工事の内容と、施工前後の写真を見たい | /works/service/air-conditioner | air-conditioner | 6 | 3 |
| /works/aircon-replace-two-units | 施工事例 | エアコン 2台 取替 施工事例 |  | 「エアコン取替工事（2台）── 室内機・室外機の入れ替え」の工事の内容と、施工前後の写真を見たい | /works/service/air-conditioner | air-conditioner | 6 | 3 |
| /works/attic-wiring | 施工事例 | 屋根裏 配線 施工事例 |  | 「屋根裏に配線を通す工事」の工事の内容と、施工前後の写真を見たい | /works/service/other | other | 3 | 1 |
| /works/balcony-high-pressure-washing | 施工事例 | マンション ベランダ 高圧洗浄 施工事例 |  | 「マンションのベランダの高圧洗浄」の工事の内容と、施工前後の写真を見たい | /works | exterior-painting | 1 | 3 |
| /works/bathroom-heater-dryer-mitsubishi | 施工事例 | 三菱電機 浴室暖房乾燥機 交換 施工事例 |  | 「三菱電機の浴室暖房乾燥機への交換」の工事の内容と、施工前後の写真を見たい | /works/service/other | other、bathroom、reform | 3 | 3 |
| /works/bathroom-heater-dryer-rinnai | 施工事例 | リンナイ 浴室暖房乾燥機 交換 施工事例 |  | 「リンナイの浴室暖房乾燥機の施工」の工事の内容と、施工前後の写真を見たい | /works/service/other | other、bathroom、reform | 3 | 3 |
| /works/builtin-stove-gas-connection | 施工事例 | ビルトインコンロ ガス接続 施工事例 |  | 「ノーリツのビルトインコンロのガス接続」の工事の内容と、施工前後の写真を見たい | /works | kitchen-equipment | — | 3 |
| /works/cupboard-installation | 施工事例 | カップボード 設置 施工事例 |  | 「キッチンのカップボード設置 ── 施工前から完成まで」の工事の内容と、施工前後の写真を見たい | /works/service/reform | reform、kitchen、kitchen-equipment | 2 | 3 |
| /works/exterior-roof-painting-process | 施工事例 | 外壁塗装 屋根塗装 施工事例 |  | 「外壁塗装・屋根塗装 ── 施工の工程をご紹介」の工事の内容と、施工前後の写真を見たい | /works | exterior-painting、roof-painting | 1 | 3 |
| /works/gas-aircon-replacement | 施工事例 | ガスエアコン 取り替え 施工事例 |  | 「ガスエアコンからの取り替え」の工事の内容と、施工前後の写真を見たい | /works/service/air-conditioner | air-conditioner | 6 | 3 |
| /works/outdoor-standpipe-faucet | 施工事例 | 立水栓 取り付け 施工事例 |  | 「屋外に立水栓を新しく取り付け」の工事の内容と、施工前後の写真を見たい | /works/service/other | other、garden | 3 | 3 |
| /works/reform-interior-demolition | 施工事例 | 内装解体 施工事例 |  | 「リフォームに伴う内装の解体 ── 床と天井を外した室内」の工事の内容と、施工前後の写真を見たい | /works | demolition、reform | — | 3 |
| /works/solar-power-conditioner-switchboard | 施工事例 | 太陽光 パワーコンディショナ 取り付け 施工事例 |  | 「太陽光発電のパワーコンディショナと切り替えの盤の取り付け」の工事の内容と、施工前後の写真を見たい | /works | solar | — | 1 |
| /works/tatami-ryukyu-replacement | 施工事例 | 琉球畳 張り替え 施工事例 |  | 「縁のある畳から、琉球畳への張り替え」の工事の内容と、施工前後の写真を見たい | /works | tatami、reform | — | 3 |
| /works/toilet-flush-valve-replacement | 施工事例 | トイレ 排水弁 交換 施工事例 |  | 「トイレのタンクの排水弁の交換」の工事の内容と、施工前後の写真を見たい | /works | toilet | — | 3 |
| /works/unit-bath-reform | 施工事例 | ユニットバス リフォーム 施工事例 |  | 「ユニットバスリフォーム ── 壁と天井を外し、新しい浴槽を据えるまで」の工事の内容と、施工前後の写真を見たい | /works/service/reform | reform、bathroom | 2 | 3 |
| /works/washroom-creation | 施工事例 | 洗面所 新設 施工事例 |  | 「洗面所をつくる工事 ── 木のカウンターと角形の洗面ボウル」の工事の内容と、施工前後の写真を見たい | /works/service/reform | reform、washroom | 2 | 3 |
| /works/water-heater-flue-replacement | 施工事例 | 給湯器 煙突 交換 施工事例 |  | 「煙突（排気筒）付きの給湯器の交換」の工事の内容と、施工前後の写真を見たい | /works | water-heater | — | 3 |
| /works/wood-deck-installation | 施工事例 | ウッドデッキ 設置 施工事例 |  | 「ウッドデッキの設置 ── 整地から完成まで」の工事の内容と、施工前後の写真を見たい | /works | garden | — | 3 |
| /blog/aircon-installation-pre-check | コラム | エアコン 取り付け 事前 確認 | エアコン 専用コンセント、エアコン 室外機 置き場所、エアコン 配管穴、エアコン 配管 経路 | エアコンを取り付ける前に確認しておくことを知りたい | /service/air-conditioner | air-conditioner | 3 | 3 |
| /blog/aircon-pipe-lagging-cover | コラム | 空調配管 ラッキング とは | ラッキングカバー、エアコン 配管 保温材、エアコン 配管 化粧カバー 違い | 空調配管のラッキングカバーとは何かを知りたい | /service/air-conditioner | air-conditioner | 3 | 3 |
| /blog/aircon-pipe-tape-or-cover | コラム | エアコン 化粧カバー | エアコン 配管 テープ 劣化、エアコン 化粧カバー 必要、エアコン 配管 カバー 後付け | エアコンの配管の化粧テープと化粧カバーの違いと選び方を知りたい | /service/air-conditioner | air-conditioner | 3 | 3 |
| /blog/aircon-work-refused-high-place | コラム | エアコン 高所 断られた | エアコン 取替 断られた、エアコン 室外機 高所、エアコン 足場、エアコン 交換 相談 | エアコン工事を高所だからと断られたときの対処を知りたい | /service/air-conditioner | air-conditioner | 3 | 3 |
| /blog/bathroom-heater-dryer-replacement | コラム | 浴室暖房乾燥機 交換 目安 | 浴室暖房乾燥機 10年、浴室暖房乾燥機 ガス温水式 電気式、浴室暖房乾燥機 リモコン 交換、浴室暖房乾燥機 交換 確認 | 浴室暖房乾燥機の交換の目安と確認点を知りたい | /service | other、reform | 3 | 3 |
| /blog/builtin-stove-width-60-or-75 | コラム | ビルトインコンロ 60cm 75cm 違い | ビルトインコンロ 幅、ビルトインコンロ 天板、ビルトインコンロ ガスの種類、ビルトインコンロ 交換 確認 | ビルトインコンロの幅60cmと75cmの違いを知りたい | /service/kitchen-equipment | kitchen-equipment | 2 | 3 |
| /blog/cupboard-installation-checkpoints | コラム | カップボード 設置 確認 | カップボード 吊り戸棚 下地、カップボード コンセント、カップボード 搬入、キッチン 収納 リフォーム | カップボードを設置する前の確認点を知りたい | /service/kitchen-equipment | reform、kitchen-equipment | 3 | 3 |
| /blog/ecocute-tank-capacity-choice | コラム | エコキュート 容量 選び方 | エコキュート タンク容量、エコキュート 370リットル、エコキュート 薄型、エコキュート 家族 人数 | エコキュートのタンク容量の選び方を知りたい | /service/ecocute | ecocute | — | 3 |
| /blog/ecojozu-drain-water-yokohama | コラム | エコジョーズ ドレン排水 | エコジョーズ 横浜市、エコジョーズ ドレン 雨水、エコジョーズ 交換 注意 | 横浜市でエコジョーズを設置するときのドレン排水の扱いを知りたい | /area/yokohama | water-heater | 1 | 3 |
| /blog/ene-farm-replacement-checkpoints | コラム | エネファーム 交換 前 確認 | エネファーム 床暖房 交換後、エネファーム 20年 停止、エネファーム 搬出 | エネファームを別の給湯器に取り替える前に確認すべき点を知りたい | /service/ene-farm | ene-farm、water-heater、eco-one | — | 3 |
| /blog/exterior-accessory-parts-what | コラム | 外壁塗装 付帯部 破風 雨どい | 付帯部 塗装、破風 塗装、軒天 塗装、雨どい 塗装 | 外壁塗装の付帯部とはどこのことかを知りたい | /service/exterior-painting | exterior-painting、roof-painting | 2 | 3 |
| /blog/exterior-color-rules-sagamihara | コラム | 相模原市 外壁塗装 色 | 相模原市 地区計画 外壁 色、相模原市 建築協定 外壁 色、相模原市 景観計画 塗り替え 届出、相模原市南区 外壁 色 決まり | 相模原市の自分の家が、外壁や屋根の色に決まりのある地区に入っているかと、塗り替えの前に要る届出を知りたい | /service/exterior-painting | exterior-painting、roof-painting | 2 | 3 |
| /blog/exterior-color-rules-yokohama | コラム | 横浜市 外壁塗装 色 決まり | 風致地区 外壁塗装 許可 横浜市、地区計画 外壁 色 届出、建築協定 外壁 色 戸塚区、外壁 色 変更 届出 | 横浜市で外壁や屋根の色を変える前に確かめる決まりと手続きを知りたい | /service/exterior-painting | exterior-painting、roof-painting | 2 | 3 |
| /blog/exterior-paint-types-choice | コラム | 外壁塗装 塗料 種類 | 外壁塗装 塗料 選び方、シリコン フッ素 無機 違い、ラジカル制御型 塗料、外壁 色選び 注意 | 外壁塗装の塗料の種類と選び方を知りたい | /service/exterior-painting | exterior-painting | 2 | 3 |
| /blog/exterior-painting-door-to-door-warning | コラム | 外壁塗装 訪問業者 指摘 | 外壁塗装 訪問販売 断り方、無料点検 屋根 外壁、外壁塗装 クーリングオフ、点検商法 横浜市 | 訪問業者に外壁の傷みを指摘されたときの対応を知りたい | /service/exterior-painting | exterior-painting、roof-painting | 2 | 3 |
| /blog/exterior-painting-estimate-reading | コラム | 外壁塗装 見積書 見方 | 外壁塗装 見積もり 一式、外壁塗装 塗料 見積書、外壁塗装 見積もり 比較 | 外壁塗装の見積書の見方を知りたい | /service/exterior-painting | exterior-painting | 2 | 3 |
| /blog/exterior-painting-subsidy-yokohama | コラム | 横浜市 外壁塗装 補助金 | 戸塚区 外壁塗装 補助金、横浜市 屋根塗装 補助金、遮熱塗料 補助金 横浜市、外壁塗装 助成金 横浜市 | 横浜市で外壁塗装や屋根塗装に使える補助金があるかを知りたい | /service/exterior-painting | exterior-painting、roof-painting | 2 | 3 |
| /blog/exterior-painting-three-coats | コラム | 外壁塗装 3回塗り | 下塗り 中塗り 上塗り 違い、外壁塗装 工程、外壁塗装 手抜き 見分け方 | 外壁塗装の下塗り・中塗り・上塗りの役割と3回塗りの理由を知りたい | /service/exterior-painting | exterior-painting、roof-painting | 2 | 3 |
| /blog/exterior-sealing-replace-or-add | コラム | 外壁 シーリング 打ち替え 増し打ち | 外壁 目地 シーリング、サイディング 目地 補修、シーリング 打ち替え | 外壁の目地のシーリングの打ち替えと増し打ちの違いを知りたい | /service/exterior-painting | exterior-painting | 2 | 3 |
| /blog/exterior-wall-chalking-check | コラム | 外壁 チョーキング | 外壁 白い粉、外壁 劣化 サイン、外壁塗装 塗り替え 判断 | 外壁のチョーキングの確かめ方と意味を知りたい | /service/exterior-painting | exterior-painting | 2 | 3 |
| /blog/exterior-wall-crack-repair-needed | コラム | 外壁 ひび割れ 補修 | 外壁 ひび割れ 放置、外壁 ひび 雨水、外壁塗装 下地補修、モルタル外壁 ひび割れ | 外壁のひび割れは補修が必要かを知りたい | /service/exterior-painting | exterior-painting | 2 | 3 |
| /blog/garden-tree-pruning-season | コラム | 庭木 剪定 時期 | 剪定 伐採 違い、庭木 剪定 依頼 | 庭木の剪定に向く時期を知りたい | /service/garden | garden | 2 | 3 |
| /blog/gas-stove-safety-sensor-check | コラム | ガスコンロ 安全装置 確認 | Siセンサーコンロ、調理油過熱防止装置、立ち消え安全装置、ガスコンロ 製造年 | 古いガスコンロの安全装置を確かめる方法を知りたい | /service/kitchen-equipment | kitchen-equipment | 2 | 3 |
| /blog/gas-to-ecocute-switch-work | コラム | ガス給湯器 エコキュート 切り替え 工事 | ガス給湯器 エコキュート 交換、エコキュート 基礎 アンカーボルト、エコキュート 200V 電源工事、エコキュート 排水 配管 | ガス給湯器からエコキュートに替える工事の内容を知りたい | /service/ecocute | ecocute、water-heater | — | 3 |
| /blog/housing-equipment-ten-year-check | コラム | 住宅設備 10年 点検 | 給湯器 10年、エアコン 10年、ガスコンロ 10年、設計上の標準使用期間 | 築10年前後で点検したい住宅設備を知りたい | /service | water-heater、air-conditioner、kitchen-equipment | 1 | 3 |
| /blog/inner-window-subsidy-2026 | コラム | 内窓 補助金 2026 | 先進的窓リノベ2026事業、内窓 補助額、窓 断熱 補助金、みらいエコ住宅2026事業 | 内窓の設置に使える補助金の額と条件を知りたい | /area/yokohama | window、reform | — | 3 |
| /blog/inner-window-what-changes | コラム | 内窓 効果 | 内窓 結露、内窓 防音、内窓 寒さ対策 | 内窓を付けると何が変わるのかを知りたい | /service | window、reform | — | 3 |
| /blog/kyutou-shoene-2026-outline | コラム | 給湯省エネ2026事業 | 給湯省エネ事業 補助額、給湯省エネ事業 申請 条件、ハイブリッド給湯器 補助金 | 給湯省エネ2026事業の補助額と申請の条件を知りたい | /area/yokohama | ecocute、eco-one、ene-farm | — | 3 |
| /blog/mansion-reform-rules-check | コラム | マンション リフォーム 管理規約 確認 | マンション リフォーム 専有部分 共用部分、マンション リフォーム 届け出、マンション 内窓 | マンションのリフォームで先に確認することを知りたい | /service/reform | reform、window | 3 | 3 |
| /blog/mirai-eco-2026-reform-conditions | コラム | みらいエコ住宅2026 リフォーム 条件 | 給湯器 交換 補助金、断熱改修 補助金 2026 | みらいエコ住宅2026事業のリフォームの条件を知りたい | /area/yokohama | reform、water-heater | 3 | 3 |
| /blog/range-hood-deep-or-slim | コラム | レンジフード 深型 薄型 違い | レンジフード 交換 幕板、レンジフード 排気 向き、レンジフード 吊り戸棚、薄型レンジフード 掃除 | レンジフードの深型と薄型の違いを知りたい | /service/kitchen-equipment | kitchen-equipment | 2 | 3 |
| /blog/reform-asbestos-pre-survey | コラム | リフォーム 石綿 事前調査 | アスベスト 事前調査 リフォーム、石綿 事前調査 報告、石綿 事前調査 講習、設備工事 石綿 調査 | リフォームでの石綿の事前調査の決まりを知りたい | /service/demolition | demolition、reform | 1 | 3 |
| /blog/reform-demolition-how-far | コラム | リフォーム 解体 範囲 | 取れない壁 耐力壁、壁の中 配管 配線、間取り変更 壁 撤去、解体 設備工事 同じ会社 | リフォームの解体でどこまで壊すのかを知りたい | /service/demolition | demolition、reform | 1 | 3 |
| /blog/reform-priority-order | コラム | リフォーム 優先順位 | リフォーム どこから、リフォーム 順番、リフォーム まとめて工事 | リフォームの優先順位の付け方を知りたい | /service/reform | reform | 3 | 3 |
| /blog/reform-site-survey-preparation | コラム | リフォーム 現地調査 準備 | リフォーム 現地調査 前、リフォーム 図面 型番、リフォーム 打ち合わせ 準備 | リフォームの現地調査の前に用意しておくことを知りたい | /service/reform | reform | 3 | 3 |
| /blog/reform-subsidy-sagamihara | コラム | 相模原市 リフォーム 補助金 | 相模原市 外壁塗装 補助金、相模原市 屋根 葺き替え 補助金、相模原市 介護保険 住宅改修、相模原市 親と同居 リフォーム 補助 | 相模原市で、リフォームや外壁塗装に使える補助があるか、どの工事が対象で、いつまでに何をすればよいかを知りたい | /area/yokohama | reform、toilet、exterior-painting | 3 | 3 |
| /blog/roof-and-wall-painting-together | コラム | 屋根 外壁 塗装 同時 | 屋根塗装 外壁塗装 足場、外壁塗装 付帯部、雨どい 破風 塗装 | 屋根と外壁の塗装を同時にする利点を知りたい | /service/roof-painting | roof-painting、exterior-painting | 1 | 3 |
| /blog/roof-check-without-climbing | コラム | 屋根 点検 自分で | 屋根 点検 方法、屋根 傷み 見分け方、屋根 上らない 確認、スレート屋根 割れ | 屋根の状態を自分で安全に確かめる方法を知りたい | /service/roof-painting | roof-painting | 1 | 3 |
| /blog/roof-color-fading-urgent-or-not | コラム | 屋根 色あせ 塗装 必要 | 屋根 色あせ、スレート屋根 色あせ、屋根 訪問業者 塗装、屋根 点検 | 屋根の色あせは急いで塗装すべきかを知りたい | /service/roof-painting | roof-painting | 1 | 3 |
| /blog/roof-leak-not-fixed-by-painting | コラム | 雨漏り 屋根塗装 直らない | 雨漏り 原因 屋根、屋根 釘 浮き、スレート 割れ 補修、屋根 補修 塗装 順番 | 雨漏りが屋根の塗装で直るのかを知りたい | /service/roof-painting | roof-painting | 1 | 3 |
| /blog/roof-painting-before-solar-panels | コラム | 太陽光パネル 屋根塗装 順番 | 太陽光パネル 設置前 屋根塗装、太陽光 屋根塗装 足場、太陽光パネル 屋根材 | 太陽光パネルを載せる前に屋根を塗装すべきか知りたい | /service/roof-painting | roof-painting、solar | 1 | 3 |
| /blog/roof-painting-engiri-taspacer | コラム | 屋根塗装 縁切り タスペーサー | 縁切り 屋根、タスペーサー、スレート屋根 雨漏り 塗装、屋根塗装 見積書 | 屋根塗装の縁切りとは何か、なぜ必要かを知りたい | /service/roof-painting | roof-painting | 1 | 3 |
| /blog/roof-ridge-metal-nail-loose | コラム | 棟板金 釘 浮き | 棟板金 釘 打ち直し、棟板金 増し打ち、棟板金 サビ、棟 下地 木材 腐り | 屋根の棟の板金の釘の浮きを指摘されたときの判断を知りたい | /service/roof-painting | roof-painting | 1 | 3 |
| /blog/stove-and-range-hood-together | コラム | コンロ レンジフード 同時交換 | コンロ 換気扇 連動、レンジフード 交換 注意、ビルトインコンロ 交換 タイミング | コンロとレンジフードを同時に交換する利点を知りたい | /service/kitchen-equipment | kitchen-equipment | 2 | 3 |
| /blog/subsidy-who-applies-comparison | コラム | 住宅設備 補助金 誰が申請 | 給湯省エネ2026事業 登録事業者、先進的窓リノベ2026事業 申請、神奈川県 太陽光 蓄電池 補助金 本人申請、補助金 工事 着手 時期 | 住宅設備の補助金は誰が申請するのかを知りたい | /area/yokohama | ecocute、solar、storage-battery | — | 3 |
| /blog/toilet-care-insurance-yokohama | コラム | トイレ 介護保険 住宅改修 | 横浜市 介護保険 住宅改修 トイレ、トイレ 手すり 介護保険、和式 洋式 介護保険、介護保険 住宅改修 横浜市 事前申請 | トイレの手すりや洋式化に介護保険が使えるかと、横浜市での手順を知りたい | /service/toilet | toilet、reform | 1 | 3 |
| /blog/toilet-drain-position-check | コラム | トイレ 排水芯 | トイレ 交換 排水 位置、床排水 壁排水 見分け方、リフォーム用 便器 | トイレ交換の前に排水芯を確認する方法と合う便器の選び方を知りたい | /service/toilet | toilet、reform | 1 | 3 |
| /blog/toilet-floor-renewal-timing | コラム | トイレ交換 床 張り替え 同時 | トイレ 床 張り替え、便器 跡 床、トイレ 床材 選び方、トイレ 壁紙 同時 | トイレ交換と床の張り替えを同時にするべきか知りたい | /service/toilet | toilet、reform | 1 | 3 |
| /blog/toilet-tankless-water-pressure | コラム | タンクレストイレ 設置 条件 | タンクレストイレ 水圧、タンクレストイレ 手洗い器、タンクレストイレ 停電、トイレリフォーム | タンクレストイレが設置できる条件を知りたい | /service/toilet | toilet | 1 | 3 |
| /blog/toilet-types-three-kinds | コラム | 便器 種類 違い | 組み合わせ便器、一体型トイレ、タンクレストイレ、トイレ 選び方 | 便器の種類の違いを知りたい | /service/toilet | toilet | 1 | 3 |
| /blog/totsuka-ecocute-carry-in-route | コラム | エコキュート 搬入経路 | 戸塚区 エコキュート 搬入、エコキュート 基礎 重さ、エコキュート 階段 搬入 | 戸塚区の家にエコキュートを設置できるかどうかの確認点を知りたい | /area/totsuka | ecocute、eco-one | — | 3 |
| /blog/water-area-reform-together | コラム | 水まわり リフォーム まとめて | 水まわり リフォーム 同時、浴室 洗面所 リフォーム、トイレ 洗面所 床 張り替え、リフォーム 工事中 暮らし | 水まわりをまとめてリフォームする利点を知りたい | /service/reform | reform、toilet | 3 | 3 |
| /blog/water-heater-capacity-guide | コラム | 給湯器 号数 | 給湯器 20号 24号 違い、給湯器 号数 選び方、給湯器 能力 | 給湯器の号数の意味と自分の家に合う号数の選び方を知りたい | /service/water-heater | water-heater | 1 | 3 |
| /blog/water-heater-replacement-signs | コラム | 給湯器 交換時期 | 給湯器 故障 サイン、給湯器 寿命、給湯器 エラー | 給湯器の交換時期の目安と故障の前ぶれを知りたい | /service/water-heater | water-heater、eco-one | 1 | 3 |
| /blog/weed-control-sheet-and-gravel | コラム | 庭 雑草対策 防草シート 砂利 | 防草シート 敷き方、防草シート 重ね方、防草シート 砂利 理由、雑草対策 ウッドデッキ | 庭の雑草対策の方法を知りたい | /service/garden | garden | 2 | 3 |
| /blog/wood-deck-foundation-steps | コラム | ウッドデッキ 下地 | ウッドデッキ 束石、ウッドデッキ 防草シート、ウッドデッキ 施工 手順 | ウッドデッキを設置するときの下地づくりの手順と役割を知りたい | /service/garden | garden | 2 | 3 |
| /blog/yokohama-energy-point-program-2026 | コラム | 横浜グリーンエネルギーパートナーシップ ポイント還元 | 横浜市 太陽光 蓄電池 還元、横浜市 エコキュート 還元 条件、横浜市 エネファーム ポイント | 横浜市の太陽光・蓄電池のポイント還元事業の内容を知りたい | /area/yokohama | solar、storage-battery、ecocute | 1 | 3 |
| /blog/yokohama-insulation-renovation-support | コラム | 横浜市 断熱改修 補助 | 横浜市 既存住宅断熱改修補助制度、断熱リフォーム 補助金 横浜 | 横浜市の断熱改修の補助制度の対象を知りたい | /area/yokohama | reform | 3 | 3 |
| /blog/category/air-conditioner | コラムのカテゴリ | エアコン コラム |  | エアコンについての記事を、まとめて読みたい | /blog | air-conditioner | — | 4 |
| /blog/category/demolition（noindex） | コラムのカテゴリ | 解体 コラム |  | 解体についての記事を、まとめて読みたい | /blog | demolition | — | 2 |
| /blog/category/ecocute（noindex） | コラムのカテゴリ | エコキュート コラム |  | エコキュートについての記事を、まとめて読みたい | /blog | ecocute | — | 2 |
| /blog/category/ene-farm（noindex） | コラムのカテゴリ | エネファーム コラム |  | エネファームについての記事を、まとめて読みたい | /blog | ene-farm | — | 1 |
| /blog/category/exterior-painting | コラムのカテゴリ | 外壁塗装 コラム |  | 外壁塗装についての記事を、まとめて読みたい | /blog | exterior-painting | — | 11 |
| /blog/category/garden | コラムのカテゴリ | 造園 コラム |  | 造園についての記事を、まとめて読みたい | /blog | garden | — | 3 |
| /blog/category/housing-equipment | コラムのカテゴリ | その他の設備 コラム |  | その他の設備についての記事を、まとめて読みたい | /blog | — | — | 3 |
| /blog/category/kitchen | コラムのカテゴリ | キッチン コラム |  | キッチンについての記事を、まとめて読みたい | /blog | kitchen-equipment | — | 3 |
| /blog/category/range-hood（noindex） | コラムのカテゴリ | レンジフード コラム |  | レンジフードについての記事を、まとめて読みたい | /blog | kitchen-equipment | — | 2 |
| /blog/category/reform | コラムのカテゴリ | リフォーム コラム |  | リフォームについての記事を、まとめて読みたい | /blog | reform | — | 4 |
| /blog/category/roof-painting | コラムのカテゴリ | 屋根塗装 コラム |  | 屋根塗装についての記事を、まとめて読みたい | /blog | roof-painting | — | 7 |
| /blog/category/subsidy | コラムのカテゴリ | 補助金 コラム |  | 補助金についての記事を、まとめて読みたい | /blog | — | — | 5 |
| /blog/category/toilet | コラムのカテゴリ | トイレ コラム |  | トイレについての記事を、まとめて読みたい | /blog | toilet | — | 5 |
| /blog/category/totsuka（noindex） | コラムのカテゴリ | 戸塚区 コラム |  | 戸塚区についての記事を、まとめて読みたい | /blog | — | — | 1 |
| /blog/category/water-heater（noindex） | コラムのカテゴリ | 給湯器 コラム |  | 給湯器についての記事を、まとめて読みたい | /blog | water-heater | — | 2 |
| /blog/category/yokohama | コラムのカテゴリ | 横浜市 コラム |  | 横浜市についての記事を、まとめて読みたい | /blog | — | — | 3 |

### 取り合いを避けるために、譲った検索語

| ページ | 取りにいかない検索語 | 担当のページ |
| --- | --- | --- |
| / | 戸塚区 住宅設備 | /area/totsuka |
| / | 戸塚区 リフォーム | /service/reform |
| / | 戸塚区 給湯器交換 | https://www.yokoju-boiler.com/area/totsuka |
| / | 戸塚区 エアコン工事 | https://www.yokoju-aircon.com/area/totsuka |
| /subsidy/2027 | 給湯器 補助金 2027 | https://www.yokoju-boiler.com/subsidy/2027 |
| /subsidy/2027 | 給湯省エネ2027 | https://www.yokoju-boiler.com/subsidy/2027 |
| /subsidy/2027 | エコキュート 補助金 2027 | https://www.yokoju-boiler.com/subsidy/2027 |
| /subsidy/2027 | 太陽光 補助金 2027 横浜 | https://www.yokoju-solar.com/subsidy/2027 |
| /subsidy/2027 | 蓄電池 補助金 2027 横浜 | https://www.yokoju-solar.com/subsidy/2027 |
| /subsidy/2027 | 内窓 補助金 2026 | /blog/inner-window-subsidy-2026 |
| /subsidy/2027 | 横浜市 住宅設備 補助制度 | /area/yokohama |
| /area/sagamihara | 相模原市 給湯器交換 | https://www.yokoju-boiler.com/area/sagamihara |
| /area/sagamihara | 相模原市 太陽光 補助金 | https://www.yokoju-solar.com/subsidy/sagamihara |
| /area/sagamihara | 相模原市 リフォーム 補助金 | /blog/reform-subsidy-sagamihara |
| /area/sagamihara | 相模原市 外壁塗装 色 | /blog/exterior-color-rules-sagamihara |
| /area/totsuka | 戸塚区 リフォーム | /service/reform |
| /area/totsuka | 戸塚区 給湯器交換 | https://www.yokoju-boiler.com/area/totsuka |
| /area/totsuka | 戸塚区 エコキュート | https://www.yokoju-boiler.com/area/totsuka |
| /area/totsuka | 戸塚区 エアコン工事 | https://www.yokoju-aircon.com/area/totsuka |
| /area/totsuka | 戸塚区 外壁塗装 | /service/exterior-painting |
| /area/yokohama | 横浜市 給湯器交換 | https://www.yokoju-boiler.com/area/yokohama |
| /area/yokohama | 横浜市 外壁塗装 | /service/exterior-painting |
| /area/yokohama | 横浜市 エコキュート | https://www.yokoju-boiler.com/ecocute |
| /area/yokohama | 横浜市 外壁塗装 補助金 | /blog/exterior-painting-subsidy-yokohama |
| /area/yokohama | 横浜市 介護保険 住宅改修 トイレ | /blog/toilet-care-insurance-yokohama |
| /service/air-conditioner | 戸塚区 エアコン工事 | https://www.yokoju-aircon.com/area/totsuka |
| /service/air-conditioner | 戸塚区 エアコン取り付け | https://www.yokoju-aircon.com/area/totsuka |
| /service/air-conditioner | 横浜市 エアコン工事 | https://www.yokoju-aircon.com |
| /service/air-conditioner | 戸塚区 エアコン交換 | https://www.yokoju-aircon.com/home-aircon/replacement |
| /service/air-conditioner | エアコン 高所 工事 | https://www.yokoju-aircon.com/home-aircon/difficult-installation |
| /service/air-conditioner | 業務用エアコン 横浜 | https://www.yokoju-aircon.com/business-aircon |
| /service/air-conditioner | エアコン 化粧カバー | /blog/aircon-pipe-tape-or-cover |
| /service/eco-one | ECO ONE 設置 | https://www.yokoju-boiler.com/hybrid |
| /service/eco-one | ハイブリッド給湯器 横浜 | https://www.yokoju-boiler.com/hybrid |
| /service/eco-one | ECO ONE 補助金 | https://www.yokoju-boiler.com/subsidy/eco-one |
| /service/ecocute | 戸塚区 エコキュート | https://www.yokoju-boiler.com/area/totsuka |
| /service/ecocute | 横浜市 エコキュート | https://www.yokoju-boiler.com/ecocute |
| /service/ecocute | エコキュート 交換 | https://www.yokoju-boiler.com/ecocute |
| /service/ecocute | エコキュート 補助金 | https://www.yokoju-boiler.com/subsidy/ecocute |
| /service/ecocute | エコキュート 搬入経路 | /blog/totsuka-ecocute-carry-in-route |
| /service/ecocute | 給湯省エネ2026事業 | /blog/kyutou-shoene-2026-outline |
| /service/ene-farm | エネファーム 交換 | https://www.yokoju-boiler.com/ene-farm |
| /service/ene-farm | エネファーム 補助金 | https://www.yokoju-boiler.com/subsidy/ene-farm |
| /service/exterior-painting | 戸塚区 屋根塗装 | /service/roof-painting |
| /service/exterior-painting | 外壁塗装 3回塗り | /blog/exterior-painting-three-coats |
| /service/exterior-painting | 横浜市 外壁塗装 補助金 | /blog/exterior-painting-subsidy-yokohama |
| /service/exterior-painting | 横浜市 外壁塗装 色 決まり | /blog/exterior-color-rules-yokohama |
| /service/exterior-painting | 外壁塗装 訪問業者 指摘 | /blog/exterior-painting-door-to-door-warning |
| /service/other | 戸塚区 住宅設備工事 | /area/totsuka |
| /service/other | 内窓 設置 戸塚区 | /service/window |
| /service/reform | 戸塚区 浴室リフォーム | /service/reform/bathroom |
| /service/reform | 戸塚区 キッチンリフォーム | /service/reform/kitchen |
| /service/reform | 戸塚区 洗面台 交換 | /service/reform/washroom |
| /service/reform | 戸塚区 内装リフォーム | /service/reform/interior |
| /service/reform | 戸塚区 トイレリフォーム | /service/toilet |
| /service/reform | リフォーム 解体工事 | /service/demolition |
| /service/reform | リフォーム 補助金 2027 横浜 | /subsidy/2027 |
| /service/reform/bathroom | 浴室暖房乾燥機 交換 横浜 | /service/other |
| /service/reform/interior | 戸塚区 畳 張り替え | /service/tatami |
| /service/reform/interior | マンション リフォーム 管理規約 確認 | /blog/mansion-reform-rules-check |
| /service/reform/kitchen | ビルトインコンロ 交換 戸塚区 | /service/kitchen-equipment |
| /service/roof-painting | 戸塚区 外壁塗装 | /service/exterior-painting |
| /service/solar | 戸塚区 太陽光発電 | https://www.yokoju-solar.com |
| /service/solar | 横浜 太陽光発電 | https://www.yokoju-solar.com |
| /service/solar | 横浜市 太陽光発電 設置 | https://www.yokoju-solar.com |
| /service/solar | 横浜市 太陽光 補助金 | https://www.yokoju-solar.com/subsidy |
| /service/solar | 横浜 住宅用太陽光発電 | https://www.yokoju-solar.com/solar |
| /service/solar | 太陽光 屋根 方角 影 | https://www.yokoju-solar.com/solar |
| /service/solar | 太陽光 自家消費 売電 | https://www.yokoju-solar.com/solar |
| /service/solar | 横浜 パワコン 交換 | https://www.yokoju-solar.com/power-conditioner |
| /service/solar | 横浜 太陽光 点検 | https://www.yokoju-solar.com/power-conditioner |
| /service/solar | 太陽光パネル 屋根塗装 順番 | /blog/roof-painting-before-solar-panels |
| /service/storage-battery | 戸塚区 蓄電池 | https://www.yokoju-solar.com/battery |
| /service/storage-battery | 横浜 蓄電池 | https://www.yokoju-solar.com/battery |
| /service/storage-battery | 横浜市 蓄電池 設置 | https://www.yokoju-solar.com/battery |
| /service/storage-battery | 横浜市 蓄電池 補助金 | https://www.yokoju-solar.com/subsidy |
| /service/storage-battery | 家庭用蓄電池 全負荷 特定負荷 | https://www.yokoju-solar.com/battery |
| /service/storage-battery | 既設 太陽光 蓄電池 追加 | https://www.yokoju-solar.com/battery-retrofit |
| /service/storage-battery | 蓄電池 後付け 横浜 | https://www.yokoju-solar.com/battery-retrofit |
| /service/storage-battery | 横浜 太陽光 蓄電池 | https://www.yokoju-solar.com/solar-battery |
| /service/toilet | トイレ 排水芯 | /blog/toilet-drain-position-check |
| /service/toilet | トイレ 介護保険 住宅改修 | /blog/toilet-care-insurance-yokohama |
| /service/water-heater | 戸塚区 給湯器交換 | https://www.yokoju-boiler.com/area/totsuka |
| /service/water-heater | 横浜市 給湯器交換 | https://www.yokoju-boiler.com/area/yokohama |
| /service/water-heater | ガス給湯器 交換 | https://www.yokoju-boiler.com/gas-water-heater |
| /service/water-heater | エコジョーズ 交換 | https://www.yokoju-boiler.com/eco-jozu |
| /service/water-heater | 給湯器 補助金 | https://www.yokoju-boiler.com/subsidy |
| /service/water-heater | ヨコジュウ エコキュート | /service/ecocute |
| /service/water-heater | 横浜総合住設 エネファーム | /service/ene-farm |
| /service/water-heater | 給湯器 交換時期 | /blog/water-heater-replacement-signs |
| /service/water-heater | 給湯器 号数 | /blog/water-heater-capacity-guide |
| /service/window | 窓 補助金 2027 | /subsidy/2027 |
| /service/window | 内窓 補助金 2026 | /blog/inner-window-subsidy-2026 |

## ページごとの一覧

「本文のリンク」は、本文（ヘッダー・フッターを除く）からサイト内へ出しているリンクの行き先の数。「被リンク」は、ほかのページの本文からリンクされている数。

| URL | index | title（全角換算の字数） | description の字数 | h1 | h2 | 構造化データ | 本文のリンク | 被リンク | 画像（alt なし） | 本文の字数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| / | ○ | 横浜市のリフォーム・住宅設備工事なら横浜総合住設｜戸塚区（28） | 106.5 | 横浜市戸塚区の リフォーム・ 住宅設備工事 株式会社 横浜総合住設 | 11 | （共通のみ） | 46 | 139 | 63（0） | 6409 |
| /area | ○ | 対応エリア｜横浜市戸塚区を中心に神奈川・東京｜横浜総合住設（29） | 102 | 戸塚区を中心に、 横浜市全域・ 神奈川・ 東京へ。 | 6 | BreadcrumbList | 5 | 24 | 5（0） | 1341 |
| /area/sagamihara | ○ | 相模原市のリフォーム・住宅設備工事｜横浜総合住設（24） | 122 | 相模原市の リフォーム・ 住宅設備工事 | 13 | BreadcrumbList、FAQPage | 21 | 6 | 9（0） | 6523 |
| /area/totsuka | ○ | 横浜市戸塚区の住宅設備・リフォーム｜横浜総合住設（24） | 103 | 横浜市戸塚区の 住宅設備・ リフォーム | 11 | BreadcrumbList、FAQPage | 26 | 33 | 6（0） | 5455 |
| /area/yokohama | ○ | 横浜市の住宅設備工事｜対応エリアと市の支援制度｜横浜総合住設（30） | 115 | 横浜市の 住宅設備工事 | 10 | BreadcrumbList、FAQPage | 21 | 20 | 9（0） | 5744 |
| /blog | ○ | 住宅設備コラム｜交換時期・選び方・費用の考え方｜横浜総合住設（30） | 95 | 住宅設備コラム | 13 | BreadcrumbList、ItemList | 33 | 80 | 16（0） | 2142 |
| /blog/aircon-installation-pre-check | ○ | エアコン取り付けの事前確認。穴・コンセント・室外機・配管（28） | 93 | エアコン取り付けの 事前確認。 穴・ コンセント・ 室外機・ 配管 | 11 | BlogPosting、BreadcrumbList、FAQPage | 15 | 14 | 9（0） | 3657 |
| /blog/aircon-pipe-lagging-cover | ○ | 空調配管のラッキングとは。屋外の配管を守る金属のカバー（27） | 90 | 空調配管の ラッキングとは。 屋外の 配管を 守る 金属の カバー | 11 | BlogPosting、BreadcrumbList、FAQPage | 16 | 13 | 9（0） | 3723 |
| /blog/aircon-pipe-tape-or-cover | ○ | エアコンの配管、化粧テープと化粧カバーの違い｜横浜総合住設（29） | 86 | エアコンの 配管、 化粧テープと 化粧カバーの 違い | 11 | BlogPosting、BreadcrumbList、FAQPage | 14 | 7 | 9（0） | 2724 |
| /blog/aircon-work-refused-high-place | ○ | エアコン取替を高所だから断られたら。相談前に確かめること（28） | 90 | エアコン取替を 高所だから 断られたら。 相談前に 確かめる こと | 13 | BlogPosting、BreadcrumbList、FAQPage | 16 | 14 | 9（0） | 3765 |
| /blog/bathroom-heater-dryer-replacement | ○ | 浴室暖房乾燥機の交換目安、リンナイは10年。替える前の確認点（29） | 85 | 浴室暖房乾燥機の 交換目安、 リンナイは 10年。 替える 前の 確認点 | 13 | BlogPosting、BreadcrumbList、FAQPage | 17 | 9 | 9（0） | 3833 |
| /blog/builtin-stove-width-60-or-75 | ○ | ビルトインコンロの60cmと75cmの違い、幅を変えて替えられる条件（30） | 96 | ビルトインコンロの 60cmと 75cmの 違い、 幅を 変えて 替えられる 条件 | 11 | BlogPosting、BreadcrumbList、FAQPage | 12 | 9 | 7（0） | 3380 |
| /blog/category/air-conditioner | ○ | 「エアコン」のコラム一覧｜住宅設備コラム｜横浜総合住設（27） | 81.5 | 「エアコン」の コラム | 5 | BreadcrumbList、ItemList | 24 | 25 | 8（0） | 903 |
| /blog/category/demolition | noindex | 「解体」のコラム一覧｜住宅設備コラム｜横浜総合住設（25） | 82.5 | 「解体」の コラム | 3 | BreadcrumbList、ItemList | 22 | 23 | 6（0） | 639 |
| /blog/category/ecocute | noindex | 「エコキュート」のコラム一覧｜住宅設備コラム｜横浜総合住設（29） | 86.5 | 「エコキュート」の コラム | 3 | BreadcrumbList、ItemList | 22 | 23 | 6（0） | 676 |
| /blog/category/ene-farm | noindex | 「エネファーム」のコラム一覧｜住宅設備コラム｜横浜総合住設（29） | 79.5 | 「エネファーム」の コラム | 2 | BreadcrumbList、ItemList | 21 | 22 | 5（0） | 504 |
| /blog/category/exterior-painting | ○ | 「外壁塗装」のコラム一覧｜住宅設備コラム｜横浜総合住設（27） | 84 | 「外壁塗装」の コラム | 12 | BreadcrumbList、ItemList | 31 | 32 | 15（0） | 1922 |
| /blog/category/garden | ○ | 「造園」のコラム一覧｜住宅設備コラム｜横浜総合住設（25） | 82.5 | 「造園」の コラム | 4 | BreadcrumbList、ItemList | 23 | 24 | 7（0） | 758 |
| /blog/category/housing-equipment | ○ | 「その他の設備」のコラム一覧｜住宅設備コラム｜横浜総合住設（29） | 84.5 | 「その他の 設備」の コラム | 4 | BreadcrumbList、ItemList | 23 | 25 | 7（0） | 789 |
| /blog/category/kitchen | ○ | 「キッチン」のコラム一覧｜住宅設備コラム｜横浜総合住設（27） | 84 | 「キッチン」の コラム | 4 | BreadcrumbList、ItemList | 23 | 25 | 7（0） | 808 |
| /blog/category/range-hood | noindex | 「レンジフード」のコラム一覧｜住宅設備コラム｜横浜総合住設（29） | 86.5 | 「レンジフード」の コラム | 3 | BreadcrumbList、ItemList | 22 | 22 | 6（0） | 681 |
| /blog/category/reform | ○ | 「リフォーム」のコラム一覧｜住宅設備コラム｜横浜総合住設（28） | 80.5 | 「リフォーム」の コラム | 5 | BreadcrumbList、ItemList | 24 | 29 | 8（0） | 941 |
| /blog/category/roof-painting | ○ | 「屋根塗装」のコラム一覧｜住宅設備コラム｜横浜総合住設（27） | 84.5 | 「屋根塗装」の コラム | 8 | BreadcrumbList、ItemList | 27 | 28 | 11（0） | 1326 |
| /blog/category/subsidy | ○ | 「補助金」のコラム一覧｜住宅設備コラム｜横浜総合住設（26） | 83.5 | 「補助金」の コラム | 6 | BreadcrumbList、ItemList | 25 | 27 | 9（0） | 1085 |
| /blog/category/toilet | ○ | 「トイレ」のコラム一覧｜住宅設備コラム｜横浜総合住設（26） | 83.5 | 「トイレ」の コラム | 6 | BreadcrumbList、ItemList | 25 | 26 | 9（0） | 1070 |
| /blog/category/totsuka | noindex | 「戸塚区」のコラム一覧｜住宅設備コラム｜横浜総合住設（26） | 74.5 | 「戸塚区」の コラム | 2 | BreadcrumbList、ItemList | 21 | 22 | 5（0） | 505 |
| /blog/category/water-heater | noindex | 「給湯器」のコラム一覧｜住宅設備コラム｜横浜総合住設（26） | 83.5 | 「給湯器」の コラム | 3 | BreadcrumbList、ItemList | 22 | 24 | 6（0） | 633 |
| /blog/category/yokohama | ○ | 「横浜市」のコラム一覧｜住宅設備コラム｜横浜総合住設（26） | 74.5 | 「横浜市」の コラム | 4 | BreadcrumbList、ItemList | 23 | 24 | 7（0） | 801 |
| /blog/cupboard-installation-checkpoints | ○ | カップボード設置前の確認点。壁の下地・コンセント・天井と梁（29） | 88 | カップボード 設置前の 確認点。 壁の 下地・ コンセント・ 天井と 梁 | 11 | BlogPosting、BreadcrumbList、FAQPage | 15 | 8 | 9（0） | 3478 |
| /blog/ecocute-tank-capacity-choice | ○ | エコキュートの容量の選び方。家族の人数とお湯の使い方で決める（30） | 97 | エコキュートの 容量の 選び方。 家族の 人数と お湯の 使い方で 決める | 12 | BlogPosting、BreadcrumbList、FAQPage | 11 | 4 | 6（0） | 3921 |
| /blog/ecojozu-drain-water-yokohama | ○ | エコジョーズのドレン排水、横浜市ではどこへ流す？｜横浜総合住設（31） | 84 | エコジョーズの ドレン排水、 横浜市では どこへ 流す？ | 12 | BlogPosting、BreadcrumbList、FAQPage | 13 | 6 | 7（0） | 2888 |
| /blog/ene-farm-replacement-checkpoints | ○ | エネファームから給湯器に替える前に確認する4つのこと（25.5） | 81.5 | エネファームから 給湯器に 替える 前に 確認する 4つの こと | 10 | BlogPosting、BreadcrumbList、FAQPage | 11 | 6 | 8（0） | 2880 |
| /blog/exterior-accessory-parts-what | ○ | 外壁塗装の付帯部とは。破風・軒天・雨どいを足場があるうちに塗る理由（33） | 97 | 外壁塗装の 付帯部とは。 破風・ 軒天・ 雨どいを 足場が あるうちに 塗る 理由 | 11 | BlogPosting、BreadcrumbList、FAQPage | 13 | 5 | 8（0） | 3321 |
| /blog/exterior-color-rules-sagamihara | ○ | 相模原市で外壁の色に決まりのある36地区の一覧と、届出が要る建物（31） | 109.5 | 相模原市で 外壁の 色に 決まりの ある 36地区の 一覧と、 届出が 要る 建物 | 13 | BlogPosting、BreadcrumbList、FAQPage | 14 | 13 | 8（0） | 3756 |
| /blog/exterior-color-rules-yokohama | ○ | 外壁の色を変える前に。横浜市の建築協定・地区計画・風致地区の調べ方（33） | 103.5 | 外壁の 色を 変える 前に。 横浜市の 建築協定・ 地区計画・ 風致地区の 調べ方 | 12 | BlogPosting、BreadcrumbList、FAQPage | 15 | 9 | 8（0） | 3570 |
| /blog/exterior-paint-types-choice | ○ | 外壁塗装の塗料の種類と選び方、次の塗り替えをいつにしたいかで決める（33） | 86 | 外壁塗装の 塗料の 種類と 選び方、 次の 塗り替えを いつに したいかで 決める | 11 | BlogPosting、BreadcrumbList、FAQPage | 13 | 4 | 7（0） | 3258 |
| /blog/exterior-painting-door-to-door-warning | ○ | 訪問業者に外壁の傷みを指摘されたら。その場で決めずに確かめること（32） | 105 | 訪問業者に 外壁の 傷みを 指摘されたら。 その場で 決めずに 確かめる こと | 12 | BlogPosting、BreadcrumbList、FAQPage | 14 | 8 | 8（0） | 3494 |
| /blog/exterior-painting-estimate-reading | ○ | 外壁塗装の見積書の見方、「一式」が多いと比べにくい理由（27） | 95 | 外壁塗装の 見積書の 見方、 「一式」が 多いと 比べにくい理由 | 10 | BlogPosting、BreadcrumbList、FAQPage | 14 | 10 | 7（0） | 3352 |
| /blog/exterior-painting-subsidy-yokohama | ○ | 横浜市に外壁塗装の補助金はある？ 市・県・国の制度を確かめた結果（31.5） | 104 | 横浜市に 外壁塗装の 補助金は ある？ 市・ 県・ 国の 制度を 確かめた 結果 | 12 | BlogPosting、BreadcrumbList、FAQPage | 17 | 7 | 8（0） | 3423 |
| /blog/exterior-painting-three-coats | ○ | 外壁塗装の3回塗りとは？下塗り・中塗り・上塗りの役割（25.5） | 75.5 | 外壁塗装の 3回塗りとは？ 下塗り・ 中塗り・ 上塗りの 役割 | 12 | BlogPosting、BreadcrumbList、FAQPage | 13 | 10 | 8（0） | 2547 |
| /blog/exterior-sealing-replace-or-add | ○ | 外壁シーリングの打ち替えと増し打ちの違い、目地の傷みで選ぶ考え方（32） | 95 | 外壁シーリングの 打ち替えと 増し打ちの 違い、 目地の 傷みで 選ぶ 考え方 | 12 | BlogPosting、BreadcrumbList、FAQPage | 12 | 3 | 7（0） | 3338 |
| /blog/exterior-wall-chalking-check | ○ | 外壁を触ると白い粉、チョーキングの確かめ方と塗り替えの判断（29） | 89 | 外壁を 触ると 白い 粉、 チョーキングの 確かめ方と 塗り替えの 判断 | 12 | BlogPosting、BreadcrumbList、FAQPage | 13 | 4 | 7（0） | 3521 |
| /blog/exterior-wall-crack-repair-needed | ○ | 外壁のひび割れ補修は必要か。様子を見てよいひびと補修が要るひび（31） | 85 | 外壁の ひび割れ補修は 必要か。 様子を 見てよい ひびと 補修が 要る ひび | 11 | BlogPosting、BreadcrumbList、FAQPage | 14 | 4 | 7（0） | 3634 |
| /blog/garden-tree-pruning-season | ○ | 庭木の剪定時期はいつ？落葉樹は冬、常緑樹は春から初夏か秋（28） | 93 | 庭木の 剪定時期は いつ？ 落葉樹は 冬、 常緑樹は 春から 初夏か 秋 | 11 | BlogPosting、BreadcrumbList、FAQPage | 14 | 7 | 7（0） | 3313 |
| /blog/gas-stove-safety-sensor-check | ○ | ガスコンロの安全装置を確認する方法、2008年10月が境目（26） | 94 | ガスコンロの 安全装置を 確認する 方法、 2008年10月が 境目 | 12 | BlogPosting、BreadcrumbList、FAQPage | 13 | 8 | 7（0） | 3736 |
| /blog/gas-to-ecocute-switch-work | ○ | ガス給湯器からエコキュートへの切り替え工事で行う5つのこと（28.5） | 97 | ガス給湯器から エコキュートへの 切り替え工事で 行う 5つの こと | 13 | BlogPosting、BreadcrumbList、FAQPage | 11 | 5 | 7（0） | 3971 |
| /blog/housing-equipment-ten-year-check | ○ | 住宅設備の10年点検。給湯器・エアコン・コンロの見直し目安（28） | 95 | 住宅設備の 10年点検。 給湯器・ エアコン・ コンロの 見直し目安 | 12 | BlogPosting、BreadcrumbList、FAQPage | 15 | 15 | 8（0） | 3900 |
| /blog/inner-window-subsidy-2026 | ○ | 内窓の補助金2026、先進的窓リノベ2026事業の額と条件（25） | 82.5 | 内窓の 補助金2026、 先進的窓リノベ 2026事業の 額と 条件 | 12 | BlogPosting、BreadcrumbList、FAQPage | 12 | 10 | 6（0） | 4123 |
| /blog/inner-window-what-changes | ○ | 内窓の効果とは？結露・寒さ・音が変わる仕組みと付けられる窓（29） | 88 | 内窓の 効果とは？ 結露・ 寒さ・ 音が 変わる 仕組みと 付けられる 窓 | 12 | BlogPosting、BreadcrumbList、FAQPage | 12 | 10 | 6（0） | 3922 |
| /blog/kyutou-shoene-2026-outline | ○ | 給湯省エネ2026事業の補助額と、申請の前に知っておくこと（27） | 91 | 給湯省エネ 2026事業の 補助額と、 申請の 前に 知って おく こと | 13 | BlogPosting、BreadcrumbList、FAQPage | 13 | 10 | 8（0） | 3715 |
| /blog/mansion-reform-rules-check | ○ | マンションのリフォーム、管理規約で最初に確認する3つのこと（28.5） | 96.5 | マンションの リフォーム、 管理規約で 最初に 確認する 3つの こと | 10 | BlogPosting、BreadcrumbList、FAQPage | 16 | 15 | 9（0） | 3795 |
| /blog/mirai-eco-2026-reform-conditions | ○ | みらいエコ住宅2026のリフォーム条件、給湯器だけでは使えない理由（31） | 88 | みらいエコ住宅2026の リフォーム条件、 給湯器だけでは 使えない 理由 | 13 | BlogPosting、BreadcrumbList、FAQPage | 17 | 9 | 9（0） | 4580 |
| /blog/page/2 | noindex | 住宅設備コラム（2ページ目）｜横浜総合住設（20.5） | 65.5 | 住宅設備コラム 2 ページ目 | 13 | BreadcrumbList、ItemList | 33 | 2 | 16（0） | 2052 |
| /blog/page/3 | noindex | 住宅設備コラム（3ページ目）｜横浜総合住設（20.5） | 65.5 | 住宅設備コラム 3 ページ目 | 13 | BreadcrumbList、ItemList | 34 | 2 | 16（0） | 2059 |
| /blog/page/4 | noindex | 住宅設備コラム（4ページ目）｜横浜総合住設（20.5） | 65.5 | 住宅設備コラム 4 ページ目 | 13 | BreadcrumbList、ItemList | 33 | 2 | 16（0） | 2021 |
| /blog/page/5 | noindex | 住宅設備コラム（5ページ目）｜横浜総合住設（20.5） | 65.5 | 住宅設備コラム 5 ページ目 | 11 | BreadcrumbList、ItemList | 30 | 4 | 14（0） | 1617 |
| /blog/range-hood-deep-or-slim | ○ | レンジフードの深型と薄型の違い、替えるときに要る幕板と確認点（30） | 96 | レンジフードの 深型と 薄型の 違い、 替える ときに 要る 幕板と 確認点 | 10 | BlogPosting、BreadcrumbList、FAQPage | 13 | 5 | 7（0） | 3396 |
| /blog/reform-asbestos-pre-survey | ○ | リフォームでも石綿の事前調査は必要。報告が要る工事と調査する人（31） | 90 | リフォームでも 石綿の 事前調査は 必要。 報告が 要る 工事と 調査する 人 | 12 | BlogPosting、BreadcrumbList、FAQPage | 15 | 9 | 7（0） | 3342 |
| /blog/reform-demolition-how-far | ○ | リフォームの解体範囲はどこまでか。取れる壁と取れない壁の考え方（31） | 100 | リフォームの 解体範囲は どこまでか。 取れる 壁と 取れない 壁の 考え方 | 11 | BlogPosting、BreadcrumbList、FAQPage | 13 | 9 | 7（0） | 3265 |
| /blog/reform-priority-order | ○ | リフォームの優先順位はどう決める？急ぐ工事とあとでよい工事（29） | 103 | リフォームの 優先順位は どう 決める？ 急ぐ 工事と あとで よい 工事 | 11 | BlogPosting、BreadcrumbList、FAQPage | 15 | 16 | 8（0） | 4009 |
| /blog/reform-site-survey-preparation | ○ | リフォームの現地調査の準備、前に用意する希望のメモと家の書類（30） | 93 | リフォームの 現地調査の 準備、 前に 用意する 希望の メモと 家の 書類 | 12 | BlogPosting、BreadcrumbList、FAQPage | 13 | 14 | 8（0） | 3570 |
| /blog/reform-subsidy-sagamihara | ○ | 相模原市のリフォーム補助金を工事別に整理。外壁の塗り替えは対象外（32） | 110 | 相模原市の リフォーム補助金を 工事別に 整理。 外壁の 塗り替えは 対象外 | 13 | BlogPosting、BreadcrumbList、FAQPage | 18 | 17 | 10（0） | 4656 |
| /blog/roof-and-wall-painting-together | ○ | 屋根と外壁の塗装を同時にする利点と、足場を一度で済ませる考え方（31） | 87 | 屋根と 外壁の 塗装を 同時に する 利点と、 足場を 一度で 済ませる 考え方 | 11 | BlogPosting、BreadcrumbList、FAQPage | 12 | 15 | 7（0） | 3271 |
| /blog/roof-check-without-climbing | ○ | 屋根の点検を自分でするなら上らない。地上と窓から確かめる方法（30） | 92 | 屋根の 点検を 自分でするなら 上らない。 地上と 窓から 確かめる 方法 | 12 | BlogPosting、BreadcrumbList、FAQPage | 11 | 6 | 6（0） | 3659 |
| /blog/roof-color-fading-urgent-or-not | ○ | 屋根の色あせに塗装は必要か。メーカーの説明と急ぐべき傷み（28） | 102 | 屋根の 色あせに 塗装は 必要か。 メーカーの 説明と 急ぐべき傷み | 13 | BlogPosting、BreadcrumbList、FAQPage | 11 | 5 | 6（0） | 3977 |
| /blog/roof-leak-not-fixed-by-painting | ○ | 雨漏りは屋根塗装では直らない。塗る前に入り口を確かめる理由（29） | 92 | 雨漏りは 屋根塗装では 直らない。 塗る 前に 入り口を 確かめる 理由 | 13 | BlogPosting、BreadcrumbList、FAQPage | 12 | 5 | 6（0） | 3959 |
| /blog/roof-painting-before-solar-panels | ○ | 太陽光パネルと屋根塗装の順番、載せる前に塗るべきかの考え方（29） | 87 | 太陽光パネルと 屋根塗装の 順番、 載せる 前に 塗るべきかの 考え方 | 11 | BlogPosting、BreadcrumbList、FAQPage | 13 | 3 | 7（0） | 3260 |
| /blog/roof-painting-engiri-taspacer | ○ | 屋根塗装の縁切りとタスペーサー、スレートの重なり目をふさがない理由（33） | 93 | 屋根塗装の 縁切りと タスペーサー、 スレートの 重なり目を ふさがない 理由 | 12 | BlogPosting、BreadcrumbList、FAQPage | 12 | 5 | 6（0） | 3357 |
| /blog/roof-ridge-metal-nail-loose | ○ | 棟板金の釘の浮きを指摘されたら。打ち直しで済むかの見分け方（29） | 90 | 棟板金の 釘の 浮きを 指摘されたら。 打ち直しで 済むかの 見分け方 | 13 | BlogPosting、BreadcrumbList、FAQPage | 12 | 4 | 6（0） | 3739 |
| /blog/stove-and-range-hood-together | ○ | コンロとレンジフードの同時交換、連動機能と工事が一度で済む利点（31） | 101 | コンロと レンジフードの 同時交換、 連動機能と 工事が 一度で 済む利点 | 11 | BlogPosting、BreadcrumbList、FAQPage | 13 | 8 | 7（0） | 3404 |
| /blog/subsidy-who-applies-comparison | ○ | 住宅設備の補助金は誰が申請する？国・神奈川県・横浜市で違う決まり（32） | 102 | 住宅設備の 補助金は 誰が 申請する？ 国・ 神奈川県・ 横浜市で 違う 決まり | 11 | BlogPosting、BreadcrumbList、FAQPage | 13 | 9 | 7（0） | 4460 |
| /blog/toilet-care-insurance-yokohama | ○ | トイレの手すりや洋式化に介護保険は使える？ 横浜市での手順と戻る額（32.5） | 103.5 | トイレの 手すりや 洋式化に 介護保険は 使える？ 横浜市での 手順と 戻る 額 | 12 | BlogPosting、BreadcrumbList、FAQPage | 14 | 12 | 7（0） | 3581 |
| /blog/toilet-drain-position-check | ○ | トイレ交換の前に確かめる排水芯とは？合う便器の見分け方（27） | 78 | トイレ交換の 前に 確かめる 排水芯とは？ 合う 便器の 見分け方 | 12 | BlogPosting、BreadcrumbList、FAQPage | 12 | 7 | 7（0） | 2607 |
| /blog/toilet-floor-renewal-timing | ○ | トイレ交換と床の張り替えは同時に。便器の下は外したときだけ張れる（32） | 86 | トイレ交換と 床の 張り替えは 同時に。 便器の 下は 外した ときだけ 張れる | 11 | BlogPosting、BreadcrumbList、FAQPage | 12 | 8 | 7（0） | 3211 |
| /blog/toilet-tankless-water-pressure | ○ | タンクレストイレの設置条件、水圧と手洗い器と停電時の確認（28） | 98 | タンクレストイレの 設置条件、 水圧と 手洗い器と 停電時の 確認 | 12 | BlogPosting、BreadcrumbList、FAQPage | 14 | 6 | 6（0） | 3306 |
| /blog/toilet-types-three-kinds | ○ | 便器の種類の違い。組み合わせ・一体型・タンクレスの選び方（28） | 106 | 便器の 種類の 違い。 組み合わせ・ 一体型・ タンクレスの 選び方 | 12 | BlogPosting、BreadcrumbList、FAQPage | 13 | 6 | 6（0） | 3595 |
| /blog/totsuka-ecocute-carry-in-route | ○ | エコキュートの搬入経路。戸塚区の高低差のある家で確かめること（30） | 83 | エコキュートの 搬入経路。 戸塚区の 高低差の ある 家で 確かめる こと | 11 | BlogPosting、BreadcrumbList、FAQPage | 11 | 9 | 7（0） | 2870 |
| /blog/water-area-reform-together | ○ | 水まわりリフォームをまとめて行う利点と、分けたほうがよい場合（30） | 94 | 水まわりリフォームを まとめて 行う 利点と、 分けた ほうが よい 場合 | 11 | BlogPosting、BreadcrumbList、FAQPage | 14 | 15 | 9（0） | 3684 |
| /blog/water-heater-capacity-guide | ○ | 給湯器の号数とは？16号・20号・24号の違いと選び方｜横浜総合住設（31） | 79 | 給湯器の 号数とは？ 16号・ 20号・ 24号の 違いと 選び方 | 11 | BlogPosting、BreadcrumbList、FAQPage | 11 | 8 | 7（0） | 2627 |
| /blog/water-heater-replacement-signs | ○ | 給湯器の交換時期はいつ？故障の前に出る5つのサイン（24.5） | 85.5 | 給湯器の 交換時期は いつ？ 故障の 前に 出る 5つの サイン | 12 | BlogPosting、BreadcrumbList、FAQPage | 13 | 12 | 8（0） | 2770 |
| /blog/weed-control-sheet-and-gravel | ○ | 庭の雑草対策は光をさえぎること。防草シートと砂利の敷き方（28） | 93 | 庭の 雑草対策は 光を さえぎる こと。 防草シートと 砂利の 敷き方 | 12 | BlogPosting、BreadcrumbList、FAQPage | 13 | 7 | 7（0） | 3545 |
| /blog/wood-deck-foundation-steps | ○ | ウッドデッキは下地で決まる。整地・防草シート・束石の役割（28） | 76.5 | ウッドデッキは 下地で 決まる。 整地・ 防草シート・ 束石の 役割 | 10 | BlogPosting、BreadcrumbList、FAQPage | 12 | 7 | 7（0） | 2450 |
| /blog/yokohama-energy-point-program-2026 | ○ | 横浜グリーンエネルギーパートナーシップのポイント還元額と条件（30） | 107 | 横浜グリーンエネルギー パートナーシップの ポイント還元額と 条件 | 14 | BlogPosting、BreadcrumbList、FAQPage | 16 | 8 | 8（0） | 4604 |
| /blog/yokohama-insulation-renovation-support | ○ | 横浜市の断熱改修の補助、対象になる工事とならない工事（26） | 108 | 横浜市の 断熱改修の 補助、 対象に なる 工事とならない 工事 | 12 | BlogPosting、BreadcrumbList、FAQPage | 16 | 6 | 8（0） | 4594 |
| /business | ○ | 法人・工務店・ハウスメーカーの方へ｜設備工事の協力先（26） | 111 | 法人・ 工務店・ ハウスメーカーの 方へ | 6 | BreadcrumbList、FAQPage | 4 | 5 | 8（0） | 1961 |
| /company | ○ | 会社案内｜株式会社 横浜総合住設（15.5） | 98.5 | 会社案内 | 7 | BreadcrumbList | 23 | 59 | 9（0） | 2813 |
| /contact | ○ | お問い合わせ・無料見積もり｜横浜総合住設（20） | 112 | お問い合わせ・ 無料見積もり | 1 | BreadcrumbList | 3 | 139 | 4（0） | 1455 |
| /faq | ○ | よくある質問｜見積もり・対応エリア・補助金｜横浜総合住設（28） | 92 | よくある 質問 | 7 | BreadcrumbList、FAQPage | 25 | 23 | 4（0） | 2520 |
| /flow | ○ | 工事の流れ｜お問い合わせから完了まで｜横浜総合住設（25） | 96 | 工事の 流れ | 10 | BreadcrumbList | 4 | 15 | 20（0） | 1427 |
| /privacy | ○ | プライバシーポリシー｜横浜総合住設（17） | 88.5 | プライバシーポリシー | 11 | BreadcrumbList | 2 | 1 | 2（0） | 2071 |
| /service | ○ | 事業内容・サービス一覧｜住宅設備からリフォームまで（25） | 105.5 | 事業内容・ サービス一覧 | 6 | BreadcrumbList、ItemList | 23 | 28 | 26（0） | 2361 |
| /service/air-conditioner | ○ | エアコン取り付け・交換・修理｜横浜総合住設（21） | 103 | エアコン取り付け・ 交換・ 修理 | 13 | BreadcrumbList、FAQPage、Service | 23 | 25 | 19（0） | 6151 |
| /service/demolition | ○ | リフォームに伴う解体工事｜横浜市戸塚区｜横浜総合住設（26） | 101 | リフォームに 伴う解体工事 | 12 | BreadcrumbList、FAQPage、Service | 19 | 12 | 14（0） | 3334 |
| /service/eco-one | ○ | ECO ONE（エコワン）の設置・交換｜横浜総合住設（22.5） | 99 | ECO ONE （エコワン）・ ハイブリッド 給湯暖房の 設置 | 11 | BreadcrumbList、FAQPage、Service | 16 | 14 | 13（0） | 4586 |
| /service/ecocute | ○ | エコキュート交換・設置｜横浜総合住設（18） | 109 | エコキュート交換・ 設置 | 12 | BreadcrumbList、FAQPage、Service | 17 | 14 | 13（0） | 8074 |
| /service/ene-farm | ○ | エネファームから給湯器への交換・撤去｜横浜総合住設（25） | 109 | エネファームから 給湯器への 交換・ 撤去 | 12 | BreadcrumbList、FAQPage、Service | 16 | 10 | 14（0） | 5031 |
| /service/exterior-painting | ○ | 戸塚区の外壁塗装｜屋根塗装にも対応｜横浜総合住設（24） | 110 | 横浜市戸塚区の 外壁塗装 | 14 | BreadcrumbList、FAQPage、Service | 20 | 31 | 16（0） | 4974 |
| /service/garden | ○ | 戸塚区の造園・外構工事｜剪定・伐採・ウッドデッキ｜横浜総合住設（31） | 91 | 横浜市戸塚区の 造園・ 外構工事 | 12 | BreadcrumbList、FAQPage、Service | 18 | 13 | 17（0） | 3158 |
| /service/kitchen-equipment | ○ | 戸塚区のビルトインコンロ・レンジフード交換｜横浜総合住設（28） | 98 | 横浜市戸塚区の ビルトインコンロ・ レンジフード交換 | 11 | BreadcrumbList、FAQPage、Service | 19 | 17 | 15（0） | 3446 |
| /service/other | ○ | 浴室暖房乾燥機の交換・カップボード・水栓の工事｜横浜市戸塚区（30） | 117 | 横浜市戸塚区の 浴室暖房乾燥機の 交換・ カップボード・ 水栓の 工事 | 11 | BreadcrumbList、FAQPage、Service | 25 | 21 | 21（0） | 3712 |
| /service/reform | ○ | 戸塚区の住宅リフォーム｜キッチン・浴室・洗面・内装（25） | 92 | 横浜市戸塚区の 住宅リフォーム | 14 | BreadcrumbList、FAQPage、Service | 28 | 49 | 23（0） | 6723 |
| /service/reform/bathroom | ○ | 戸塚区の浴室リフォーム・ユニットバス交換｜日数とサイズ（27） | 93 | 横浜市戸塚区の 浴室リフォーム | 16 | BreadcrumbList、FAQPage、Service | 26 | 14 | 19（0） | 7543 |
| /service/reform/interior | ○ | 戸塚区の壁紙・床の張り替え｜内装リフォーム｜横浜総合住設（28） | 102 | 横浜市戸塚区の 壁紙・ 床の 張り替え | 14 | BreadcrumbList、FAQPage、Service | 20 | 9 | 15（0） | 5693 |
| /service/reform/kitchen | ○ | 戸塚区のキッチンリフォーム｜交換の日数・サイズ・高さ（26） | 98 | 横浜市戸塚区の キッチンリフォーム | 14 | BreadcrumbList、FAQPage、Service | 22 | 12 | 16（0） | 6045 |
| /service/reform/washroom | ○ | 戸塚区の洗面台の交換・洗面所リフォーム｜横浜総合住設（26） | 92 | 横浜市戸塚区の 洗面台の 交換・ 洗面所リフォーム | 14 | BreadcrumbList、FAQPage、Service | 21 | 10 | 16（0） | 4507 |
| /service/roof-painting | ○ | 戸塚区の屋根塗装・屋根の塗り替え｜横浜総合住設（23） | 103 | 横浜市戸塚区の 屋根塗装 | 14 | BreadcrumbList、FAQPage、Service | 19 | 28 | 17（0） | 5733 |
| /service/solar | ○ | 太陽光発電の設置工事｜横浜総合住設（17） | 95 | 太陽光発電の 設置工事 | 14 | BreadcrumbList、FAQPage、Service | 19 | 18 | 15（0） | 5944 |
| /service/storage-battery | ○ | 家庭用蓄電池の設置工事｜横浜総合住設（18） | 100 | 家庭用蓄電池の 設置工事 | 11 | BreadcrumbList、FAQPage、Service | 16 | 13 | 13（0） | 5384 |
| /service/tatami | ○ | 畳・襖の張り替え｜横浜市戸塚区・琉球畳への張り替えも（26） | 98 | 横浜市戸塚区の 畳・ 襖の 張り替え | 10 | BreadcrumbList、FAQPage、Service | 17 | 8 | 13（0） | 2679 |
| /service/toilet | ○ | 戸塚区のトイレ交換・トイレリフォーム｜横浜総合住設（25） | 84 | 横浜市戸塚区の トイレ交換・ トイレリフォーム | 13 | BreadcrumbList、FAQPage、Service | 20 | 20 | 15（0） | 5411 |
| /service/water-heater | ○ | 給湯器交換（ガス給湯器・エコジョーズ）｜横浜総合住設（26） | 108 | 給湯器交換 （ガス給湯器・ エコジョーズ） | 11 | BreadcrumbList、FAQPage、Service | 20 | 26 | 14（0） | 5710 |
| /service/window | ○ | 内窓の設置・窓の交換｜横浜市戸塚区の窓リフォーム｜横浜総合住設（31） | 93 | 横浜市戸塚区の 内窓の 設置・ 窓の 交換 | 12 | BreadcrumbList、FAQPage、Service | 17 | 16 | 12（0） | 4388 |
| /subsidy/2027 | ○ | 2027年度のリフォーム補助金｜先進的窓リノベ2027など国の予算案【横浜市】（35） | 106 | 横浜市の 住まいで 使う、 2027年度の リフォーム補助金 （国の 予算案） | 12 | Article、BreadcrumbList、FAQPage | 13 | 23 | 13（0） | 7855 |
| /works | ○ | 施工事例｜エアコン・浴室・畳・外壁塗装・ウッドデッキ（26） | 113 | 施工事例 | 5 | BreadcrumbList、ItemList | 31 | 94 | 27（0） | 2654 |
| /works/air-conditioning-pipe-lagging | ○ | 空調配管のラッキングカバー施工｜施工事例｜横浜総合住設（27） | 75 | 空調配管の ラッキングカバー施工 | 9 | Article、BreadcrumbList | 11 | 4 | 13（0） | 1284 |
| /works/aircon-ceiling-unit-replacement | ○ | 特殊な形のエアコンからの取り替え｜天井に付いた室内機を、壁掛けに｜施工事例（37） | 54 | 特殊な 形の エアコンからの 取り替え ── 天井に 付いた 室内機を、 壁掛けに | 7 | Article、BreadcrumbList | 11 | 13 | 9（0） | 1068 |
| /works/aircon-high-place-replacement | ○ | 他社で断られた、高所でのエアコン取替｜施工事例｜横浜総合住設（30） | 64 | 他社で 断られた、 高所での エアコン取替 | 8 | Article、BreadcrumbList | 11 | 7 | 8（0） | 1286 |
| /works/aircon-repair-refrigerant-pipes | ○ | エアコンの修理で確かめる、冷媒の配管とつなぎ目｜施工事例（28） | 80 | エアコンの 修理で 確かめる、 冷媒の 配管と つなぎ目 | 7 | Article、BreadcrumbList | 11 | 25 | 11（0） | 1552 |
| /works/aircon-replace-decorative-cover | ○ | エアコン取替工事｜配管を化粧テープ仕上げから化粧カバー仕上げへ｜施工事例（36） | 62 | エアコン取替工事 ── 配管を 化粧テープ仕上げから 化粧カバー仕上げへ | 8 | Article、BreadcrumbList | 11 | 6 | 12（0） | 1286 |
| /works/aircon-replace-two-units | ○ | エアコン取替工事（2台）── 室内機・室外機の入れ替え｜施工事例（31） | 66.5 | エアコン取替工事 （2台）── 室内機・ 室外機の 入れ替え | 8 | Article、BreadcrumbList | 11 | 3 | 16（0） | 1322 |
| /works/attic-wiring | ○ | 屋根裏に配線を通す工事｜施工事例｜横浜総合住設（23） | 83 | 屋根裏に 配線を 通す工事 | 6 | Article、BreadcrumbList | 9 | 7 | 7（0） | 1002 |
| /works/balcony-high-pressure-washing | ○ | マンションのベランダの高圧洗浄｜施工事例｜横浜総合住設（27） | 63 | マンションの ベランダの 高圧洗浄 | 7 | Article、BreadcrumbList | 10 | 15 | 9（0） | 1158 |
| /works/bathroom-heater-dryer-mitsubishi | ○ | 三菱電機の浴室暖房乾燥機への交換｜施工事例｜横浜総合住設（28） | 84 | 三菱電機の 浴室暖房乾燥機への 交換 | 8 | Article、BreadcrumbList | 13 | 14 | 12（0） | 1652 |
| /works/bathroom-heater-dryer-rinnai | ○ | リンナイの浴室暖房乾燥機の施工｜施工事例｜横浜総合住設（27） | 64 | リンナイの 浴室暖房乾燥機の 施工 | 9 | Article、BreadcrumbList | 13 | 9 | 14（0） | 1383 |
| /works/builtin-stove-gas-connection | ○ | ノーリツのビルトインコンロのガス接続｜施工事例｜横浜総合住設（30） | 84 | ノーリツの ビルトインコンロの ガス接続 | 7 | Article、BreadcrumbList | 10 | 6 | 11（0） | 1661 |
| /works/cupboard-installation | ○ | キッチンのカップボード設置｜施工前から完成まで｜施工事例（28） | 74 | キッチンの カップボード 設置 ── 施工前から 完成まで | 9 | Article、BreadcrumbList | 13 | 19 | 13（0） | 1442 |
| /works/exterior-roof-painting-process | ○ | 外壁塗装・屋根塗装｜施工の工程をご紹介｜施工事例｜横浜総合住設（31） | 74 | 外壁塗装・ 屋根塗装 ── 施工の 工程を ご紹介 | 8 | Article、BreadcrumbList | 11 | 22 | 9（0） | 1331 |
| /works/gas-aircon-replacement | ○ | ガスエアコンからの取り替え｜施工事例｜横浜総合住設（25） | 77 | ガスエアコンからの 取り替え | 8 | Article、BreadcrumbList | 11 | 13 | 10（0） | 1179 |
| /works/outdoor-standpipe-faucet | ○ | 屋外に立水栓を新しく取り付け｜施工事例｜横浜総合住設（26） | 72 | 屋外に 立水栓を 新しく 取り付け | 7 | Article、BreadcrumbList | 12 | 12 | 9（0） | 1305 |
| /works/reform-interior-demolition | ○ | リフォームに伴う内装の解体｜床と天井を外した室内｜施工事例（29） | 75 | リフォームに 伴う 内装の 解体 ── 床と 天井を 外した 室内 | 7 | Article、BreadcrumbList | 11 | 4 | 11（0） | 1540 |
| /works/service/air-conditioner | ○ | エアコンの施工事例（7件）｜横浜総合住設（19.5） | 126 | エアコンの 施工事例 | 10 | BreadcrumbList、ItemList | 15 | 11 | 10（0） | 1276 |
| /works/service/other | ○ | その他の設備工事の施工事例（4件）｜横浜総合住設（23.5） | 119 | その他の 設備工事の 施工事例 | 7 | BreadcrumbList、ItemList | 11 | 6 | 7（0） | 999 |
| /works/service/reform | ○ | 住宅リフォームの施工事例（3件）｜横浜総合住設（22.5） | 110 | 住宅リフォームの 施工事例 | 6 | BreadcrumbList、ItemList | 11 | 5 | 6（0） | 959 |
| /works/solar-power-conditioner-switchboard | ○ | 太陽光発電のパワーコンディショナと切り替えの盤の取り付け｜施工事例（33） | 84 | 太陽光発電の パワーコンディショナと 切り替えの 盤の 取り付け | 7 | Article、BreadcrumbList | 8 | 17 | 12（0） | 1622 |
| /works/tatami-ryukyu-replacement | ○ | 縁のある畳から、琉球畳への張り替え｜施工事例｜横浜総合住設（29） | 63 | 縁の ある 畳から、 琉球畳への 張り替え | 7 | Article、BreadcrumbList | 11 | 4 | 9（0） | 1121 |
| /works/toilet-flush-valve-replacement | ○ | 横浜市戸塚区｜トイレのタンクの排水弁の交換｜施工事例（26） | 62 | 横浜市戸塚区 トイレの タンクの 排水弁の 交換 | 7 | Article、BreadcrumbList | 11 | 17 | 11（0） | 1477 |
| /works/unit-bath-reform | ○ | ユニットバスリフォーム｜壁と天井を外し、新しい浴槽を据えるまで｜施工事例（36） | 82 | ユニットバス リフォーム ── 壁と 天井を 外し、 新しい 浴槽を 据えるまで | 7 | Article、BreadcrumbList | 12 | 16 | 8（0） | 1250 |
| /works/washroom-creation | ○ | 洗面所をつくる工事｜木のカウンターと角形の洗面ボウル｜施工事例（31） | 72 | 洗面所を つくる 工事 ── 木の カウンターと 角形の 洗面ボウル | 7 | Article、BreadcrumbList | 12 | 16 | 8（0） | 1242 |
| /works/water-heater-flue-replacement | ○ | 煙突（排気筒）付きの給湯器の交換｜施工事例｜横浜総合住設（28） | 83 | 煙突 （排気筒） 付きの 給湯器の 交換 | 6 | Article、BreadcrumbList | 10 | 7 | 7（0） | 1048 |
| /works/wood-deck-installation | ○ | ウッドデッキの設置｜整地から完成まで｜施工事例｜横浜総合住設（30） | 67 | ウッドデッキの 設置 ── 整地から 完成まで | 9 | Article、BreadcrumbList | 10 | 6 | 12（0） | 1326 |

全ページ共通の構造化データ：Organization（法人）、HomeAndConstructionBusiness（戸塚オフィス）、WebSite。

## コラムのクラスター（カテゴリごとの本数）

「題材」は、すぐに書ける形で決めてあるもの（`lib/blog-generator/topics.ts`）。「候補」は、検索意図だけを洗い出してあるもの（`lib/blog-generator/backlog.ts`）。
給湯器の題材と候補は給湯器専門サイト（https://www.yokoju-boiler.com）、太陽光発電・蓄電池の題材と候補は太陽光発電・蓄電池の専門サイト（https://www.yokoju-solar.com。2026-12-21 から横浜市）、エアコンの題材と候補はエアコン専門サイト（https://www.yokoju-aircon.com）の自動投稿が書くので、ここでは数えていません（`data/specialty.ts`）。

| カテゴリ | 親ページ | 公開済み | 題材（未公開） | 候補 | 合計 |
| --- | --- | --- | --- | --- | --- |
| 給湯器 | /service/water-heater | 2 | 0 | 0 | 2 |
| エコキュート | /service/ecocute | 2 | 0 | 0 | 2 |
| エネファーム | /service/ene-farm | 1 | 0 | 0 | 1 |
| ECO ONE | /service/eco-one | 0 | 0 | 0 | 0 |
| エアコン | /service/air-conditioner | 4 | 0 | 0 | 4 |
| トイレ | /service/toilet | 5 | 2 | 24 | 31 |
| キッチン | /service/kitchen-equipment | 3 | 1 | 14 | 18 |
| レンジフード | /service/kitchen-equipment | 2 | 0 | 11 | 13 |
| 外壁塗装 | /service/exterior-painting | 11 | 3 | 21 | 35 |
| 屋根塗装 | /service/roof-painting | 7 | 4 | 20 | 31 |
| 太陽光 | /service/solar | 0 | 0 | 0 | 0 |
| 蓄電池 | /service/storage-battery | 0 | 0 | 0 | 0 |
| リフォーム | /service/reform | 4 | 1 | 14 | 19 |
| 解体 | /service/demolition | 2 | 0 | 13 | 15 |
| 造園 | /service/garden | 3 | 3 | 24 | 30 |
| その他の設備 | /service | 3 | 1 | 21 | 25 |
| 補助金 | /area/yokohama | 5 | 0 | 7 | 12 |
| 横浜市 | /area/yokohama | 3 | 0 | 8 | 11 |
| 戸塚区 | /area/totsuka | 1 | 0 | 6 | 7 |

## これから書くコラムの順番

自動投稿が題材を選ぶ順番です（優先度 → 記事の少ないカテゴリ → 題材の並び）。公開済みの記事に見直す理由があるときは、
およそ3割の日が見直しに回るので、日付は前後します。

| 順 | 優先度 | カテゴリ | 主キーワード | 題名の方向 | 親ページ |
| --- | --- | --- | --- | --- | --- |
| 1 | P0 | 造園 | 庭 手入れ まとめて 依頼 | 庭の手入れをまとめて頼むとき。剪定・伐採・雑草の対策を一度に伝えるコツ | /service/garden |
| 2 | P0 | トイレ | トイレ 交換 見積もり 準備 | トイレ交換の見積もりの前に確かめること。型番・排水・コンセント・床 | /service/toilet |
| 3 | P0 | 屋根塗装 | 屋根材 割れ 補修 方法 | スレート屋根の割れの直し方。差し替え・接着と、塗り替えの前に直す理由 | /service/roof-painting |
| 4 | P0 | 外壁塗装 | 外壁塗装 現地調査 見るところ | 外壁塗装の現地調査で見るところ。当日までに用意しておくと話が早いもの | /service/exterior-painting |
| 5 | P0 | 外壁塗装 | 外壁塗装 工事中 生活 | 外壁塗装の工事中の暮らし。窓・洗濯物・車・ご近所で気をつけること | /service/exterior-painting |
| 6 | P0 | 外壁塗装 | 外壁 コケ 北側 原因 | 外壁の北側にコケが出る理由。洗って落とす前と、塗り替えの前に確かめること | /service/exterior-painting |
| 7 | P1 | キッチン | ガスコンロ IH 変更 工事 | ガスコンロからIHへの変更。必要な電気の工事と、替える前に確かめること | /service/kitchen-equipment |
| 8 | P1 | その他の設備 | 内窓 マンション 設置 | マンションに内窓は付けられる？ 管理規約と、窓のまわりで確かめること | /service |
| 9 | P1 | 造園 | 庭木 剪定 伐採 違い | 庭木の剪定と伐採の違い。どちらを頼むかの考え方 | /service/garden |
| 10 | P1 | リフォーム | 浴室 寒い 対策 | 浴室が寒いときの対策。窓・暖房・浴室の入れ替えで変わること | /service/reform |
| 11 | P1 | 造園 | 庭木 高木 剪定 自分で 危険 | 高い庭木の剪定は自分でやってよいか。脚立の作業で気をつけることと頼む目安 | /service/garden |
| 12 | P1 | トイレ | トイレ 壁排水 交換 | 壁排水のトイレを交換するとき。床排水との見分け方と、便器の選び方 | /service/toilet |
| 13 | P1 | 屋根塗装 | 金属屋根 サビ 塗装 | 金属屋根のサビと塗り替え。サビを落としてから塗る理由 | /service/roof-painting |
| 14 | P1 | 屋根塗装 | 陶器瓦 塗装 不要 理由 | 陶器瓦に塗装がいらない理由と、塗り替えが必要なセメント瓦 | /service/roof-painting |
| 15 | P1 | 屋根塗装 | 屋根塗装 工程 順番 | 屋根塗装の工程の順番。足場から上塗りまで、それぞれの役割 | /service/roof-painting |

