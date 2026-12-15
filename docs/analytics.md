# アクセス解析（Google アナリティクス 4）

2026-12-14 に、改善指示書（P0-1）にもとづいて導入した。どのページ・どの流入元から問い合わせ（電話・LINE・フォーム）が
生まれているかを数え、改善の効果を確かめるため。

- GA4 のプロパティ：「横浜総合住設（総合）」。測定 ID は `G-XLGT6KPCQL`。
- 次のプロパティは、同じ会社の専門サイトのもの（2026-12-15 に依頼者が GA4 の管理画面で確認）。このサイトには**入れない**。
  - 「ヨコジュウ 給湯器」（`G-TJW5PWD3NB`。「TJW」の次は数字の 5）：給湯器専門サイト（https://www.yokoju-boiler.com）
  - `G-58DM52T5LM`：エアコン・空調工事の専門サイト（https://www.yokoju-aircon.com）
  - `G-JMTF7NFJN8`：練馬区の太陽光発電・蓄電池のサイト（https://www.yokoju-solar.com）
- 計測が始まるのは、この変更を本番に出してから。手元のビルドとプレビューからは、データを送らない（下の「しくみ」）。

## 送るデータ

ページビュー（`page_view`）は GA4 が自動で送る。画面の切り替え（サイト内のリンクで次のページへ進んだとき）も、
拡張計測機能の「ブラウザの履歴イベントに基づくページの変更」で数える（下の「管理画面でやること」の 5）。

ほかに、次の4つのイベントを送る。お名前・電話番号・メールアドレス・相談の内容など、入力された内容は送らない。

| イベント | いつ送るか | パラメータ |
| --- | --- | --- |
| `tel_click` | 電話番号のリンク（`tel:`）を押したとき | `link_location`・`page_path` |
| `line_click` | LINE の友だち追加のリンク（lin.ee・line.me）を押したとき | `link_location`・`page_path` |
| `contact_cta_click` | お問い合わせページ（`/contact`）へのリンクを押したとき | `link_location`・`page_path`・`service` |
| `generate_lead` | お問い合わせフォームの送信が成功したとき（サーバーから成功の返事が来たあと） | `service`・`form_id` |

### パラメータの値

- `page_path`：押したページの URL のパス（例：`/service/solar`）。
- `link_location`：押したリンクの置き場所。
  - `header`：ヘッダー（パソコンの上の帯・スマホのメニューを含む）
  - `hero`：ページの冒頭。いまは冒頭に電話・お問い合わせのボタンを置いていないので、ふつうは出ない
  - `body`：本文。ページ末尾の「ご相談・お見積もり」の案内（CtaBand）も、ここに入る
  - `footer`：フッター
  - `sticky`：スマホの画面下に出る固定ボタン（電話・LINE・無料見積もり）
- `service`
  - `contact_cta_click` では、押したページの種別。サービスのページ（`/service/〇〇`・`/works/service/〇〇`）はサービスのスラッグ
    （`water-heater`・`air-conditioner`・`solar` など、URL の最後の部分）、トップは `home`、ほかは URL の最初の階層（`blog`・`works`・`area`・`company` など）。
  - `generate_lead` では、フォームの「相談したい工事」で選んだもの。サービスはスラッグ（上と同じ名前）、
    「複数の工事をまとめて相談したい」は `multiple`、「法人・工務店からの依頼」は `business`、「その他・まだ決まっていない」は `other`。
    2026-12-14 から、サービス・施工事例・コラム・法人向けのページの案内（末尾の案内・コラムの本文の後の案内・スマホの固定ボタン）から来たときは、
    そのページの工事が初めから選ばれている（お客様は選び直せる）。押したページの `service` と、送信の `service` がそろいやすいのは、このため。
- `form_id`：フォームの名前。いまはお問い合わせのフォーム（`contact`）だけ。

## 管理画面でやること（会社の方）

GA4（<https://analytics.google.com/>）の「横浜総合住設（総合）」プロパティで行う。

1. **キーイベント**：`tel_click`・`line_click`・`generate_lead` をキーイベントにする。
   管理 → データの表示 → キーイベント → 「新しいキーイベント」で、イベントの名前をそのまま入れる（データが届く前でも登録できる）。
   `contact_cta_click` は、お問い合わせページへ進んだだけなので、キーイベントにはしない。
2. **カスタム ディメンション**：レポートで置き場所・サービス別に見るため、管理 → データの表示 → カスタム定義 →
   「カスタム ディメンションを作成」で、`link_location`・`service`・`form_id` を、範囲「イベント」で登録する
   （ディメンション名は「リンクの置き場所」「サービス」「フォーム」など、わかりやすい名前でよい。イベント パラメータの欄は上の英語の名前のまま）。
   `page_path` は、GA4 にもとからある「ページパス」で見られるので、登録しなくてよい。
3. **Search Console とのリンク**：管理 → サービス間のリンク設定 → Search Console のリンク → 「リンク」で、
   このサイトの Search Console のプロパティと、ウェブのデータストリームを選ぶ。
   Search Console の確認済みの所有者で、GA4 の編集者以上の権限のある Google アカウントで行う。
4. **データ保持期間**：管理 → データの収集と修正 → データ保持 → 「イベントデータの保持」を **14 か月**にして保存する
   （最初は2か月になっている。2か月のままだと、探索レポートで前年と比べられない）。
5. **拡張計測機能**：管理 → データストリーム → このサイトのストリーム → 拡張計測機能がオンになっていることを確かめる。
   歯車のボタン → 「ページビュー数」の詳細設定 → 「ブラウザの履歴イベントに基づくページの変更」がオンであること（はじめからオン）。
   オフにすると、2ページ目以降のページビューが数えられない。
6. （任意）**社内のアクセスの除外**：会社の回線からの閲覧を数えたくない場合は、データストリーム → タグ設定を行う →
   「内部トラフィックの定義」で会社の IP アドレスを登録し、管理 → データの収集と修正 → データフィルタで「内部トラフィック」を有効にする。

## 確かめ方（DebugView）

本番に出したあと、次の手順で、ページビューと4つのイベントが届いているかを見る。

1. Tag Assistant（<https://tagassistant.google.com/>）を開き、「ドメインを追加」に `https://www.yokohama-sogo-jusetsu.com` を入れて「接続」を押す。
   サイトが別のウィンドウで開く（このウィンドウでの操作だけが DebugView に出る）。
2. GA4 の 管理 → データの表示 → DebugView を開く。数秒で `page_view` が出る。
3. 開いたサイトで、次の操作をする。DebugView でイベントを押すと、パラメータ（`link_location` など）が見られる。
   - 幅の広いパソコンの画面（1280px 以上）で、ヘッダーの電話番号を押す → `tel_click`（`link_location` は `header`）。
     電話のアプリを選ぶ画面が出たら、閉じてよい。
   - ヘッダーの上の帯の「LINE」を押す → `line_click`（`header`）。LINE の画面は別のタブで開く。
   - ヘッダーの「お問い合わせ」を押す → `contact_cta_click`（`header`。`service` は押したページの種別）。
   - サービスのページ（例：`/service/solar`）の末尾の案内で、電話・LINE・お問い合わせを押す → それぞれ `body`。
   - ウィンドウをスマホの幅に狭めて（または Chrome の開発者ツールのスマホ表示で）下へスクロールし、画面下の固定ボタンを押す → `sticky`。
4. `generate_lead` は、フォームの送信が成功したときにだけ出る。本番のフォームから送ると、受け付けのメールが会社に届く。
   制作側からは試しに送らない。確かめるときは、会社の方が、相談の内容に「テスト送信です」と書いて送る。
   または、実際のお問い合わせが届いたあとに、レポート → エンゲージメント → イベント で `generate_lead` が数えられているかを見る。

DebugView には数秒で出る。ふつうのレポートに出るまでは、24〜48時間かかる。

## しくみ（制作側のメモ）

- 測定 ID：`lib/site.ts` の `analytics.ga4MeasurementId`。環境変数 `NEXT_PUBLIC_GA_ID` があれば、そちらを使う（`lib/analytics.ts`）。
- タグ：`components/layout/GoogleAnalytics.tsx`（`app/layout.tsx` に1つ）。`next/script` の `afterInteractive` で、画面の準備ができてから読み込む。
  HTML に出すのは本番の出力（`IS_PUBLIC`：Vercel の本番デプロイと、`NEXT_PUBLIC_SITE_URL` を付けたビルド）だけ。
  出したタグも、本番のドメイン（`www.yokohama-sogo-jusetsu.com`）で開いたときだけ gtag.js を読み込む。
  手元で本番と同じ出力を確かめても、データは送られない。パッケージ（`@next/third-parties` など）は足していない。
- クリックのイベント：`components/layout/AnalyticsEvents.tsx`。ページ全体のクリックを1か所で受けて、リンク先で判定する
  （`tel:`・lin.ee／line.me・`/contact`）。ボタンを足しても、計測を書き足さなくてよい。
  お問い合わせへのリンクは `lib/contact-fields.ts` の `contactHref`（`/contact?topic=<スラッグ>#form`）で作る。
  `contact_cta_click` は URL のパスで判定するので、`?topic=`・`#form` が付いていても数える。
  置き場所は、`data-ga-location` の付いた枠（固定ボタン＝`sticky`、ヘッダーの上の帯＝`header`、ページの冒頭＝`hero`）を先に見て、
  無ければ body の直下の `header`・`footer`、どれでもなければ `body`。ページの冒頭（`PageHero`）にも `header` 要素があるため、「body の直下」で見分ける。
  新しく固定の枠を作ったときは、`data-ga-location` を付ける。
- フォーム：`components/contact/ContactForm.tsx`。送信が成功したら `generate_lead`。迷惑送信の対策の欄に値が入っていた送信
  （サーバーは成功の表示だけ返して、何も送らない）は数えない。`service` の名前は `data/services/index.ts` の `inquiryTopicKeys`。
- プライバシーポリシー（`app/privacy/page.tsx` の「7. アクセス情報の取り扱い」）に、Google アナリティクスの利用・取得する情報・止め方を書いた。
  送るデータを増やしたら、そこも直す。
- 手元での確かめ方：`NEXT_PUBLIC_SITE_URL=https://www.yokohama-sogo-jusetsu.com` を付けてビルドし、`next start` で開く。
  タグが HTML に出ていることは、ページの HTML に `G-XLGT6KPCQL` があることで見る。動きを確かめるときは、Playwright などで
  本番のドメインへの通信を手元のサーバーへ回し、`googletagmanager.com` と `google-analytics.com` への通信は止めて、`window.dataLayer` の中身を見る
  （GA4 にデータを送らずに確かめられる）。
