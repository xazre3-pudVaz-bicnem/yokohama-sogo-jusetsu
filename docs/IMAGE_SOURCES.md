# 画像の出典と、AI で作ったイラストの記録

最後に直した日：2026-12-21。

## 1. 写真

- 当社の現場の写真（`works/`）… 公式 Instagram の投稿と、会社から LINE で受け取った写真。「当社施工」と添える。
  2026-10-20 に受け取ったアルバム「工事写真」15枚（代表の説明つき）は、`assets/line/2026-10-20/` に置き、`scripts/prepare-images.mjs` の
  `ALBUM_2026_10_20` で書き出す。お客様の持ち物・窓の外の街並み・人の手や映り込みが写った部分は切り落とした。どの写真がどの事例かは `data/works.ts`。
  2026-12-07 に受け取ったアルバムは、下の 1'。2026-12-14 に受け取ったアルバムは、下の 1''。2026-12-18 に受け取ったアルバムは、下の 1'''。2026-12-25 に受け取った写真は、下の 1''''。
- イメージ写真（`photos/`）… 依頼者が用意した生成画像と、Codex の画像生成で作った写真（`photos/window-inner`。下の 2'）。
  「写真はイメージです」と添え、施工事例のように見せない。
- 出典の表示が必要な写真（`area/`）… `data/company.ts` の `photoCredits`（横浜市オープンデータなど）。
  2026-12-27 に `area/sagamihara-park`（相模原麻溝公園のグリーンタワーから見た県立相模原公園。Y Sekiai・CC BY-SA 4.0。左端のガラスの映り込みを切り落とした）を足した。元の画像は `assets/stock/sagamihara-park-from-green-tower.jpg`。
- 元の画像は `assets/`（Git に入れない）。`npm run images:prepare`（`scripts/prepare-images.mjs`）で `public/images/` に書き出す。

## 1'. 2026-12-07 に受け取った LINE のアルバム（`works/` の 18 枚）

- 出どころ：会社（代表）の LINE アルバム。2026-12-07 に、依頼者（織田さん）が「全部 public に入れた」と転送してきたもの
  （アルバム 20、写真の元のファイル名は `LINE_ALBUM_<アルバムの名前>_261207_<番号>.jpg`）。
- 受け取ったときは `public/` に置かれていた（そのままでは、撮影データつきの元の写真が公開される）。`assets/line/2026-12-07/<アルバム>/NN.jpg` に移し、
  元のファイル名との対応は同じフォルダの `index.json` に残した。元の写真は Git に入れない。
- 書き出し：`scripts/prepare-images.mjs` の `ALBUM_2026_12_07`。sharp で向きを直してから、切り出し・ぼかし・縮小をして WebP にする。撮影データ（位置など）は残らない。
- 分担：エアコンの工事のアルバムはエアコン専門サイト、給湯器・エコキュートの工事のアルバムは給湯器専門サイトが使う（このサイトの事例にしない）。
  このサイトで使うのは、下の4つのアルバムだけ。「カップボード完成まで」（`cupboard-again`）と「工事写真」（`koji-shashin-again`）は、
  このサイトがすでに使っている写真（`assets/line/cupboard-*.jpg`・`assets/line/2026-10-20/`）と同じなので、書き出していない。
- アルバムの名前にある日付（R8＝令和8年＝2026年）は、施工時期（年と月）として事例に書いた。施工地域・建物の種類・お客様・作業の時間と人数は分からないので書かない。

| アルバム（`assets/line/2026-12-07/`） | 事例 | 使った写真（書き出した名前） | 切り落とした・ぼかしたもの | 使わなかった写真と理由 |
| --- | --- | --- | --- | --- |
| `2026-10-08-gas-connection`（R8.10.08ガス接続工事） | `/works/builtin-stove-gas-connection` | 01 `stove-gas-connection-kitchen`／04 `stove-gas-connection-inlet`（上下が逆さに写っていたので 180° 回し、入口のまわりを 4:3 で切り出し）／02 `stove-gas-connection-cabinet`／03 `stove-gas-connection-pipe`／08 `stove-gas-connection-nameplate`（銘板だけを切り出し） | 08 の製造番号の行と QR コードをぼかした | 05・06（ガスの入口に付いた金具。何の金具か写真だけでは言えない）、07（ななめから撮った、ぶれた写真） |
| `2026-10-30-outdoor-faucet-new`（R8.10.30屋外新規水栓取付工事） | `/works/outdoor-standpipe-faucet` | 02 `outdoor-faucet-before-wall`／08 `outdoor-faucet-after-front`／07 `outdoor-faucet-after-side` | 02・07・08 の右のお客様の物（ほうき）、07 の飲み物の容器と左下の植木 | 01・09・10（通路の全体。ご近所の家と、お客様のタイヤ・段ボール・植木が写り、切り落とすと何も残らない）、03（既設のエコキュート。奥にご近所の家）、04（お客様の物）、05・06（エコキュートの下の配管。何をしたかが写真だけでは言えない） |
| `demolition`（解体工事。日付なし） | `/works/reform-interior-demolition` | 01 `interior-demolition-overview`／02 `interior-demolition-water-area`／03 `interior-demolition-room-floor`／04 `interior-demolition-hallway`／06 `interior-demolition-ceiling-wiring` | 01 の窓の外が見える2か所（向かいの建物・窓ガラスに貼った紙）をぼかした（事例のページに注記） | 05（06 と同じ天井の電線を寄って撮ったもの） |
| `2026-11-09-hd-aircon-replacement` の 01〜05（R8.11.09 HD AC取替工事） | `/works/bathroom-heater-dryer-mitsubishi` | 01 `bath-dryer-mitsubishi-before-unit`／03 `bath-dryer-mitsubishi-after-unit`／02 `bath-dryer-mitsubishi-opening`／04 `bath-dryer-mitsubishi-attic-duct`／05 `bath-dryer-mitsubishi-remote` | 01・03 の窓の外（車・隣の壁）とドアの枠、02 の下の窓（シート越し）、05 のドアの向こうの浴室 | 06〜09（エアコン。エアコン専門サイトの担当） |

- 当社の写真に差し替えた区画：ビルトインコンロ・レンジフードのページ（`/service/kitchen-equipment`）の「対応工事」の写真
  （イメージ写真 `photos/kitchen-open` → `works/stove-gas-connection-kitchen`。説明に「横浜総合住設の施工」）。
  冒頭の写真は、コンロとレンジフードの両方が写る当社の写真が無いので、イメージ写真のまま。

## 1''. 2026-12-14 に受け取った LINE のアルバム（`works/` の 2 枚）

- 出どころ：会社の LINE アルバム3つ（「R8.12.10 新築ユコア」「R8.12.11 電温→エコキュート」「R8.12.12エコキュート2台同時取替」。43 枚）。
  2026-12-14 に、依頼者（織田さん）が「public に写真追加した」と転送してきたもの。受け取ったときは `public/` に置かれていたので、
  `assets/line/2026-12-14/<アルバム>/NN.jpg` に移し、元のファイル名との対応は同じフォルダの `index.json` に残した。元の写真は Git に入れない。
- 分担：3つとも給湯器の工事なので、施工事例は給湯器専門サイトが載せる（このサイトの事例にしない）。このサイトでは、エコキュートのページ
  （`/service/ecocute`）の写真（生成したイメージ）を、当社の現場の写真に替えるのにだけ使った。
- 書き出し：`scripts/prepare-images.mjs` の `ALBUM_2026_12_14`（向きを直し、切り出して WebP。撮影データは残らない）。

| アルバム（`assets/line/2026-12-14/`） | 使った写真（書き出した名前） | 使った区画 | 切り落としたもの |
| --- | --- | --- | --- |
| `2026-12-11-electric-to-ecocute`（R8.12.11 電温→エコキュート） | 15 `ecocute-from-electric-heater-after`（4:5） | エコキュートのページの冒頭（「当社施工」と添える） | 右の通路のお客様の物とご近所の家（貯湯ユニットの右の側面が少し切れる位置で止めた）、下のヒートポンプユニットの前の地面 |
| 同上 | 01 `ecocute-from-electric-heater-before`（4:5） | エコキュートのページの「対応工事」（説明に「横浜総合住設の現場」） | 右のご近所の家・灯油の容器、下の地面に置かれた白い部材 |

- 写真は1枚ずつ大きく開いて、人・お客様の持ち物・ご近所の家・表札・車のナンバー・書類を確かめ、書き出した結果も目で確かめた（2026-12-14）。
- お客様の掲載の了承は得ている（2026-12-14 に依頼者（織田さん）から、この現場の施工事例の写真について「了承得てる」。`docs/TODO.md` の D-4）。

## 1'''. 2026-12-18 に受け取った LINE のアルバム（`works/` の 5 枚）

- 出どころ：会社の LINE アルバム「施工写真」（51 枚。5つの現場の写真が1つのアルバムに入っていた）と、現場ごとの LINE のノートの題名（画面の写真）。
  2026-12-18 に、依頼者（織田さん）が「写真 public に入れた」と転送してきたもの。受け取ったときは `public/` に置かれていたので、
  ノートの写真の枚数と並びで現場ごとに分け、`assets/line/2026-12-18/<現場>/NN.jpg` に移した。元のファイル名（`LINE_ALBUM_施工写真_261218_<番号>.jpg`）と
  ノートの題名（お客様の名前・町名・番地は除いた）との対応は、同じフォルダの `index.json` に残した。元の写真は Git に入れない。撮影データ（位置など）は付いていなかった。
- 分担：エアコン2台の入れ替えはエアコン専門サイト、エコキュートと TES の交換は給湯器専門サイトが使う（このサイトの事例にしない）。
  相模原のエコキュートの現地調査（12枚）は、工事の写真ではないので、施工事例には使わない。このサイトで使うのは、トイレの排水弁の交換だけ。
- 書き出し：`scripts/prepare-images.mjs` の `ALBUM_2026_12_18`（向きを直し、切り出して WebP）。

| 現場（`assets/line/2026-12-18/`） | 事例 | 使った写真（書き出した名前） | 切り落としたもの | 使わなかった写真と理由 |
| --- | --- | --- | --- | --- |
| `2026-12-16-toilet-flush-valve`（2026/12/16 トイレ排水弁取替・横浜市戸塚区） | `/works/toilet-flush-valve-replacement` | 02 `toilet-flush-valve-before-tank`（表紙）／01 `toilet-flush-valve-before-inside`／03 `toilet-flush-valve-before-parts`／04 `toilet-flush-valve-work-front`／06 `toilet-flush-valve-work-side` | 02・04・06 の下の床に敷いた黄色い養生マット（英字の柄）と布の袋、04 のタンクの表のラベル | 05（タンクの中の部品を寄って撮ったもの。交換する前の部品か、新しい部品かが写真だけでは言えない）、07（養生マットの上の、袋に入ったゴムの部品） |

- 写真は1枚ずつ大きく開いて、人・お客様の持ち物・ご近所の家・表札・車のナンバー・書類を確かめ、書き出した結果も目で確かめた（2026-12-18）。
- お客様の掲載の了承は得ている（2026-12-21 に依頼者（織田さん）から「了承もらってる」。`docs/TODO.md` の D-8）。

## 1''''. 2026-12-25 に受け取った写真（`works/solar-*` 6枚・`works/aircon-repair-*` 5枚）

- 出どころ：依頼者（織田さん）が `public/` に入れた36枚（太陽光発電の工事20枚・LINE アルバム「エアコン修理」16枚）。`assets/line/2026-12-25/` に移し、
  元のファイル名との対応は同じフォルダの `index.json` に残した。元の写真は Git に入れない。書き出しは `scripts/prepare-images.mjs` の `ALBUM_2026_12_25`。
- 切り落とした・ぼかしたもの：屋根の写真のご近所の家と街並み、室内の家具と置いてある物、銘板（324）の製造番号と二次元コード。
- 使わなかった写真：太陽光 304・305（製造番号と二次元コード）、306〜309・312・313・315・318・320・323（ほかの写真と重なる、または室内の物やご近所の家が写る）、
  311・319（家具の転倒防止の棒）。エアコン 01・13（エアコン専門サイトだけで使う）、03・04・06（お部屋の中と窓の外）、05（画面の写し）、07・08・10（銘板の製造番号）、12・14（写っている物が言い切れない）。
- 同じ写真を、太陽光専門サイト・エアコン専門サイト・給湯器専門サイト・葛飾給湯サービス・SOLAR SHIFT でも使う（2026-12-25 の依頼者の指示。葛飾給湯サービスと SOLAR SHIFT には社名を出さない）。

## 2. AI で作ったイラスト（`public/images/ai/`）

2026-10-16 に、依頼者の「Codex の画像生成機能で、もっとデザインをおしゃれに、わかりやすく」という依頼で作りました。

- 作り方：Codex（ChatGPT のアカウント・組み込みの画像生成）。Codex CLI の `exec` を、読み取り専用の砂場・空の作業フォルダで動かし、1回に1枚だけ作らせる。
  最初の1枚（エアコン）で絵柄を決め、残りはそれを参照画像として渡して、絵柄・線の太さ・配色をそろえた。
- 書き出し：白い地を透明にして（外周からつながる白だけ。器の中の白は残す）余白を詰め、WebP にする（`scripts/prepare-images.mjs` の 4'）。
  元の PNG は `assets/ai/`（Git に入れない）。
- 使ってよいもの：工事・設備・作業の様子を、記号のように簡単にした絵。製品は特定のメーカーの機種に見えない形にする。
- 作らないもの：文字・数字・ロゴの入った絵、金額や順位の入った絵、当社の施工事例・スタッフ・お客様・事務所の写真に見える絵。

### 共通のプロンプト（主題だけを入れ替えた）

```text
Flat vector spot illustration for a friendly, stylish Japanese home-services company website (house equipment, renovation, exterior painting, garden).
Style: clean modern flat illustration, slight 3/4 (isometric-lite) view, soft rounded shapes, consistent medium-thin dark-navy outlines, flat colour fills, a very subtle soft shadow under the main object. Simple and readable even when shown small (about 80px wide): bold shapes, not too many tiny details.
Colour palette — use ONLY these colours: dark navy #0f2f73, royal blue #0d57e6, light blue #8bb4ff, pale blue #e3edff, sky blue #45b4ff, warm yellow #ffbd3d, cream #fdf7e3, white #ffffff. Include one or two small warm-yellow accents (a light, a sparkle, a small sun or a highlight) so the picture feels warm.

Subject: （下の表の「主題」）

Composition: the subject centred, occupying about 75% of a square 1:1 canvas, with comfortable empty margin on all sides.

Background: plain pure white #ffffff, completely empty — no floor plane, no frame, no circle or blob behind the subject.
Absolutely no text, letters, numbers, logos, brand marks, signage or price tags. Equipment must look generic and simplified, not like any real manufacturer's product. Not a realistic photo.
```

### 一覧

| ファイル | 使う場所 | 主題（Subject） |
| --- | --- | --- |
| `public/images/ai/svc-water-heater.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A generic wall-mounted gas water heater (a simple rounded rectangular box with a small round front window) fixed on a slice of light exterior house wall, with neat pipes coming out of the bottom; beside it a small faucet pouring warm water with two gentle steam curls rising. A small warm-yellow glow accent on the heater. |
| `public/images/ai/svc-ecocute.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A generic heat-pump hot-water system: a tall, slim, rounded hot-water storage tank standing next to a small outdoor heat-pump unit with a round fan grille, beside a slice of house wall, connected by short neat pipes. A small warm-yellow crescent moon and a tiny star as accents (it heats water at night). |
| `public/images/ai/svc-ene-farm.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | Replacing an old home energy unit: on the left an older generic tall box unit drawn slightly faded in pale grey-blue, a bold curved arrow pointing to the right, and on the right a fresh new generic wall-mounted water heater unit on a slice of wall with a small warm-yellow sparkle. A simple, clear 'old to new' picture. |
| `public/images/ai/svc-eco-one.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A hybrid hot-water and heating system beside a slice of house wall: a small outdoor heat-pump unit with a round fan grille, a compact gas unit and a slim tank grouped together and joined by short pipes, with a small warm-yellow sun and a small blue flame as accents, showing two energy sources working together. |
| `public/images/ai/svc-toilet.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A clean modern toilet with a smooth rounded seat and a slim remote control panel on the wall beside it, on a light floor, with a small potted plant and a small warm-yellow sparkle. Simple, hygienic, calm. |
| `public/images/ai/svc-air-conditioner.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A wall-mounted room air conditioner on a light wall with three gentle curved airflow lines, and next to it a small outdoor condenser unit standing on two feet, connected by a neat pipe-cover duct running along the wall. A small warm-yellow sparkle. |
| `public/images/ai/svc-kitchen-equipment.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A built-in kitchen cooktop set into a light counter with a sleek modern range hood above it, a small pot on the cooktop with gentle steam, and a warm-yellow glow under the pot. |
| `public/images/ai/svc-solar.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | The pitched roof of a small house covered with dark-blue solar panels (grid lines), a bright warm-yellow sun with short rays in the top corner, and a small light-blue sparkle reflecting on the panels. |
| `public/images/ai/svc-storage-battery.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A generic home storage battery unit (a tall rounded box) standing beside a slice of house wall, with a simple lightning-bolt shape on its front panel in warm yellow and a short cable going into a small wall socket. Clean and modern. |
| `public/images/ai/svc-exterior-painting.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A slice of house exterior wall where the left half is freshly painted in light blue and the right half is the older pale cream colour, a paint roller on a long pole pressed against the wall leaving a fresh stroke, a small paint tray on the ground, and part of a simple scaffolding frame at the side. |
| `public/images/ai/svc-roof-painting.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A section of a pitched slate roof with a gutter along the edge, where half of the roof surface has been freshly repainted in deep navy blue and the other half is faded pale grey, with a paint roller resting on the roof and a small warm-yellow sparkle on the new paint. |
| `public/images/ai/svc-reform.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A freshly renovated modern kitchen and dining corner: a clean light counter with warm wooden lower cabinets, a pendant lamp with a warm-yellow glow above, and a small wooden dining table with one chair. Bright and stylish. |
| `public/images/ai/svc-demolition.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | Interior preparation for a renovation: a section of a room wall opened up to show the vertical wooden studs inside, the floor covered with a light-blue protective sheet, a tidy tool box with a hammer and a crowbar in front. Clean and safe, not destructive; only interior work, no building collapse. |
| `public/images/ai/svc-garden.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A small tidy garden: a neatly pruned round tree, a low rounded shrub, a short wooden deck with a few planks, a pair of pruning shears resting on the deck, and a small warm-yellow sun. |
| `public/images/ai/svc-other.webp` | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A bathroom scene: a flat rectangular heater-dryer panel in the ceiling blowing three gentle warm-air lines down over a simple bathtub, and in the foreground a modern single-lever faucet. A small warm-yellow accent in the warm air. |
| `public/images/ai/svc-window.webp`（2026-10-20） | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A sliding window set in a slice of light interior wall, with a second white inner window frame (double glazing) installed on the room side just inside the existing window; two short arrows show cold air blocked outside (light blue) and warm air kept inside (warm yellow). A small curtain tie at one side. Clean and simple. |
| `public/images/ai/svc-tatami.webp`（2026-10-20） | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A corner of a Japanese-style room: a few tatami mats on the floor drawn in pale cream with fine woven texture lines and navy borders, one borderless square tatami mat (Ryukyu-style) in front, and a sliding fusuma door with a plain light-blue paper panel and a small round recessed pull at the side. A small warm-yellow sparkle on the new mat. |
| `public/images/ai/svc-bathroom.webp`（2026-12-27） | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A clean modern Japanese prefabricated bathroom in a small cutaway view: a deep, rounded white bathtub filled with light-blue water with two gentle steam curls, a smooth pale-blue wall panel behind it, a hand shower on a short rail with a simple faucet, a small round mirror, and a warm-yellow ceiling light glowing softly. Fresh, warm and easy to clean. |
| `public/images/ai/svc-kitchen.webp`（2026-12-27） | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A clean modern Japanese system kitchen: one long I-shaped counter seen from a slight 3/4 angle, with a sink and a tall curved faucet on the left, a simple flat cooktop on the right with one small pot, wide royal-blue drawer fronts with slim handles below, a slim pale-blue wall panel behind, a small window with light behind the sink, and a warm-yellow pendant light above. Tidy, bright and easy to work in. |
| `public/images/ai/svc-washroom.webp`（2026-12-27） | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | A clean modern Japanese washroom vanity unit: a compact cabinet with a wide, rounded white washbasin and a single-lever pull-out faucet, two royal-blue drawers below, a three-panel mirror cabinet above with a warm-yellow light strip along its top edge, one folded light-blue towel hanging on a short rail at the side. Neat, bright and easy to clean. |
| `public/images/ai/svc-interior.webp`（2026-12-27） | サービスのカード（トップの事業内容・関連サービス・記事の「関係するサービス」） | Re-papering and re-flooring a room: a corner of a bright room where a roll of plain pale-blue wallpaper is being smoothed onto the wall with a wide paperhanger's brush (one strip already hanging, its lower edge still curling), and on the floor a few warm-cream wooden floor planks are being laid next to each other, with one plank slightly lifted. A small warm-yellow sparkle on the new wall. No people. |
| `public/images/ai/feat-range.webp` | トップの「横浜総合住設の特徴」 | A small house in the centre with four small round badges floating around it, each containing one simple object: a wrench, a paint roller, a small tree sprig, and a water drop — showing many kinds of home work handled by one company. |
| `public/images/ai/feat-bundle.webp` | トップの「横浜総合住設の特徴」 | A single clipboard checklist with four checkbox lines (lines only, no writing), three of them ticked, and a small desk calendar behind it with one day highlighted in warm yellow — several jobs planned together in one schedule. |
| `public/images/ai/feat-survey.webp` | トップの「横浜総合住設の特徴」 | An on-site survey kit: a retractable measuring tape with its tape pulled out, a clipboard with a simple outline sketch of a house, and a pencil, in front of a small house. No text, no numbers on the tape. |
| `public/images/ai/feat-difficult.webp` | トップの「横浜総合住設の特徴」 | A tall house wall with an outdoor air-conditioner unit mounted high up on a sturdy wall bracket near the eaves, a ladder leaning against the wall, and a safety helmet hanging on the ladder — a careful high-place installation. |
| `public/images/ai/feat-finish.webp` | トップの「横浜総合住設の特徴」 | A clean room corner where the floor is covered with a light-blue protective sheet held down by strips of masking tape, a roll of masking tape and a small soft broom nearby, and a small warm-yellow sparkle showing tidiness. |
| `public/images/ai/feat-business.webp` | トップの「横浜総合住設の特徴」 | A small modern apartment building and a neighbouring low office building side by side, with a rolled blueprint and a white hard hat in front of them. |
| `public/images/ai/feat-subsidy.webp` | トップの「横浜総合住設の特徴」 | A neat stack of application documents (only lines, no writing), a round approval-stamp mark with no characters on the top sheet, a pen, and a small house next to the documents with a small warm-yellow sparkle. No yen sign, no coins with numbers. |
| `public/images/ai/feat-local.webp` | トップの「横浜総合住設の特徴」 | A small friendly two-storey office building on a gentle light-blue hill, with a big map location pin above it (navy pin with a warm-yellow centre), and a few small houses and round trees around it in the distance. |
| `public/images/ai/flow-contact.webp` | 工事の流れ（トップ・/flow） | A smartphone showing a simple chat screen with two speech bubbles (no writing), and a small telephone handset beside it with two small call-wave lines. |
| `public/images/ai/flow-hearing.webp` | 工事の流れ（トップ・/flow） | A smartphone sending a photo: inside a chat bubble on the screen is a small picture of a wall-mounted unit, with a small camera beside the phone and a speech bubble with three dots. |
| `public/images/ai/flow-survey.webp` | 工事の流れ（トップ・/flow） | A clipboard and a measuring tape in front of a slice of house exterior wall where a generic wall-mounted unit is fixed, with a small magnifying glass looking at the unit. |
| `public/images/ai/flow-estimate.webp` | 工事の流れ（トップ・/flow） | A neatly itemised estimate sheet (only lines and boxes, no writing or numbers), a simple calculator with blank keys, and a small brochure showing simple pictures of equipment. |
| `public/images/ai/flow-contract.webp` | 工事の流れ（トップ・/flow） | A wall calendar page with one day circled in warm yellow (the calendar grid has no numbers), and a document with a signature squiggle and a pen beside it. |
| `public/images/ai/flow-work.webp` | 工事の流れ（トップ・/flow） | A tool box with a spanner and a screwdriver, a light-blue protective sheet on the floor, and a new generic unit being fixed onto a wall bracket with a small drill. |
| `public/images/ai/flow-handover.webp` | 工事の流れ（トップ・/flow） | A shiny new generic wall-mounted unit with warm-yellow sparkles around it, a small remote control and a closed instruction booklet (no writing) in front of it. |
| `public/images/ai/flow-after.webp` | 工事の流れ（トップ・/flow） | A small house with a heart shape and a chat bubble floating above it, and a small spanner beside the house — friendly after-service and support. |
| `public/images/ai/house-overview.webp` | トップの「事業内容」の家の断面図（広い画面では、工事の名前の札をのせる。位置は `components/home/ServicesSection.tsx` の PINS） | 下のプロンプト |

家の断面図のプロンプト：

```text
Flat vector spot illustration for a friendly, stylish Japanese home-services company website (house equipment, renovation, exterior painting, garden).
Style: clean modern flat illustration, slight 3/4 (isometric-lite) view, soft rounded shapes, consistent medium-thin dark-navy outlines, flat colour fills, a very subtle soft shadow under the main object. Simple and readable even when shown small (about 80px wide): bold shapes, not too many tiny details.
Colour palette — use ONLY these colours: dark navy #0f2f73, royal blue #0d57e6, light blue #8bb4ff, pale blue #e3edff, sky blue #45b4ff, warm yellow #ffbd3d, cream #fdf7e3, white #ffffff. Include one or two small warm-yellow accents (a light, a sparkle, a small sun or a highlight) so the picture feels warm.

Isometric cutaway illustration of a two-storey Japanese detached house, seen from the front-right at a 3/4 angle, with the front wall cut away so the rooms inside are visible. Show clearly and separately:
- on the roof: dark-blue solar panels;
- ground floor: a kitchen with a built-in cooktop and a range hood; a living room with a wall-mounted air conditioner; a small toilet room with a toilet;
- upstairs: a bathroom with a bathtub and a ceiling heater-dryer panel; a bedroom;
- outside on the right side wall: a generic wall-mounted gas water heater, and next to it a tall slim hot-water tank with a small heat-pump unit;
- outside on the left: a home storage battery box against the wall; part of the exterior wall covered by a light scaffolding with a paint roller (repainting);
- in front: a small garden with a neatly pruned round tree, shrubs and a wooden deck.
Bright, airy, friendly and tidy. Same flat style and palette as described. Landscape 3:2 canvas (wider than tall), the house centred with a little empty margin.
Background: plain pure white #ffffff with only a soft pale-blue (#e3edff) rounded ground shadow under the house.
Absolutely no text, labels, numbers, logos or people. Equipment generic and simplified.
```

作り直すときは、同じプロンプトと参照画像（同じ絵柄の1枚）を渡し、出来上がりを目で確かめてから `assets/ai/` を差し替える。
家の断面図を作り直したら、札の位置（PINS）を合わせ直す。

## 2'. Codex の画像生成で作ったイメージ写真（`public/images/photos/`）

当社の現場の写真が無いサービスの、ページの冒頭に使う。画面には「写真はイメージです」と出る（`photos/` の写真は自動でそうなる）。
元の PNG は `assets/source/photos-gen/`（Git に入れない）。書き出しは `scripts/prepare-images.mjs` の `PHOTOS_GEN`。

| ファイル | 使う場所 | 作った日 |
| --- | --- | --- |
| `public/images/photos/window-inner.webp` | 内窓の設置・窓の交換のページ（`/service/window`）の冒頭 | 2026-10-20 |
| `public/images/photos/bath-unit.webp` | 浴室リフォームのページ（`/service/reform/bathroom`）の冒頭 | 2026-12-27 |
| `public/images/photos/reform-interior.webp` | 壁紙・床の張り替えのページ（`/service/reform/interior`）の冒頭 | 2026-12-27 |

```text
Photorealistic interior photograph for a Japanese home-renovation company website (it will be labelled "image for illustration").
Subject: a bright, tidy Japanese living room window seen from inside: an existing aluminium sliding window with a newly installed white resin inner window (secondary sliding window) fitted just inside it, creating a double window. Soft natural daylight, a sheer curtain gathered at one side, a light wooden floor and a little of a sofa edge. Calm, clean, modern.
Composition: landscape 3:2, the window centred and clearly showing the two layers of sashes; eye-level, natural perspective, no fisheye.
Absolutely no people, no text, no logos, no brand marks, no signage, no price tags. Nothing that identifies a real house or address.
```

`bath-unit` のプロンプト（それまでの浴室の写真は、洗面カウンターのある海外風の浴室だったため、日本の戸建てのユニットバスに替えた）：

```text
Photorealistic interior photograph for a Japanese home-renovation company website (it will be labelled "image for illustration").
Subject: a bright, clean modern Japanese prefabricated bathroom (unit bath) of about 160 cm by 160 cm, seen from its doorway: a deep white bathtub with a low, easy-to-step-over edge along one wall, large smooth light-grey wall panels with one warm pale wood-tone accent panel, a slim counter with a simple single-lever faucet, a hand shower on a slide bar that also works as a grab bar, a tall narrow mirror, a small frosted window with soft daylight, a flat rectangular ventilation and heater panel in the white ceiling, small round downlights, and a pale-grey textured non-slip floor with a small square drain. Dry, tidy, realistic for an ordinary Japanese family home, not a hotel and not a western bathroom.
Composition: landscape 16:9, eye-level, natural perspective without fisheye, the bathtub and the wall behind it clearly visible, calm and warm light.
Absolutely no people, no text, no letters or numbers, no logos, no brand marks, no signage, no price tags. Equipment must look generic, not like any real manufacturer's product. Nothing that identifies a real house or address.
```

`reform-interior` のプロンプト：

```text
Photorealistic interior photograph for a Japanese home-renovation company website (it will be labelled "image for illustration").
Subject: A small, freshly renovated Japanese bedroom / study in an ordinary house in the daytime: new plain white wallpaper with a very fine woven texture on the walls, one accent wall in a calm greige, new light-oak wood flooring with a satin finish, a simple white baseboard, one window with a thin white curtain letting in soft natural light. The room is almost empty: only one simple wooden chair near the window.
Composition: Eye-level view from the doorway into the room, the new floor filling the lower half of the frame and the corner of two walls visible, landscape 3:2, realistic modest room size, natural colours, straight vertical lines.
Absolutely no people, no text, no letters or numbers, no logos, no brand marks, no signage, no price tags. Equipment must look generic, not like any real manufacturer's product. Nothing that identifies a real house or address.
```

作らないもの：当社の施工事例・スタッフ・お客様・事務所に見える写真、実在の家や住所が分かる写真、特定のメーカーの製品に見える写真。

## 3. 給湯器専門サイトの素材（`public/images/boiler/`）

同じ会社の給湯器専門サイト（https://www.yokoju-boiler.com ・リポジトリ `yokohamatotalhousingsolutions-boiler`）の
`public/images/ai/` から写したもの。専門サイトで Codex の画像生成で作った絵（2026-10-15）。記録は専門サイトの `docs/IMAGE_SOURCES.md`。

| ファイル | 内容 | 使う場所 |
| --- | --- | --- |
| `boiler/mascot-wave`・`mascot-point`・`mascot-ok` | 専門サイトの案内役「ゆげまる」（湯気の妖精。専門サイトのために作ったオリジナル） | 給湯器専門サイトへの案内（`components/sections/SpecialtySiteBanner.tsx`）だけ |
| `boiler/bubbles` | 泡の背景（専門サイトのトップの背景と同じ絵） | 同上 |

## 3'. 練馬区の太陽光発電・蓄電池のサイトの素材（`public/images/solar/`）

同じ会社の練馬区の太陽光発電・蓄電池のサイト（https://www.yokoju-solar.com ・リポジトリ `yokohama-sogo-jusetsu-solar-nerima`）の
`public/images/` から写したもの（2026-10-26）。専門サイトで Codex の画像生成で作った絵。記録は専門サイトの `docs/IMAGE_SOURCES.md`。
元のファイルは `assets/solar/`（Git に入れない）に置き、`scripts/prepare-images.mjs` の 4''' で書き出す。

| ファイル | 内容 | 使う場所 |
| --- | --- | --- |
| `solar/mascot-wave`・`mascot-point`・`mascot-ok`・`mascot-battery` | 専門サイトの案内役「ひなたまる」（頭に太陽光パネルを載せたおひさま。専門サイトのために作ったオリジナル） | 練馬区の太陽光発電・蓄電池のサイトへの案内（`components/sections/SpecialtySiteBanner.tsx`）だけ |
| `solar/town` | 晴れた住宅地の絵（専門サイトのトップの冒頭と同じ絵。元は `illust/hero-town.jpg`） | 同上 |

## 3''. エアコン・空調工事の専門サイトの素材（`public/images/aircon/`）

同じ会社のエアコン・空調工事の専門サイト（https://www.yokoju-aircon.com ・リポジトリ `yokohama-sogo-jusetsu-aircon`）の
`public/images/mascot/` から写したもの（2026-11-04）。専門サイトで Codex の画像生成で作った絵。記録は専門サイトの `docs/IMAGE_SOURCES.md`。
元のファイルは `assets/aircon/`（Git に入れない。`mascot-wave`・`mascot-point`・`mascot-ok`）に置き、`scripts/prepare-images.mjs` の 4'''' で書き出す。
背景の絵は写していない（専門サイトの淡い水色と浅い波は、CSS の `.aircon-banner-bg` で描く）。

| ファイル | 内容 | 使う場所 |
| --- | --- | --- |
| `aircon/mascot-wave`・`mascot-point`・`mascot-ok` | 専門サイトの案内役「そよまる」（頭に風向きルーバーの帽子をかぶった、そよ風の妖精。専門サイトのために作ったオリジナル） | エアコン専門サイトへの案内（`components/sections/SpecialtySiteBanner.tsx`）だけ |
