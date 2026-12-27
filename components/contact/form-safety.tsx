"use client";

import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useState, useTransition } from "react";

/**
 * フォームの入力を失わないための部品（2026-12-27）。
 *
 * 1. useSafeSubmit … 送信の途中で通信が切れても、画面と、入力した内容・選んだ写真を残す。
 *    useActionState の action をそのまま呼ぶと、通信が切れたときに、ページ全体がエラーの画面に差し替わって、入力した内容が消える
 *    （電波の弱い所・エレベーター・地下などで起きる）。ここでは送信を自分で呼び、失敗したら画面はそのままにして lost を立てる。
 *    - action は、JS が動かない環境の送信用に、form の action に渡したままにする
 *    - 別のページへ移る Server Action（redirect）は、失敗の形で返ってくるので、unstable_rethrow で Next.js に渡す
 *    - 届いたかどうかは、画面側からは分からない（届いたあとに、返事だけが切れることがある）。「届いていない」とは言い切らない
 * 2. saveDraft・restoreDraft・clearDraft … 入力の途中の文字を、このタブの中（sessionStorage）にだけ残す。
 *    カメラや LINE に切り替えて戻ったときに画面が読み直されても、料金やプライバシーポリシーを見に行って戻っても、続きから入力できる。
 *    写真は残さない。送信が終わったら消す。タブを閉じても消える（閉じなくても、24時間で使わない）。
 *    プライバシーポリシーの「安全管理」に書いてあるので、残すものを変えたら、そちらも直す。
 */

/** これより長くかかっていたら、「画面を閉じずにお待ちください」を出す（ミリ秒） */
const SLOW_MS = 6000;

export function useSafeSubmit<S>(serverAction: (prev: S, fd: FormData) => Promise<S>, initial: S) {
  const [serverState, action] = useActionState(serverAction as (prev: Awaited<S>, fd: FormData) => Promise<S>, initial as Awaited<S>);
  const [sent, setSent] = useState<{ state: S } | null>(null);
  const [pending, start] = useTransition();
  const [lost, setLost] = useState(false);
  const [slow, setSlow] = useState(false);
  const state = (sent ? sent.state : serverState) as S;

  useEffect(() => {
    if (!pending) return;
    const t = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      window.clearTimeout(t);
      setSlow(false);
    };
  }, [pending]);

  const send = (fd: FormData) => {
    setLost(false);
    start(async () => {
      try {
        const next = await serverAction(state, fd);
        startTransition(() => setSent({ state: next }));
      } catch (e) {
        unstable_rethrow(e);
        console.error(e);
        setLost(true);
      }
    });
  };

  return { state, action, pending, slow, lost, send };
}

/** 送信ボタンのすぐ上に出す案内（通信が切れたとき・時間がかかっているとき） */
export function SendNotice({ slow, lost, phone, lineUrl }: { slow: boolean; lost: boolean; phone?: { display: string; href: string }; lineUrl?: string }) {
  if (slow) {
    return (
      <p role="status" className="text-sm leading-[1.9]">
        送信に時間がかかっています。画面を閉じずに、そのままお待ちください。
      </p>
    );
  }
  if (!lost) return null;
  return (
    <div role="alert" className="rounded-2xl border-2 border-heat bg-white px-5 py-4">
      <p className="text-[0.9375rem] font-bold leading-relaxed text-heat">送信が完了しませんでした。入力した内容は、この画面に残っています。</p>
      <p className="mt-1.5 text-sm leading-[1.9]">電波の状態をご確認のうえ、もう一度「この内容で送信する」を押してください（同じ内容が2回届いても、差し支えありません）。</p>
      {(phone || lineUrl) && (
        <p className="mt-1.5 text-sm leading-[1.9]">
          つながらないときは、
          {phone && (
            <>
              お電話
              <a href={phone.href} className="num ib mx-1 font-medium text-navy-900 underline underline-offset-4" data-cv="tel">
                {phone.display}
              </a>
            </>
          )}
          {phone && lineUrl && "または"}
          {lineUrl && (
            <a href={lineUrl} target="_blank" rel="noopener noreferrer" className="text-link mx-1" data-cv="line">
              LINE
            </a>
          )}
          でご相談ください。
        </p>
      )}
    </div>
  );
}

type Draft = { at: number; v: Record<string, string[]> };
const DRAFT_MS = 24 * 60 * 60 * 1000;

/** 入力の途中の文字を残す（迷惑送信の対策の欄・時間の欄などは skip で外す。写真は FormData に文字以外で入るので残らない） */
export function saveDraft(key: string, form: HTMLFormElement | null, skip: readonly string[]) {
  if (!form) return;
  try {
    const v: Draft["v"] = {};
    new FormData(form).forEach((value, name) => {
      if (typeof value !== "string" || !value.trim() || name.startsWith("$") || skip.includes(name)) return;
      v[name] = [...(v[name] ?? []), value];
    });
    if (Object.keys(v).length) window.sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), v }));
    else window.sessionStorage.removeItem(key);
  } catch {
    // 保存できない設定のブラウザでは、何もしない
  }
}

/** 残しておいた文字を、空いている欄に戻す（すでに入っている欄は変えない）。1つでも戻したら true */
export function restoreDraft(key: string, form: HTMLFormElement | null): boolean {
  if (!form) return false;
  try {
    const d = JSON.parse(window.sessionStorage.getItem(key) ?? "null") as Draft | null;
    if (!d) return false;
    if (!(Date.now() - d.at < DRAFT_MS)) {
      window.sessionStorage.removeItem(key);
      return false;
    }
    let restored = false;
    for (const el of Array.from(form.elements)) {
      if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) continue;
      const values = d.v[el.name];
      if (!values?.length) continue;
      if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
        if (values.includes(el.value) && !el.checked) {
          el.checked = true;
          restored = true;
        }
      } else if (!el.value) {
        el.value = values[0];
        if (el.value) restored = true;
      }
    }
    return restored;
  } catch {
    return false;
  }
}

export function clearDraft(key: string) {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // 何もしない
  }
}
