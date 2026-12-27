/**
 * 元画像（assets/ 以下。Git 管理外）を Web 用に最適化して public/images/ に出力し、
 * 画像の一覧（data/images.generated.json：パスと縦横のサイズ）を作り直す。
 *   node scripts/prepare-images.mjs
 *
 * 元画像の置き場所
 *   assets/source/photos/         … 受け取ったイメージ写真（ChatGPT 画像 …png）
 *   assets/source/photos-gen/     … Codex の画像生成で作ったイメージ写真（プロンプトは docs/IMAGE_SOURCES.md）
 *   assets/source/illustrations/  … 受け取った人物イラスト（people-*.webp / pose-*.webp）
 *   assets/source/                … ロゴ・チラシ・看板・表札の写真（担当者の連絡先が載っているため公開しない）
 *   assets/instagram/             … 公式 Instagram の施工写真（index.json に投稿日とキャプション）
 *   assets/stock/                 … 出典の表示が必要な写真（横浜市オープンデータなど。data/credits.ts に出典）
 *   assets/line/                  … 会社から LINE で受け取った素材（代表の写真・LINE の QR コード・施工写真。受け取った日のフォルダもある）
 *
 * 写真を差し替えるときは、下の表の「元ファイル名」を新しいファイルに変えて、このスクリプトを実行する。
 * 表の3つ目に { left, top, width, height } を書くと、元画像のその範囲だけを切り出す
 * （遠景に実在しない街並みが写り込んでいる画像は、その部分を切り落とすか、かすみに置き換えて使う）。
 * public/ に元画像を直接置かないこと（置いたものはすべて公開される）。
 */
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "public", "images");
const manifest = {};

async function emit(key, pipeline, { quality = 84 } = {}) {
  const file = path.join(OUT, `${key}.webp`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const info = await pipeline.webp({ quality, effort: 5 }).toFile(file);
  manifest[key] = { src: `/images/${key}.webp`, width: info.width, height: info.height };
  return info;
}

/* ------------------------------------------------------------------ */
/* 1. イメージ写真（元ファイル名の時刻部分 → 出力名）                   */
/* ------------------------------------------------------------------ */
const PHOTOS = [
  ["17_30_52", "photos/toilet-wood"],
  ["17_31_14", "photos/kitchen-stove-hood"],
  // 元画像の右端に、実在しない高層ビル群の遠景が写っているため、左側だけを使う
  ["17_31_36-2", "photos/house-solar-roof", { left: 0, top: 0, width: 1200, height: 941 }],
  ["17_31_38-3", "photos/ecocute-side"],
  ["17_31_40-4", "photos/gas-water-heater-wall"],
  ["17_31_42-5", "photos/toilet-counter"],
  ["17_31_44-6", "photos/kitchen-open"],
  ["17_31_45-7", "photos/living-aircon"],
  ["17_31_48-8", "photos/house-modern-front"],
  ["17_31_50-9", "photos/garden-approach"],
  ["17_31_52-10", "photos/old-unit-and-tank"],
  ["17_34_36-2", "photos/house-solar-hill"],
  ["17_34_38-3", "photos/gas-water-heater-side"],
  ["17_34_40-4", "photos/ecocute-wall"],
  ["17_34_42-5", "photos/toilet-luxury"],
  ["17_34_44-6", "photos/kitchen-garden-view"],
  ["17_34_46-7", "photos/living-aircon-garden"],
  ["17_34_48-8", "photos/house-white-gray"],
  ["17_34_51-9", "photos/garden-entrance-stone"],
  ["17_34_52-10", "photos/garden-deck-terrace"],
  ["17_38_35-1", "photos/painting-scaffold"],
  ["17_38_37-2", "photos/painting-masking"],
  ["17_38_39-3", "photos/painting-roof-gutter"],
  ["17_38_41-4", "photos/house-dark-gray"],
  ["17_38_48-8", "photos/reform-ldk"],
  ["17_38_50-9", "photos/reform-bathroom"],
  ["17_38_51-10", "photos/reform-kitchen-wood"],
];
const photoDir = path.join(ROOT, "assets", "source", "photos");
const photoFiles = fs.readdirSync(photoDir);
for (const [stamp, key, region] of PHOTOS) {
  const file = photoFiles.find((f) => f.endsWith(`${stamp}.png`));
  if (!file) throw new Error(`写真が見つかりません: ${stamp}`);
  const source = sharp(path.join(photoDir, file));
  await emit(key, (region ? source.extract(region) : source).resize({ width: 1672, withoutEnlargement: true }), { quality: 86 });
}

// Codex の画像生成で作ったイメージ写真（当社の現場の写真が無いサービスの冒頭に使う。「写真はイメージです」と添える）
const PHOTOS_GEN = [
  ["window-inner.png", "photos/window-inner"],
  ["bath-unit.png", "photos/bath-unit"],
  ["reform-interior.png", "photos/reform-interior"],
];
const photoGenDir = path.join(ROOT, "assets", "source", "photos-gen");
for (const [file, key] of PHOTOS_GEN) {
  await emit(key, sharp(path.join(photoGenDir, file)).resize({ width: 1672, withoutEnlargement: true }), { quality: 86 });
}

// トップの冒頭の背景に使う、横長の写真。
// 元の写真の左側（遠景）に、実在しない高層ビル・塔・湾が写っているため、その帯だけを強くぼかして「かすみ」にする。
// ぼかした帯は、上下と右の端をなだらかに元の写真へつなぐ（境目が見えないように）。
{
  const file = photoFiles.find((f) => f.endsWith("17_34_34-1.png"));
  if (!file) throw new Error("写真が見つかりません: 17_34_34-1");
  const src = path.join(photoDir, file);
  const R = { left: 0, top: 418, width: 500, height: 176 };
  const hazy = await sharp(src).blur(30).extract(R).removeAlpha().toBuffer();
  // マスク：左は全面、右端 18% でなだらかに 0 へ。上 22%・下 16% もなだらかに
  const maskH = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${R.width}" height="${R.height}"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="0.8" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  );
  const maskV = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${R.width}" height="${R.height}"><defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="0.22" stop-color="#fff"/><stop offset="0.84" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  );
  const mask = await sharp(maskH)
    .composite([{ input: maskV, blend: "multiply" }])
    .removeAlpha()
    .extractChannel(0)
    .toBuffer();
  const patch = await sharp(hazy).joinChannel(mask).png().toBuffer();
  await emit("photos/hero-wide", sharp(src).composite([{ input: patch, left: R.left, top: R.top }]), { quality: 84 });
  // スマホ用：縦長の画面に横長の写真を敷くと大きく引き伸ばされるので、建物が写る右側だけを切り出したものを使う
  await emit("photos/hero-tall", sharp(src).extract({ left: 690, top: 0, width: 982, height: 941 }).resize({ width: 860 }), { quality: 82 });
}

/* ------------------------------------------------------------------ */
/* 2. 人物イラスト（緑の差し色を、ブランドの青に置き換える）            */
/* ------------------------------------------------------------------ */
const RECOLOR_GREEN_TO_BLUE = true;
function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb(h, s, l) {
  h /= 360;
  const f = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)].map((v) => Math.round(v * 255));
}
const illustDir = path.join(ROOT, "assets", "source", "illustrations");
for (const file of fs.readdirSync(illustDir).filter((f) => f.endsWith(".webp"))) {
  const key = `illust/${file.replace(/\.webp$/, "")}`;
  const { data, info } = await sharp(path.join(illustDir, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (RECOLOR_GREEN_TO_BLUE) {
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (s > 0.12 && h >= 125 && h <= 185) {
        // 緑（色相 150〜165°）→ ロゴの青（色相 218°）。明るさはそのまま、彩度は少しだけ上げる
        const [r, g, b] = hslToRgb(218, Math.min(1, s * 1.08), l);
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
      }
    }
  }
  // 余白を切り詰めてから書き出す（大きい絵は横 720px まで）
  await emit(key, sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).trim().resize({ width: 720, withoutEnlargement: true }), { quality: 88 });
}

/* ------------------------------------------------------------------ */
/* 3. Instagram の施工写真                                              */
/* ------------------------------------------------------------------ */
const IG = [
  // 外壁・屋根塗装（会社が作った工程紹介の画像）
  ["p01-1.jpg", "works/painting-process"],
  // エアコン取替（高所作業）
  ["p05-1.jpg", "works/aircon-high-place"],
  // 浴室暖房乾燥機
  ["p04-1.jpg", "works/bath-dryer-before-unit"],
  ["p04-2.jpg", "works/bath-dryer-before-remote"],
  ["p04-3.jpg", "works/bath-dryer-working"],
  ["p04-4.jpg", "works/bath-dryer-after-room"],
  ["p04-5.jpg", "works/bath-dryer-after-unit"],
  ["p04-6.jpg", "works/bath-dryer-after-remote"],
  // ウッドデッキ
  ["p06-1.jpg", "works/wood-deck-1-ground"],
  ["p06-2.jpg", "works/wood-deck-2-sheet"],
  ["p06-3.jpg", "works/wood-deck-3-done"],
  ["p06-4.jpg", "works/wood-deck-4-top"],
  // カップボード
  ["p07-1.jpg", "works/cupboard"],
  // 養生
  ["p08-1.jpg", "works/floor-protection"],
  // 空調配管のラッキングカバー
  ["p09-1.jpg", "works/lagging-1"],
  ["p09-2.jpg", "works/lagging-2"],
  ["p09-3.jpg", "works/lagging-3"],
  ["p09-4.jpg", "works/lagging-4"],
  ["p09-5.jpg", "works/lagging-5"],
  // エアコン取替（2台）
  ["p11-1.jpg", "works/aircon-a-before-indoor"],
  ["p11-2.jpg", "works/aircon-a-before-outdoor"],
  ["p11-3.jpg", "works/aircon-a-after-indoor"],
  ["p11-4.jpg", "works/aircon-a-after-outdoor"],
  ["p11-5.jpg", "works/aircon-b-before-indoor"],
  ["p11-6.jpg", "works/aircon-b-before-outdoor"],
  ["p11-7.jpg", "works/aircon-b-after-indoor"],
  ["p11-8.jpg", "works/aircon-b-after-outdoor"],
  // エアコン取替（化粧テープ → 化粧カバー）
  ["p12-1.jpg", "works/aircon-cover-before-indoor"],
  ["p12-2.jpg", "works/aircon-cover-before-outdoor"],
  ["p12-3.jpg", "works/aircon-cover-after-indoor"],
  ["p12-4.jpg", "works/aircon-cover-after-outdoor"],
  // Instagram の区画で使う画像
  ["p03-1.jpg", "instagram/banner-yokoju"],
];
const igDir = path.join(ROOT, "assets", "instagram");
for (const [file, key] of IG) {
  await emit(key, sharp(path.join(igDir, file)).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }));
}
// 工程紹介の画像の上の部分（一覧のカード用。題名と施工前の屋根の写真が入る範囲）
await emit("works/painting-process-card", sharp(path.join(igDir, "p01-1.jpg")).extract({ left: 112, top: 0, width: 1128, height: 846 }));
// 工程紹介の画像の中の写真（屋根：施工前・塗装後／破風：塗装前・塗装後）。文字のラベルが掛からない範囲だけを切り出す
await emit("works/painting-roof-before", sharp(path.join(igDir, "p01-1.jpg")).extract({ left: 520, top: 282, width: 312, height: 234 }));
await emit("works/painting-gable-before", sharp(path.join(igDir, "p01-1.jpg")).extract({ left: 260, top: 964, width: 344, height: 258 }));
await emit("works/painting-roof-after", sharp(path.join(igDir, "p01-1.jpg")).extract({ left: 676, top: 546, width: 332, height: 336 }));
await emit("works/painting-gable-after", sharp(path.join(igDir, "p01-1.jpg")).extract({ left: 656, top: 908, width: 350, height: 330 }));
// 屋根塗装のページ用：塗装の途中（白い塗料を塗った段階）と、仕上がりの比較（2回塗り・1回塗り。写真の中のラベルごと切り出す）
await emit("works/painting-roof-mid", sharp(path.join(igDir, "p01-1.jpg")).extract({ left: 200, top: 600, width: 368, height: 276 }));
await emit("works/painting-coat-two", sharp(path.join(igDir, "p01-1.jpg")).extract({ left: 190, top: 1395, width: 340, height: 255 }));
await emit("works/painting-coat-one", sharp(path.join(igDir, "p01-1.jpg")).extract({ left: 600, top: 1395, width: 340, height: 255 }));
// ステッカーの写真（ステッカーの部分だけを切り出す）
await emit("company/stickers", sharp(path.join(igDir, "p02-1.jpg")).extract({ left: 60, top: 230, width: 600, height: 450 }));

/* ------------------------------------------------------------------ */
/* 3'. 会社から LINE で受け取った施工写真                               */
/* ------------------------------------------------------------------ */
const lineDir = path.join(ROOT, "assets", "line");
// カップボードの設置（/works/cupboard-installation と同じ現場。2026-10-09 に受領）。
// 元のファイル名は「LINE_ALBUM_カップボード完成まで_261009_1〜5.jpg」。アルバムの番号は作業の順ではないので、出力名に段階を書く
const CUPBOARD = [
  ["cupboard-1.jpg", "works/cupboard-before-wall"],
  ["cupboard-2.jpg", "works/cupboard-step-tall-unit"],
  // 右端に人が写り込んでいるため、その部分を外す
  ["cupboard-5.jpg", "works/cupboard-step-wall-cabinets", { left: 0, top: 0, width: 1030, height: 1373 }],
  ["cupboard-3.jpg", "works/cupboard-step-base-cabinets"],
  ["cupboard-4.jpg", "works/cupboard-counter-fitted"],
];
for (const [file, key, region] of CUPBOARD) {
  const source = sharp(path.join(lineDir, file)).rotate();
  await emit(key, (region ? source.extract(region) : source).resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }));
}

// アルバム「工事写真」15枚（2026-10-20 に受領。代表の説明つき）。元のファイル名は「LINE_ALBUM_工事写真_261020_1〜15.jpg」で、
// assets/line/2026-10-20/album-01〜15.jpg に名前だけ変えて置いた。どの写真がどの工事かは data/works.ts の各事例に書く。
// 3つ目に切り出す範囲、4つ目に回転の角度。album-08 と album-07 は同じ室外機とガス栓（album-07 は上下が逆さに写っている）
const ALBUM_2026_10_20 = [
  ["album-01.jpg", "works/unit-bath-walls-open"],
  ["album-02.jpg", "works/unit-bath-tub-set"],
  ["album-04.jpg", "works/tatami-before"],
  ["album-03.jpg", "works/tatami-ryukyu-after"],
  // 下の部分に、お客様の持ち物（ちりとり）が写っているため外す
  ["album-05.jpg", "works/water-heater-flue", { left: 0, top: 0, width: 1108, height: 1100 }],
  // 左側の植木と空き缶の袋を外す
  ["album-08.jpg", "works/gas-aircon-before-outdoor", { left: 400, top: 100, width: 708, height: 700 }],
  ["album-07.jpg", "works/gas-aircon-gas-cock", null, 180],
  ["album-06.jpg", "works/gas-aircon-after-outdoor"],
  // 窓の外の街並みと、作業する人の手を外す
  ["album-10.jpg", "works/aircon-ceiling-before", { left: 150, top: 430, width: 958, height: 520 }],
  // 干してある洗濯物と、窓ガラスに映った人を外す
  ["album-09.jpg", "works/aircon-ceiling-after", { left: 0, top: 380, width: 1108, height: 600 }],
  ["album-12.jpg", "works/washroom-done"],
  ["album-11.jpg", "works/washroom-sink-plumbing"],
  ["album-14.jpg", "works/balcony-wash-before"],
  ["album-13.jpg", "works/balcony-wash-after"],
  ["album-15.jpg", "works/attic-wiring"],
];
for (const [file, key, region, angle] of ALBUM_2026_10_20) {
  let source = sharp(path.join(lineDir, "2026-10-20", file)).rotate();
  if (region) source = source.extract(region);
  // 回転は1つの処理の中で1回しかできないので、向きをそろえて切り出したものを、いったん書き出してから回す
  if (angle) source = sharp(await source.png().toBuffer()).rotate(angle);
  await emit(key, source.resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }));
}

// 2026-12-07 に、依頼者（織田さん）経由で受け取った会社の LINE アルバム。受け取ったときは public/ に置かれていたので、
// assets/line/2026-12-07/<アルバム>/NN.jpg に移した（元のファイル名「LINE_ALBUM_<アルバムの名前>_261207_N.jpg」との対応は、同じフォルダの index.json）。
// このサイトで使うのは、下の4つのアルバムだけ。エアコン・給湯器の工事の写真は、それぞれの専門サイトが使う（同じ内容をこのサイトに書かない。
// 2026-12-14 のアルバムから、エコキュートのページの写真だけを替えた。下の ALBUM_2026_12_14）。
// どの写真がどの事例かは data/works.ts。元の写真には撮影データ（位置など）が付いているが、書き出した webp には残らない。
// 3つ目に切り出す範囲、4つ目に回転の角度、5つ目にぼかす範囲（どちらも、回転したあと・切り出す前の座標）
const ALBUM_2026_12_07 = [
  // 「R8.10.08ガス接続工事」（ビルトインコンロ）。01 キッチン／04 ガスの入口／02・03 キャビネットの中の接続／08 銘板
  ["2026-10-08-gas-connection/01.jpg", "works/stove-gas-connection-kitchen"],
  // キャビネットの中から、コンロの下を見上げて撮った写真で、上下が逆さに写っている（奥の板の点検口の位置で確かめた）。
  // 回したあと、ほかの写真と並ぶよう 4:3 で、入口のまわりだけを切り出す
  ["2026-10-08-gas-connection/04.jpg", "works/stove-gas-connection-inlet", { left: 0, top: 180, width: 1108, height: 831 }, 180],
  ["2026-10-08-gas-connection/02.jpg", "works/stove-gas-connection-cabinet"],
  ["2026-10-08-gas-connection/03.jpg", "works/stove-gas-connection-pipe"],
  // 銘板だけを切り出し、製造番号の行と QR コードをぼかす（品名コード・都市ガス用・メーカー名は読めるまま）
  [
    "2026-10-08-gas-connection/08.jpg",
    "works/stove-gas-connection-nameplate",
    { left: 380, top: 220, width: 800, height: 500 },
    0,
    [
      { left: 535, top: 412, width: 275, height: 88 },
      { left: 818, top: 545, width: 134, height: 139 },
    ],
  ],
  // 05・06（入口に付いた金具）と 07（入口をななめから撮った、ぶれた写真）は、何をしているところかが写真だけでは言えないので使わない

  // 「R8.10.30屋外新規水栓取付工事」。02 取り付ける前の壁／08 正面から／07 ななめから
  // 右のお客様の物（ほうき）を切り落とす
  ["2026-10-30-outdoor-faucet-new/02.jpg", "works/outdoor-faucet-before-wall", { left: 0, top: 260, width: 760, height: 1100 }],
  // 施工前と並べると 3:4 の枠に収まるので、3:4 で切り出し、蛇口の上に余白を残す（柱の足もとは少し切れる）
  ["2026-10-30-outdoor-faucet-new/08.jpg", "works/outdoor-faucet-after-front", { left: 0, top: 130, width: 830, height: 1107 }],
  // 右のほうき・飲み物の容器と、左下の植木を切り落とす
  ["2026-10-30-outdoor-faucet-new/07.jpg", "works/outdoor-faucet-after-side", { left: 0, top: 120, width: 760, height: 1100 }],
  // 使わない：01・09・10（家の横の通路の全体。ご近所の家と、お客様のタイヤ・段ボール・植木が写り、切り落とすと残らない）、
  // 03（通路にある既設のエコキュート。奥にご近所の家とお客様の物）、04（お客様の物）、
  // 05・06（エコキュートの下の配管。何をしたかが写真だけでは言えない）

  // 「解体工事」（日付は分からない）
  // 窓の外（向かいの建物と、窓ガラスに貼った紙）が見える2か所をぼかす
  [
    "demolition/01.jpg",
    "works/interior-demolition-overview",
    null,
    0,
    [
      { left: 420, top: 385, width: 188, height: 143 },
      { left: 695, top: 385, width: 33, height: 123 },
    ],
  ],
  ["demolition/02.jpg", "works/interior-demolition-water-area"],
  ["demolition/03.jpg", "works/interior-demolition-room-floor"],
  ["demolition/04.jpg", "works/interior-demolition-hallway"],
  ["demolition/06.jpg", "works/interior-demolition-ceiling-wiring"],
  // 05（天井の電線。06 と同じ所を寄って撮ったもの）は使わない

  // 「R8.11.09 HD AC取替工事」の 01〜05（浴室の天井の機器）。06〜09 のエアコンは、エアコン専門サイトが使う
  // 01・03 は、窓の外（車・隣の壁）とドアの枠を切り落とし、天井の機器と照明だけにする
  ["2026-11-09-hd-aircon-replacement/01.jpg", "works/bath-dryer-mitsubishi-before-unit", { left: 150, top: 40, width: 858, height: 643 }],
  ["2026-11-09-hd-aircon-replacement/03.jpg", "works/bath-dryer-mitsubishi-after-unit", { left: 150, top: 60, width: 858, height: 643 }],
  // 02・05 は、ほかの写真と並ぶよう 4:3 で切り出す。02 は下の窓（シート越し）を外し、天井の開口と養生だけにする
  ["2026-11-09-hd-aircon-replacement/02.jpg", "works/bath-dryer-mitsubishi-opening", { left: 0, top: 150, width: 1108, height: 831 }],
  ["2026-11-09-hd-aircon-replacement/04.jpg", "works/bath-dryer-mitsubishi-attic-duct"],
  // リモコンのまわりだけ（右の、ドアの向こうの浴室を外す）
  ["2026-11-09-hd-aircon-replacement/05.jpg", "works/bath-dryer-mitsubishi-remote", { left: 190, top: 300, width: 760, height: 570 }],
];
for (const [file, key, region, angle, blurs] of ALBUM_2026_12_07) {
  // 向きを直して、いったん PNG にする（回転・合成は、1つの処理の中で1回しかできないため）
  let buf = await sharp(path.join(lineDir, "2026-12-07", file)).rotate().png().toBuffer();
  if (angle) buf = await sharp(buf).rotate(angle).png().toBuffer();
  if (blurs?.length) {
    const patches = await Promise.all(blurs.map(async (r) => ({ input: await sharp(buf).extract(r).blur(18).toBuffer(), left: r.left, top: r.top })));
    buf = await sharp(buf).composite(patches).png().toBuffer();
  }
  const source = region ? sharp(buf).extract(region) : sharp(buf);
  await emit(key, source.resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }));
}

// 2026-12-14 に、依頼者（織田さん）経由で受け取った会社の LINE アルバム3つ（給湯器の工事。受け取ったときは public/ に置かれていたので、
// assets/line/2026-12-14/<アルバム>/NN.jpg に移した。元のファイル名との対応は、同じフォルダの index.json）。
// 施工事例は給湯器専門サイトが載せる（同じ事例をこのサイトに書かない）。このサイトでは、エコキュートのページの写真（生成したイメージ）を、
// 「R8.12.11 電温→エコキュート」の写真に替えるのにだけ使う。ご近所の家・通路のお客様の物・左下の橙色の物は、切り出す範囲の外。
const ALBUM_2026_12_14 = [
  // 15：交換したあとの貯湯ユニットとヒートポンプユニット。冒頭の写真の枠（4:5）に合わせて切り出す。
  // 右の端（x 650 より右）に、通路のお客様の物とご近所の家が写るので、貯湯ユニットの右の側面が少し切れる位置で止める
  ["2026-12-11-electric-to-ecocute/15.jpg", "works/ecocute-from-electric-heater-after", { left: 0, top: 130, width: 645, height: 806 }],
  // 01：交換する前の東芝の電気温水器。本文の写真の枠（4:5）に合わせて切り出す。右のご近所の家・灯油の容器と、下の地面に置かれた部材は外す
  ["2026-12-11-electric-to-ecocute/01.jpg", "works/ecocute-from-electric-heater-before", { left: 40, top: 140, width: 720, height: 900 }],
];
for (const [file, key, region] of ALBUM_2026_12_14) {
  const source = sharp(path.join(lineDir, "2026-12-14", file)).rotate().extract(region);
  await emit(key, source.resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }));
}

// 2026-12-18 に、依頼者（織田さん）経由で受け取った会社の LINE アルバム「施工写真」（5つの現場の写真が1つのアルバムに入っていた。
// 受け取ったときは public/ に置かれていたので、assets/line/2026-12-18/<現場>/NN.jpg に分けて移した。元のファイル名との対応と、
// 会社の LINE のノートの題名（お客様の名前・番地は除いた）は、同じフォルダの index.json）。
// このサイトで使うのは「トイレ排水弁取替」（2026-12-16・横浜市戸塚区）だけ。エアコン2台の入れ替え・エコキュート・TES の工事は、
// それぞれの専門サイトが載せる。相模原のエコキュートの現地調査は、工事の写真ではないので、どのサイトでも施工事例にしない。
const ALBUM_2026_12_18 = [
  // 02：取り替える前のタンクの全体（表紙）。下の床に敷いた黄色い養生マット（英字の柄）を切り落とす
  ["2026-12-16-toilet-flush-valve/02.jpg", "works/toilet-flush-valve-before-tank", { left: 100, top: 60, width: 1377, height: 885 }],
  // 01・03：取り替える前のタンクの中を、近くから（写真の全体を使う）
  ["2026-12-16-toilet-flush-valve/01.jpg", "works/toilet-flush-valve-before-inside"],
  ["2026-12-16-toilet-flush-valve/03.jpg", "works/toilet-flush-valve-before-parts"],
  // 04・06：作業中。上の壁紙と、下の床・養生マット・布の袋・タンクの表のラベルを切り落とし、2枚を同じ縦横の比にそろえる
  ["2026-12-16-toilet-flush-valve/04.jpg", "works/toilet-flush-valve-work-front", { left: 0, top: 150, width: 1477, height: 790 }],
  ["2026-12-16-toilet-flush-valve/06.jpg", "works/toilet-flush-valve-work-side", { left: 0, top: 160, width: 1477, height: 790 }],
  // 使わない：05（タンクの中の部品を寄って撮ったもの。取り替える前の部品か、新しい部品かが写真だけでは言えない）、
  // 07（養生マットの上の、袋に入ったゴムの部品）
];
for (const [file, key, region] of ALBUM_2026_12_18) {
  let source = sharp(path.join(lineDir, "2026-12-18", file)).rotate();
  if (region) source = source.extract(region);
  await emit(key, source.resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }));
}

// 2026-12-25 に受け取った写真（太陽光発電の工事20枚と、LINE アルバム「エアコン修理」16枚）。
// 元の写真は assets/line/2026-12-25/<工事>/NN.jpg（元のファイル名との対応は同じフォルダの index.json）。
// 屋根の写真はご近所の家と街並みを、室内の写真は家具・置いてある物を切り落とす。masks は、銘板の製造番号と二次元コード（元の写真の座標）
const ALBUM_2026_12_25 = [
  ["solar-power-conditioner/322.jpg", "works/solar-roof-panels", { left: 380, top: 330, width: 1097, height: 778 }],
  ["solar-power-conditioner/321.jpg", "works/solar-roof-wiring", { left: 260, top: 350, width: 1140, height: 758 }],
  ["solar-power-conditioner/317.jpg", "works/solar-power-conditioner", { left: 220, top: 240, width: 888, height: 666 }],
  ["solar-power-conditioner/324.jpg", "works/solar-power-conditioner-label", { left: 350, top: 400, width: 720, height: 480 }, [{ left: 632, top: 800, width: 226, height: 54 }, { left: 862, top: 766, width: 84, height: 82 }]],
  ["solar-power-conditioner/310.jpg", "works/solar-switchboard-wiring", { left: 160, top: 100, width: 1190, height: 893 }],
  ["solar-power-conditioner/316.jpg", "works/solar-switchboard-after", { left: 340, top: 200, width: 1000, height: 750 }],
  ["aircon-repair/15.jpg", "works/aircon-repair-flare", { left: 0, top: 700, width: 3024, height: 2268 }],
  ["aircon-repair/02.jpg", "works/aircon-repair-frost", { left: 150, top: 600, width: 958, height: 718 }],
  ["aircon-repair/16.jpg", "works/aircon-repair-old-valve", { left: 900, top: 1300, width: 3384, height: 2538 }],
  ["aircon-repair/11.jpg", "works/aircon-repair-duct", { left: 1000, top: 1000, width: 2600, height: 3400 }],
  ["aircon-repair/09.jpg", "works/aircon-repair-hose", { left: 0, top: 700, width: 3024, height: 2268 }],
];
for (const [file, key, region, masks = []] of ALBUM_2026_12_25) {
  let buf = await sharp(path.join(lineDir, "2026-12-25", file)).rotate().png().toBuffer();
  for (const m of masks) {
    const small = await sharp(buf).extract(m).resize(Math.max(2, Math.round(m.width / 16)), Math.max(2, Math.round(m.height / 16)), { kernel: "cubic" }).toBuffer();
    const patch = await sharp(small).resize(m.width, m.height, { kernel: "cubic" }).blur(2).png().toBuffer();
    buf = await sharp(buf).composite([{ input: patch, left: m.left, top: m.top }]).png().toBuffer();
  }
  await emit(key, sharp(buf).extract(region).resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }));
}

/* ------------------------------------------------------------------ */
/* 4. 会社の写真・出典の表示が必要な写真                                */
/* ------------------------------------------------------------------ */
// 代表の写真（代表ご本人から受領。2026-10-09）
await emit("company/representative", sharp(path.join(lineDir, "representative.jpg")).rotate().resize({ width: 1000, withoutEnlargement: true }), { quality: 88 });
// LINE 公式アカウントの QR コード（会社から受領）。読み取りやすさを保つため、写真のような圧縮をせず PNG のまま書き出す
{
  const out = path.join(OUT, "brand", "line-qr.png");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const info = await sharp(path.join(lineDir, "line-qr-green.png")).flatten({ background: "#ffffff" }).png({ compressionLevel: 9, palette: true, colours: 32 }).toFile(out);
  manifest["brand/line-qr"] = { src: "/images/brand/line-qr.png", width: info.width, height: info.height };
}
// 表札（下の段の「株式会社 横浜総合住設」の部分）
await emit("company/nameplate", sharp(path.join(ROOT, "assets", "source", "S__49709077_0.jpg")).rotate().extract({ left: 120, top: 880, width: 820, height: 200 }));
// 戸塚駅周辺の空撮（横浜市オープンデータ・CC BY 4.0）
await emit("area/totsuka-aerial", sharp(path.join(ROOT, "assets", "stock", "totsuka-station-area.jpg")).resize({ width: 2000 }), { quality: 80 });
// みなとみらいの夜景（akumach・CC BY 2.0）
await emit("area/yokohama-minatomirai", sharp(path.join(ROOT, "assets", "stock", "minato-mirai-in-blue.jpg")).extract({ left: 0, top: 560, width: 3840, height: 2011 }).resize({ width: 2000 }), { quality: 80 });
// 相模原麻溝公園の展望台から見た、県立相模原公園（Y Sekiai・CC BY-SA 4.0）。左端はガラスの映り込みがあるので切り落とす
await emit("area/sagamihara-park", sharp(path.join(ROOT, "assets", "stock", "sagamihara-park-from-green-tower.jpg")).extract({ left: 470, top: 0, width: 1450, height: 900 }), { quality: 82 });

/* ------------------------------------------------------------------ */
/* 4'. Codex（ChatGPT の画像生成）で作ったイラスト（assets/ai/*.png）     */
/* ------------------------------------------------------------------ */
// 白い地を透明にして（外周からつながる白だけ。器の中の白は残す）、余白を詰めて書き出す。
// 何を作ったか・プロンプトは docs/IMAGE_SOURCES.md の「AI で作ったイラスト」の表。作り方の決まりは CLAUDE.md。
const AI_WIDE = { "house-overview": 1600 };
const aiDir = path.join(ROOT, "assets", "ai");
if (fs.existsSync(aiDir)) {
  for (const file of fs.readdirSync(aiDir).filter((f) => f.endsWith(".png")).sort()) {
    const name = file.replace(/\.png$/, "");
    const { data, info } = await sharp(path.join(aiDir, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: W, height: H } = info;
    const px = (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    const nearWhite = (i) => Math.min(...px(i)) >= 236;
    // 1) 外周から、白に近い画素をたどる（器の中の白・光の部分は外周とつながっていないので残る）
    const bg = new Uint8Array(W * H);
    const stack = [];
    for (let x = 0; x < W; x++) stack.push(x, (H - 1) * W + x);
    for (let y = 0; y < H; y++) stack.push(y * W, y * W + W - 1);
    while (stack.length) {
      const i = stack.pop();
      if (bg[i] || !nearWhite(i)) continue;
      bg[i] = 1;
      const x = i % W;
      if (x > 0) stack.push(i - 1);
      if (x < W - 1) stack.push(i + 1);
      if (i >= W) stack.push(i - W);
      if (i < W * (H - 1)) stack.push(i + W);
    }
    // 2) 背景は透明に。背景に接する2画素ぶんの縁は、白を抜いた色に直す（色のついた地に置いても白いふちが出ない）
    const edge = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (bg[i]) continue;
      const x = i % W;
      const y = Math.floor(i / W);
      outer: for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          if (bg[yy * W + xx]) {
            edge[i] = 1;
            break outer;
          }
        }
    }
    for (let i = 0; i < W * H; i++) {
      if (bg[i]) {
        data[i * 4 + 3] = 0;
        continue;
      }
      if (!edge[i]) continue;
      const [r, g, b] = px(i);
      const a = Math.max(255 - r, 255 - g, 255 - b) / 255;
      if (a <= 0) {
        data[i * 4 + 3] = 0;
        continue;
      }
      data[i * 4] = Math.round((r - 255 * (1 - a)) / a);
      data[i * 4 + 1] = Math.round((g - 255 * (1 - a)) / a);
      data[i * 4 + 2] = Math.round((b - 255 * (1 - a)) / a);
      data[i * 4 + 3] = Math.round(a * 255);
    }
    const width = AI_WIDE[name] ?? 480;
    const trimmed = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer();
    await emit(`ai/${name}`, sharp(trimmed).resize({ width, height: width, fit: "inside", withoutEnlargement: true }), { quality: 86 });
  }
}

/* ------------------------------------------------------------------ */
/* 4''. 給湯器専門サイトの素材（assets/boiler/）                         */
/* ------------------------------------------------------------------ */
// 専門サイト（同じ会社。c:\projects\yokohamatotalhousingsolutions-boiler）の public/images/ai/ から写したもの。
// 案内役の「ゆげまる」と、泡の背景。専門サイトへの案内（components/sections/SpecialtySiteBanner.tsx）だけに使う
const boilerDir = path.join(ROOT, "assets", "boiler");
if (fs.existsSync(boilerDir)) {
  for (const name of ["mascot-wave", "mascot-point", "mascot-ok"]) {
    await emit(`boiler/${name}`, sharp(path.join(boilerDir, `${name}.webp`)).resize({ width: 320, withoutEnlargement: true }), { quality: 86 });
  }
  await emit("boiler/bubbles", sharp(path.join(boilerDir, "hero-bubbles.webp")).resize({ width: 1200, withoutEnlargement: true }), { quality: 72 });
}

/* ------------------------------------------------------------------ */
/* 4'''. 練馬区の太陽光発電・蓄電池のサイトの素材（assets/solar/）      */
/* ------------------------------------------------------------------ */
// 専門サイト（同じ会社。c:\projects\yokohama-sogo-jusetsu-solar-nerima）の public/images/ から写したもの（2026-10-26）。
// 案内役の「ひなたまる」（mascot/*.webp）と、晴れた住宅地の絵（illust/hero-town.jpg）。専門サイトへの案内だけに使う
const solarDir = path.join(ROOT, "assets", "solar");
if (fs.existsSync(solarDir)) {
  for (const name of ["mascot-wave", "mascot-point", "mascot-ok", "mascot-battery"]) {
    await emit(`solar/${name}`, sharp(path.join(solarDir, `${name}.webp`)).resize({ width: 320, withoutEnlargement: true }), { quality: 86 });
  }
  await emit("solar/town", sharp(path.join(solarDir, "hero-town.jpg")).resize({ width: 1200, withoutEnlargement: true }), { quality: 72 });
}

/* ------------------------------------------------------------------ */
/* 4''''. エアコン・空調工事の専門サイトの素材（assets/aircon/）        */
/* ------------------------------------------------------------------ */
// 専門サイト（同じ会社。c:\projects\yokohama-sogo-jusetsu-aircon）の public/images/mascot/ から写したもの（2026-11-04）。
// 案内役の「そよまる」。背景の絵は無い（専門サイトの淡い水色と浅い波は CSS で描く。app/globals.css の .aircon-banner-bg）。
// 専門サイトへの案内（components/sections/SpecialtySiteBanner.tsx）だけに使う
const airconDir = path.join(ROOT, "assets", "aircon");
if (fs.existsSync(airconDir)) {
  for (const name of ["mascot-wave", "mascot-point", "mascot-ok"]) {
    await emit(`aircon/${name}`, sharp(path.join(airconDir, `${name}.webp`)).resize({ width: 320, withoutEnlargement: true }), { quality: 86 });
  }
}

/* ------------------------------------------------------------------ */
/* 5. SNS 共有用の画像（1200×630）                                      */
/* ------------------------------------------------------------------ */
const ogBase = await sharp(path.join(photoDir, photoFiles.find((f) => f.endsWith("17_34_34-1.png"))))
  .resize(1200, 630, { fit: "cover", position: "right" })
  .toBuffer();
const mark = await sharp(path.join(OUT, "brand", "logo-mark-dark.png")).resize({ height: 132 }).toBuffer();
const FONT = "'Yu Gothic UI','Yu Gothic','Meiryo','Hiragino Sans',sans-serif";
const ogOverlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#020b24" stop-opacity="0.96"/>
      <stop offset="0.55" stop-color="#071a45" stop-opacity="0.86"/>
      <stop offset="1" stop-color="#071a45" stop-opacity="0.25"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <polygon points="0,612 1200,612 1200,630 0,630" fill="#0d57e6"/>
  <text x="250" y="124" font-family="'Century Gothic','Segoe UI',sans-serif" font-size="46" letter-spacing="9" fill="#ffffff">YOKOHAMA</text>
  <text x="252" y="160" font-family="'Century Gothic','Segoe UI',sans-serif" font-size="21" letter-spacing="4" fill="#c9d3e6">Total Housing Solutions</text>
  <text x="80" y="318" font-family="${FONT}" font-size="64" font-weight="700" fill="#ffffff">住まいのことなら、</text>
  <text x="80" y="404" font-family="${FONT}" font-size="64" font-weight="700" fill="#ffffff">まとめて<tspan fill="#4db8ff">ヨコジュウ</tspan>へ。</text>
  <text x="82" y="486" font-family="${FONT}" font-size="29" font-weight="700" fill="#ffffff">株式会社 横浜総合住設</text>
  <text x="82" y="534" font-family="${FONT}" font-size="25" fill="#d5ddec">横浜市戸塚区の住宅設備・リフォーム</text>
</svg>`);
await sharp(ogBase)
  .composite([
    { input: ogOverlay, left: 0, top: 0 },
    { input: mark, left: 76, top: 56 },
  ])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(path.join(ROOT, "public", "og-image.jpg"));

/* ------------------------------------------------------------------ */
/* 6. 一覧を書き出す                                                    */
/* ------------------------------------------------------------------ */
// ロゴ（scripts/prepare-brand.mjs が作る）も一覧に入れる
for (const f of ["logo-mark", "logo-mark-dark", "logo-square"]) {
  const m = await sharp(path.join(OUT, "brand", `${f}.png`)).metadata();
  manifest[`brand/${f}`] = { src: `/images/brand/${f}.png`, width: m.width, height: m.height };
}
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
fs.mkdirSync(path.join(ROOT, "data"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "data", "images.generated.json"), JSON.stringify(sorted, null, 2) + "\n");
const total = Object.keys(sorted).length;
let bytes = 0;
for (const v of Object.values(sorted)) bytes += fs.statSync(path.join(ROOT, "public", v.src)).size;
console.log(`${total} 枚を書き出しました（合計 ${(bytes / 1024 / 1024).toFixed(1)} MB）`);
