import type { CSSProperties, ReactNode } from "react";
import { loadDefaultJapaneseParser } from "budoux";
import { Chunks } from "@/components/ui/Chunks";

/**
 * 日本語の見出しを文節ごとに区切り、文節の途中では折り返さないようにする。
 *   「給湯器・エコキュートで、できること。」→「給湯器・」「エコキュートで、」「できる」「こと。」
 * 区切った1つずつを inline-block（.ib）にするので、折り返しは必ず文節の間で起きる。
 *
 * - 区切りは BudouX（文節を見分ける小さな辞書）で、サーバー側で行う。ブラウザに JS は送らない。
 *   このファイルを "use client" のコンポーネントから読み込まないこと（辞書がブラウザ側に入ってしまう）。
 *   "use client" の部品では、区切った結果（phrases()）をサーバー側から渡すか、手で区切って Chunks（components/ui/Chunks.tsx）に渡す。
 * - 使うのは、見出し・カードの題名と、ボタン・矢印つきのリンク・メニュー・ページ内の目次・札などの短い文字。本文の段落には使わない。
 *   （app/globals.css の `word-break: auto-phrase` は Chrome だけに効く。Safari では、包まないと「見積／もり」「リフォー／ム」と語の途中で折れる。2026-12-23）
 * - ボタン・矢印つきのリンクなど flex の箱の中では、<span><Phrase>…</Phrase></span> と1つの span にまとめる。
 * - 文字列・数（と、それだけの並び。<Phrase>{name}のコラム（{count}本）</Phrase> など）を区切る。要素が混ざっていれば
 *   （すでに <span className="ib"> で区切ってある見出しなど）、そのまま返す。
 */
const parser = loadDefaultJapaneseParser();
/** 単語の辞書（Node に標準で入っている）。BudouX の区切りが単語の途中に来ていないかを、これでも確かめる。毎日増えるコラムの題名は、KEEP に語を足して回れないため */
const dictionary = new Intl.Segmenter("ja", { granularity: "word" });

/**
 * 文節に分ける。
 * - 「・」「／」「｜」「〜」と「──」の後ろ、空白の後ろ、全角の開き括弧の手前でも区切る（BudouX はここで区切らないことがある）
 * - 数字や英字の途中（「昭和1｜4年」のような誤った区切り）、閉じ括弧・句読点・「/」「──」「など」の手前、開き括弧の後ろでは区切らない
 * - 英数字にはさまれた「/」、数の幅の「〜」（「400〜600kg」）では区切らない
 * - 単語の途中（「落と｜して」「はが｜す」）では区切らない（wordRanges）。辞書でも見分けられない語は、KEEP に足す
 * - 見出しの番号（「1. 」）は後ろの文節と、数や金額の後の単位（「35.79 km²」「10万円／台」）は前の数と、ひとまとめにする
 * - 1行に収まらないほど長い文節だけ、決まった語の前で区切る（BREAK_BEFORE_IF_LONG）
 * 給湯器の専門サイトの components/ui/Phrase.tsx と同じ考え方（2026-12-23 にそろえた。語の一覧と細かい決まりは、このサイトの見出しに合わせてある）
 */
export function phrases(text: string): string[] {
  const chunks: string[] = [];
  for (const c of parser
    .parse(text)
    .flatMap((chunk) => chunk.split(/(?<=・)|(?<=──\s)|(?<=[／/｜〜～])|(?<=\s)(?=\S)|(?=[（【［])/))
    .filter((c) => c !== "")) {
    // 空白だけの区切りは、前の文節の後ろに付ける（空の塊を作らない）
    if (!c.trim() && chunks.length) chunks[chunks.length - 1] += c;
    else if (chunks.length === 1 && !chunks[0].trim()) chunks[0] += c;
    else chunks.push(c);
  }

  // 途中で区切ってはいけない語の範囲（文字の位置）
  const keep = wordRanges(text);
  for (const word of KEEP) {
    for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) keep.push([at, at + word.length]);
  }

  const out: string[] = [];
  let pos = 0; // いま見ている文節の、先頭の文字の位置
  for (const c of chunks) {
    const prev = out[out.length - 1];
    if (prev !== undefined) {
      const insideWord = (/[0-9A-Za-z.,]$/.test(prev) && /^[0-9A-Za-z.,%]/.test(c)) || (/[0-9A-Za-z]\/$/.test(prev) && /^[0-9A-Za-z]/.test(c));
      const range = /[0-9][〜～]$/.test(prev) && /^[0-9]/.test(c);
      const numbering = /^[0-9]{1,2}\.\s$/.test(prev);
      const unit = /[0-9]\s$/.test(prev) && /^(?:[kcm]?m|kWh?|kg|L)(?![A-Za-z])/.test(c);
      const perUnit = /円分?／$/.test(prev) && /^(?:台|戸|か所|箇所|年|月|人|回|件|本|枚|㎡|k?W)/.test(c);
      const badStart = /^(?:[、。，．・：；）」』】〕？！ー〜～％／｜/─]|など)/.test(c);
      const badEnd = /[（「『【〔]$/.test(prev);
      const insideKeep = keep.some(([from, to]) => from < pos && pos < to);
      if (insideWord || range || numbering || unit || perUnit || badStart || badEnd || insideKeep || insideCompoundVerb(prev, c)) {
        out[out.length - 1] = prev + c;
        pos += c.length;
        continue;
      }
    }
    out.push(c);
    pos += c.length;
  }
  // 空白で区切ったために、助詞だけ（ひらがな1〜2字と、句読点）が離れたときは、前に戻す（「ECO ONE の」「LINE で」「ECO ONE が、」）
  for (let i = out.length - 1; i > 0; i--) {
    if (/\s$/.test(out[i - 1]) && /^[ぁ-ゖ]{1,2}[、。]?\s*$/.test(out[i])) {
      out[i - 1] += out[i];
      out.splice(i, 1);
    }
  }
  // 1行に収まらないほど長い文節だけ、決まった語の前で区切る
  for (let i = 0; i < out.length; i++) {
    for (const [w, longer] of BREAK_BEFORE_IF_LONG) {
      const at = typeof w === "string" ? out[i].indexOf(w) : out[i].search(w);
      if (at > 0 && out[i].trim().length > longer) out.splice(i, 1, out[i].slice(0, at), out[i].slice(at));
    }
  }
  return out;
}

/**
 * 表の列の名前など、細い列に入れる短い文字の区切り。1行に入らない長い文節（既定は7文字より長いもの）は、単語の間でも区切る
 * （「エコキュート｜からの｜交換」「ヒートポンプ｜ユニットの｜型番」）。1文字の語（の・的）の前、括弧の内側、1行に入るカタカナの語の途中では区切らない。
 */
export function labelParts(text: string, max = 7): string[] {
  return phrases(text).flatMap((phrase) => {
    if (longestEm(phrase) <= max) return [phrase];
    const out: string[] = [];
    for (const { segment: word } of dictionary.segment(phrase)) {
      const prev = out[out.length - 1];
      const kana = prev && /^[ァ-ヺー]/.test(word) ? (/[ァ-ヺー]+$/.exec(prev)?.[0] ?? "") : "";
      const oneWord = kana !== "" && (kana + (/^[ァ-ヺー]+/.exec(phrase.slice(out.join("").length))?.[0] ?? "")).length <= max;
      if (prev !== undefined && (word.trim().length < 2 || oneWord || /[（「『【]$/.test(prev))) out[out.length - 1] = prev + word;
      else out.push(word);
    }
    return out;
  });
}

const longestEm = (s: string) => [...s.trim()].reduce((w, ch) => w + (/[\u0020-\u00ff]/.test(ch) ? 0.62 : 1), 0);

/**
 * 辞書で1つの単語になっている範囲（文字の位置）。この途中では区切らない。
 * 助詞で始まるもの（「について」「として」「にあたる」）は、助詞のすぐ後ろで折り返してよいので、最初の1字を除く。
 */
function wordRanges(text: string): [number, number][] {
  return [...dictionary.segment(text)]
    .filter((s) => s.isWordLike && s.segment.length > 1 && !s.segment.includes("・"))
    .map((s) => [s.index + (/^[はがをにでとのもへやな]/.test(s.segment) ? 1 : 0), s.index + s.segment.length]);
}

/**
 * 動詞が2つつながった語（「打ち｜替え」「絞り｜込む」「洗い｜流す」）の途中か。「白い｜粉」「高い｜所」「少し｜待つ」のような、形容詞・副詞の後ろは含めない
 */
function insideCompoundVerb(prev: string, next: string): boolean {
  return /(?:[一-龠][りきちみぎびけせめれげべ]|[使洗思吸買払扱追]い|[考数植据]え)$/.test(prev) && /^[一-龠][ぁ-ん]/.test(next);
}

/**
 * いちばん長い文節の幅（em）。全角は 1em、半角は 0.62em に、字間（tracking。em）を足した見積もり（少し広めに見る）。
 * 見出しの文字を「いちばん長い文節が、見出しの幅に収まる大きさ」までに抑えるのに使う（SectionHeading）。
 */
export function longestPhraseEm(text: string, tracking = 0): number {
  return Math.max(0, ...phrases(text).map((c) => [...c.trim()].reduce((w, ch) => w + (/[\u0020-\u00ff]/.test(ch) ? 0.62 : 1) + tracking, 0)));
}

/**
 * h1（.h-page）の文字を、いちばん長い文節が、狭い画面（幅 320px）でも1行に入る大きさに抑える style（--fit）。
 * 長い文節（10em 超。「みらいエコ住宅2026の」）があるときだけ返す。その文節が入る幅の画面では、ふつうの大きさのまま。
 */
export function fitToScreen(title: string): CSSProperties | undefined {
  const em = longestPhraseEm(title, 0.01);
  return em > 10 ? ({ "--fit": `calc((100vw - 2.5rem) / ${(em * 1.06).toFixed(2)})` } as CSSProperties) : undefined;
}

/**
 * 文節がこの字数より長いときだけ、この語の前で折り返してよい（[語, 字数]）。短い文節は1つのまま。
 * 「横浜グリーンエネルギーパートナーシップ事業」「先進的窓リノベ2026事業の」のように、1つの文節として返る長い語を、狭い画面で語の途中で折らないため。
 */
const BREAK_BEFORE_IF_LONG: [string | RegExp, number][] = [
  [/(?<=住宅用)太陽光/, 11],
  ["パートナーシップ", 10],
  [/\d{4}(?=事業)/, 9],
  ["補助制度", 10],
  ["リフォーム", 11],
  [/(?<=ハイブリッド)給湯/, 8],
  [/(?<=ヒートポンプ)ユニット/, 10],
  [/(?<=カップボード)設置/, 9],
  // 問いの終わりなどの、長い言い回し（幅 320px の「よくある質問」に入らない）。「カバーだけ｜付けられますか？」「流しては｜いけないのですか？」
  [/(?<=だけ)[一-龠]/, 11],
  [/(?<=ては)いけない/, 11],
  [/(?<=れば)よい/, 11],
  [/(?<=も)できます/, 11],
  [/(?<=日)以前/, 12],
];

/**
 * BudouX が途中で区切ってしまう語（住宅設備の用語が中心）。ここに挙げた語の途中では折り返さない。
 * 見出しを足したら npx tsx scripts/phrase-check.ts --show で区切りを確かめ、おかしな区切りがあれば足す。
 */
const KEEP = [
  "窓の断熱",
  "かながわ",
  "におい",
  "はしご",
  "明るい",
  "電気自動車",
  "その他",
  "ひとまとめ",
  "見た目",
  "一体型",
  "立ち座り",
  "下塗り",
  "中塗り",
  "上塗り",
  "塗り替え",
  "切り替え",
  "張り替え",
  "取り替え",
  "入れ替え",
  "買い替え",
  "付け替え",
  "取り付け",
  "取り外し",
  "後付け",
  "追いだき",
  "お湯はり",
  "お湯切れ",
  "立ち消え",
  "組み合わせ",
  "お問い合わせ",
  "お見積もり",
  "見積もり",
  "お引き渡し",
  "仕上がり",
  "ひび割れ",
  "水まわり",
  "外まわり",
  "住まい",
  "はみ出",
  // 2026-12-23：ボタン・リンク・札・見出しで、BudouX や空白で区切られていた語
  "ECO ONE",
  "type S",
  "みらいエコ住宅",
  "よくある",
  "か所",
  // 2026-12-23：辞書（wordRanges）でも見分けられなかった語
  "うかがい",
  "にくい",
  "にくく",
  "ふさがな",
  "急がな",
  "急がず",
  "増やし",
  "吸い込み",
  "切り替わ",
  "当てはま",
  "しくみ",
  // 2026-12-23：公開済みのコラムの本文をすべて区切って見つけた語と、離れると読みにくい言い方（毎日増えるコラムの題名のため）
  "その場",
  "この場",
  "そのとき",
  "このとき",
  "そのあと",
  "その都度",
  "その上で",
  "どのくらい",
  "どの程度",
  "一つずつ",
  "気になる",
  "気をつけ",
  "なお、",
  "にじみ",
  "にじむ",
  "にじん",
  "へこみ",
  "へこむ",
  "へこん",
  "手洗い器",
  "電源プラグ",
];

export function Phrase({ children }: { children: ReactNode }) {
  const text = plainText(children);
  if (text === null) return <>{children}</>;
  const parts = phrases(text);
  if (parts.length <= 1) return <>{children}</>;
  return <Chunks parts={parts} />;
}

/** 文字列・数（と、それだけの並び）なら1つの文字列にする。要素が混ざっているときは null（区切らずに、そのまま返す） */
function plainText(children: ReactNode): string | null {
  if (typeof children === "string") return children;
  if (typeof children === "number") return String(children);
  if (Array.isArray(children) && children.length > 0 && children.every((c) => typeof c === "string" || typeof c === "number")) return children.join("");
  return null;
}
