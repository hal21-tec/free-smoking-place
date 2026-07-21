"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { demoLabel } from "@/lib/demo";

type Props = {
  onPost: () => void;
  placeCount: number;
  refreshKey?: number;
};

type MeStats = {
  name: string;
  points: number;
  likesReceived: number;
  placesPosted: number;
};

export function TopBar({ onPost, placeCount, refreshKey = 0 }: Props) {
  const { data: session } = useSession();
  const [stats, setStats] = useState<MeStats | null>(null);

  const load = useCallback(async () => {
    if (!session?.user) {
      setStats(null);
      return;
    }
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.user) return;
      setStats({
        name: data.user.name,
        points: data.user.points,
        likesReceived: data.user.likesReceived ?? 0,
        placesPosted: data.user.placesPosted ?? 0,
      });
    } catch {
      /* keep */
    }
  }, [session?.user]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => {
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    const t = window.setInterval(() => void load(), 30000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(t);
    };
  }, [load]);

  const name = stats?.name ?? session?.user?.name ?? "—";
  const points = stats?.points ?? session?.user?.points ?? 0;
  const likes = stats?.likesReceived ?? 0;
  const registered = stats?.placesPosted ?? 0;

  return (
    <header className="relative z-30 w-full shrink-0 border-b border-[var(--line)] bg-[var(--panel)] safe-top">
      <div className="flex w-full flex-col gap-1.5 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4">
        <div className="min-w-0 flex-1">
          <p className="break-words font-[family-name:var(--font-display)] text-[clamp(0.7rem,2.8vw,0.875rem)] font-semibold leading-snug tracking-tight text-[var(--ink)]">
            {demoLabel()}
          </p>
          {session?.user ? (
            <p className="mt-0.5 break-words text-[clamp(0.65rem,2.4vw,0.75rem)] leading-snug text-[var(--muted)]">
              喫煙所 {placeCount.toLocaleString("ja-JP")}
              {" · "}
              <span className="font-medium text-[var(--ink)]">{name}</span>
              {" · "}
              {points.toLocaleString("ja-JP")}pt
              {" · "}
              いいね {likes.toLocaleString("ja-JP")}
              {" · "}
              登録済 {registered.toLocaleString("ja-JP")}
            </p>
          ) : (
            <p className="mt-0.5 text-[clamp(0.65rem,2.4vw,0.75rem)] text-[var(--muted)]">
              ログインして投稿・チェックイン · 喫煙所{" "}
              {placeCount.toLocaleString("ja-JP")}
            </p>
          )}
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:justify-end">
          {session?.user ? (
            <>
              <Link
                href="/me"
                className="min-h-9 flex-1 rounded-md bg-black/5 px-2 py-2 text-center text-[11px] text-[var(--ink)] sm:flex-none"
              >
                マイページ
              </Link>
              <button
                type="button"
                onClick={onPost}
                className="min-h-9 flex-1 rounded-md bg-[var(--accent)] px-2.5 py-2 text-center text-[11px] font-medium text-white sm:flex-none"
              >
                投稿
              </button>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="min-h-9 flex-1 rounded-md bg-black/5 px-2 py-2 text-center text-[11px] text-[var(--muted)] sm:flex-none"
              >
                退出
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="min-h-9 w-full rounded-md bg-[var(--accent)] px-3 py-2 text-center text-[11px] font-medium text-white sm:w-auto"
            >
              ログイン
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
