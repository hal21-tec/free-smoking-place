"use client";

import { useEffect, useState } from "react";

const KEY_EXTERNAL = "fsp-intro-external-v1";
const KEY_RULES = "fsp-rules-intro-v1";
const KEY_HOME = "fsp-intro-home-v1";

type Step = "external" | "rules" | "home" | null;

const RULES = [
  "飲食店の店内などはNG。公共の喫煙所・コンビニ前など、無料で使える場所のみ。",
  "灰色＝開拓済み。赤＝自分が登録した圏。色なし＝まだ未開拓。",
  "登録した人がオーナー。使われるほどポイントが入る。",
  "チェックイン・登録・メモリー閲覧は Google ログインが必要。",
  "地図を長押し、または「現在地を登録」で追加（ログイン後）。",
] as const;

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    /* ignore */
  }
}

function nextPendingStep(): Step {
  // Existing users who already finished the old rules modal: skip new prompts.
  if (readFlag(KEY_RULES) && !readFlag(KEY_EXTERNAL) && !readFlag(KEY_HOME)) {
    writeFlag(KEY_EXTERNAL);
    writeFlag(KEY_HOME);
    return null;
  }
  if (!readFlag(KEY_EXTERNAL)) return "external";
  if (!readFlag(KEY_RULES)) return "rules";
  if (!readFlag(KEY_HOME)) return "home";
  return null;
}

export function RulesIntroModal() {
  const [step, setStep] = useState<Step>(null);

  useEffect(() => {
    setStep(nextPendingStep());
  }, []);

  const advance = (doneKey: string) => {
    writeFlag(doneKey);
    setStep(nextPendingStep());
  };

  if (!step) return null;

  return (
    <div
      className="absolute inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-visit-title"
    >
      <div className="w-full max-w-sm rounded-lg bg-[var(--panel)] p-4 shadow-2xl">
        {step === "external" ? (
          <>
            <h2
              id="first-visit-title"
              className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]"
            >
              外部サイトで開いてください
            </h2>
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--ink)]">
              LINE や SNS のアプリ内ブラウザだと、位置情報やカメラがうまく動かないことがあります。
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--muted)]">
              右上メニューなどから <span className="font-medium text-[var(--ink)]">Chrome</span>
              （または Safari）で開き直すと快適です。
            </p>
            <button
              type="button"
              onClick={() => advance(KEY_EXTERNAL)}
              className="btn-like mt-4 w-full rounded-md border border-transparent bg-[var(--accent)] py-3 text-sm font-semibold text-white shadow-sm"
            >
              次へ
            </button>
          </>
        ) : null}

        {step === "rules" ? (
          <>
            <h2
              id="first-visit-title"
              className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]"
            >
              はじめのルール
            </h2>
            <ol className="mt-3 list-decimal space-y-2.5 pl-4 text-[13px] leading-snug text-[var(--ink)]">
              {RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => advance(KEY_RULES)}
              className="btn-like mt-4 w-full rounded-md border border-transparent bg-[var(--accent)] py-3 text-sm font-semibold text-white shadow-sm"
            >
              次へ
            </button>
          </>
        ) : null}

        {step === "home" ? (
          <>
            <h2
              id="first-visit-title"
              className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]"
            >
              ホーム画面に追加
            </h2>
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--ink)]">
              ホーム画面に追加をお願いします。アプリのように使うことができます。
            </p>
            <div className="mt-3 space-y-3 rounded-md border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--muted)]">
              <div>
                <p className="font-medium text-[var(--ink)]">iPhone（Safari）</p>
                <ol className="mt-1 list-decimal space-y-1 pl-4">
                  <li>画面下の共有ボタン（□↑）をタップ</li>
                  <li>「ホーム画面に追加」を選ぶ</li>
                  <li>「追加」をタップ</li>
                </ol>
              </div>
              <div>
                <p className="font-medium text-[var(--ink)]">Android（Chrome）</p>
                <ol className="mt-1 list-decimal space-y-1 pl-4">
                  <li>右上の「⋮」メニューをタップ</li>
                  <li>「ホーム画面に追加」または「アプリをインストール」</li>
                  <li>案内に従って追加</li>
                </ol>
              </div>
            </div>
            <button
              type="button"
              onClick={() => advance(KEY_HOME)}
              className="btn-like mt-4 w-full rounded-md border border-transparent bg-[var(--accent)] py-3 text-sm font-semibold text-white shadow-sm"
            >
              わかった
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
