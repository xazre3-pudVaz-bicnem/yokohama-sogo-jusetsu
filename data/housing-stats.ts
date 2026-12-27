import type { SourceRef, StatChart } from "./services/types";

/**
 * 戸塚区の持ち家についての統計（令和5年住宅・土地統計調査）。
 *
 * 出どころ … 総務省の「令和5年住宅・土地統計調査」（2023年10月1日現在）のうち、横浜市が区ごとに公開している表（2026-12-27 に取得）。
 *   ・第156-2表 住宅の建築の時期(9区分)、2019年以降の住宅の増改築・改修工事等(8区分)別持ち家数（kouzou.files/g156_2.xlsx）
 *   ・第157-2表 住宅の建て方(4区分)、構造(3区分)、2019年以降の住宅の増改築・改修工事等(8区分)別持ち家数（g157_2.xlsx）
 *   ・第25-2表 住宅の種類(2区分)、住宅の所有の関係(2区分)、建て方(4区分)、高齢者等のための設備状況(14区分)別住宅数（jutaku-setai.files/e025_2.xlsx）
 *   ・第30-2表 住宅の種類(2区分)、住宅の所有の関係(2区分)、建築の時期(9区分)、省エネルギー設備等(7区分)別住宅数（jutaku-setai.files/e030_2.xlsx）
 * 標本調査から推計した数字なので、内訳を足しても合計と一致しないことがある（建築の時期が分からない住宅もある）。
 * 割合は、このファイルで割り算して整数に丸める（文章に書く割合も、ここの数字から計算したもの）。
 * 数字を直したら、docs/VERIFIED_FACTS.md の「戸塚区の持ち家の改修と設備の統計（2023年の調査）」も直す。次の調査は5年ごと（令和10年）。
 */
const CHECKED = "2026-12-27";

export const HOUSING_SURVEY_SOURCES = {
  works: {
    label: "横浜市 令和5年住宅・土地統計調査（住宅の構造等に関する集計）",
    url: "https://www.city.yokohama.lg.jp/city-info/yokohamashi/tokei-chosa/portal/kekka/jutaku/r05/kouzou.html",
    checkedAt: CHECKED,
  },
  equipment: {
    label: "横浜市 令和5年住宅・土地統計調査（住宅及び世帯に関する基本集計）",
    url: "https://www.city.yokohama.lg.jp/city-info/yokohamashi/tokei-chosa/portal/kekka/jutaku/r05/jutaku-setai.html",
    checkedAt: CHECKED,
  },
} satisfies Record<string, SourceRef>;

/** 戸塚区の持ち家の数（戸） */
const OWNED = 82_970;

/** 2019年から2023年9月までに、工事をした持ち家の数（戸）。1軒で2つ以上の工事をした家は、それぞれに数えられている */
const WORKS_SINCE_2019 = {
  water: 12_600, // 台所・トイレ・浴室・洗面所の改修工事
  exterior: 9_900, // 屋根・外壁等の改修工事
  interior: 6_260, // 天井・壁・床等の内装の改修工事
  extension: 1_830, // 増築・間取りの変更
  insulation: 1_770, // 窓・壁等の断熱・結露防止工事
  structure: 740, // 壁・柱・基礎等の補強工事
};

/** 建った時期ごとの持ち家の数と、そのうち 2019年以降に水まわりを直した数（戸） */
const WATER_BY_AGE = [
  { label: "1980年まで", owned: 4_020 + 11_110, water: 830 + 2_770 },
  { label: "1981〜1990年", owned: 14_490, water: 2_960 },
  { label: "1991〜2000年", owned: 14_080, water: 2_950 },
  { label: "2001〜2010年", owned: 11_190 + 9_000, water: 1_340 + 680 },
  { label: "2011〜2020年", owned: 7_250 + 6_790, water: 230 + 370 },
];

/** 建った時期ごとの持ち家の数と、そのうち 2019年以降に天井・壁・床などの内装を直した数（戸） */
const INTERIOR_BY_AGE = [
  { label: "1980年まで", owned: 4_020 + 11_110, interior: 350 + 1_530 },
  { label: "1981〜1990年", owned: 14_490, interior: 1_590 },
  { label: "1991〜2000年", owned: 14_080, interior: 1_120 },
  { label: "2001〜2010年", owned: 11_190 + 9_000, interior: 510 + 270 },
  { label: "2011〜2020年", owned: 7_250 + 6_790, interior: 70 + 240 },
];

/** 持ち家（専用住宅）の浴室の設備（戸） */
const BATH_EQUIPMENT = {
  house: { total: 45_320, heater: 15_370, lowTub: 12_680, handrail: 14_470 },
  apartment: { total: 36_780, heater: 20_400, lowTub: 17_560, handrail: 17_460 },
};

/** 建った時期ごとの持ち家の数と、二重のサッシか複層ガラスの窓がひとつも無い家の数（戸） */
const WINDOW_BY_AGE = [
  { label: "1980年まで", owned: 4_020 + 11_110, none: 3_220 + 7_780 },
  { label: "1981〜1990年", owned: 14_490, none: 10_780 },
  { label: "1991〜2000年", owned: 14_080, none: 9_900 },
  { label: "2001〜2010年", owned: 11_190 + 9_000, none: 5_900 + 4_160 },
  { label: "2011〜2020年", owned: 7_250 + 6_790, none: 2_460 + 2_900 },
];

const pct = (n: number, d: number) => Math.round((n / d) * 100);
const SURVEY = "令和5年住宅・土地統計調査（総務省。2023年10月1日現在）の、戸塚区の数字です。標本調査から推計した数です。";

/** リフォームのページ：戸塚区の持ち家で行われた工事の数 */
export const totsukaWorksChart: StatChart = {
  caption: "戸塚区の持ち家で、2019年から2023年9月までに行われた工事",
  series: ["工事をした家"],
  unit: "戸",
  rows: [
    { label: "台所・トイレ・浴室・洗面所", values: [WORKS_SINCE_2019.water] },
    { label: "屋根・外壁など", values: [WORKS_SINCE_2019.exterior] },
    { label: "天井・壁・床などの内装", values: [WORKS_SINCE_2019.interior] },
    { label: "増築・間取りの変更", values: [WORKS_SINCE_2019.extension] },
    { label: "窓・壁などの断熱、結露の防止", values: [WORKS_SINCE_2019.insulation] },
  ],
  note: `${SURVEY}持ち家は約${Math.round(OWNED / 1000) / 10}万戸。2つ以上の工事をした家は、それぞれに数えています。`,
};

/** キッチンのページ：建った時期ごとの、水まわりを直した家の割合 */
export const totsukaWaterByAgeChart: StatChart = {
  caption: "戸塚区の持ち家のうち、2019年から2023年9月までに水まわりを直した家の割合（建った時期ごと）",
  series: ["水まわりを直した家"],
  unit: "%",
  rows: WATER_BY_AGE.map((r) => ({ label: r.label, values: [pct(r.water, r.owned)] })),
  note: `水まわりは、台所・トイレ・浴室・洗面所の改修工事のことです。${SURVEY}`,
};

/** 壁紙・床のページ：建った時期ごとの、内装を直した家の割合 */
export const totsukaInteriorByAgeChart: StatChart = {
  caption: "戸塚区の持ち家のうち、2019年から2023年9月までに内装を直した家の割合（建った時期ごと）",
  series: ["内装を直した家"],
  unit: "%",
  rows: INTERIOR_BY_AGE.map((r) => ({ label: r.label, values: [pct(r.interior, r.owned)] })),
  note: `内装は、天井・壁・床などの改修工事のことです。${SURVEY}`,
};

/** 浴室のページ：浴室の設備がある家の割合（一戸建てとマンション） */
export const totsukaBathChart: StatChart = {
  caption: "戸塚区の持ち家で、浴室に次の設備がある家の割合",
  series: ["一戸建て", "マンションなどの共同住宅"],
  unit: "%",
  rows: [
    { label: "浴室暖房乾燥機", values: [pct(BATH_EQUIPMENT.house.heater, BATH_EQUIPMENT.house.total), pct(BATH_EQUIPMENT.apartment.heater, BATH_EQUIPMENT.apartment.total)] },
    { label: "またぎやすい高さの浴槽", values: [pct(BATH_EQUIPMENT.house.lowTub, BATH_EQUIPMENT.house.total), pct(BATH_EQUIPMENT.apartment.lowTub, BATH_EQUIPMENT.apartment.total)] },
    { label: "浴室の手すり", values: [pct(BATH_EQUIPMENT.house.handrail, BATH_EQUIPMENT.house.total), pct(BATH_EQUIPMENT.apartment.handrail, BATH_EQUIPMENT.apartment.total)] },
  ],
  note: SURVEY,
};

/** 窓のページ：建った時期ごとの、断熱の窓がひとつも無い家の割合 */
export const totsukaWindowChart: StatChart = {
  caption: "戸塚区の持ち家のうち、二重のサッシや複層ガラスの窓がひとつも無い家の割合（建った時期ごと）",
  series: ["断熱の窓が無い家"],
  unit: "%",
  rows: WINDOW_BY_AGE.map((r) => ({ label: r.label, values: [pct(r.none, r.owned)] })),
  note: `内窓を付けた窓は「二重のサッシ」に入り、内側が障子の窓は入りません。${SURVEY}`,
};

/** 戸塚区のページ：持ち家が建った時期 */
export const totsukaAgeChart: StatChart = {
  caption: "戸塚区の持ち家が建った時期（一戸建てとマンションの合計）",
  series: ["持ち家"],
  unit: "戸",
  rows: [...WATER_BY_AGE.map((r) => ({ label: r.label, values: [r.owned] })), { label: "2021〜2023年9月", values: [3_920] }],
  note: `建った時期が分からない住宅は、入っていません。${SURVEY}`,
};
