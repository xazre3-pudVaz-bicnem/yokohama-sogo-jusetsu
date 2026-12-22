import { Fragment } from "react";

/**
 * 文節に区切った文字（components/ui/Phrase.tsx の phrases() の結果）を、途中で折り返さない塊（.ib＝inline-block）として並べる。
 *   <Chunks parts={["写真を送って", "かんたん", "見積もり"]} />
 * - BudouX を読み込まないので、"use client" の部品からも使える（区切りは、サーバー側の phrases() で作って渡すか、手で書く）。
 * - ボタン・矢印つきのリンクなど、flex の箱の中では <span> で1つにまとめて置く（塊がそれぞれ flex の子になってしまうため）。
 * - 空白は塊の外に出す（inline-block の中の端にある空白は表示されないため）。
 */
export function Chunks({ parts }: { parts: readonly string[] }) {
  return (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {/^\s+/.exec(part)?.[0] ?? ""}
          <span className="ib">{part.trim()}</span>
          {/\s+$/.exec(part)?.[0] ?? ""}
        </Fragment>
      ))}
    </>
  );
}

/** 町名・区名・駅名などを「・」でつないで並べる。「上倉田／町」「旭／区」のように、名前の途中で折り返さない */
export function NameList({ names }: { names: readonly string[] }) {
  return <Chunks parts={names.map((name, i) => (i < names.length - 1 ? `${name}・` : name))} />;
}
