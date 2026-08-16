"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "fsp-rules-intro-v1";

const RULES = [
  "飲食店の店内などはNG。公共の喫煙所・コンビニ前など、無料で使える場所のみ。",
  "灰色＝開拓済み。赤＝自分が登録した圏。色なし＝まだ未開拓。",
  "登録した人がオーナー。使われるほどポイントが入る。",
  "地図を長押し、または「現在地を登録」で追加。",
] as const;

export function RulesIntroModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "1") return;
    } catch {
      /* private mode etc. — still show once this session */
    }
    setOpen(true);
  }, []);

  const dismiss = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-intro-title"
    >
      <div className="w-full max-w-sm rounded-lg bg-[var(--panel)] p-4 shadow-2xl">
        <h2
          id="rules-intro-title"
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
          onClick={dismiss}
          className="btn-like mt-4 w-full rounded-md border border-transparent bg-[var(--accent)] py-3 text-sm font-semibold text-white shadow-sm"
        >
          わかった
        </button>
      </div>
    </div>
  );
}
