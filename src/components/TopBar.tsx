"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { signOut, useSession } from "next-auth/react";

type Props = {
  onPost: () => void;
  placeCount: number;
  /** bump to refetch stats after like / check-in */
  refreshKey?: number;
};

type MeStats = {
  name: string;
  points: number;
  likesReceived: number;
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

  return (
    <header className="absolute inset-x-0 top-0 z-30 border-b border-black/10 bg-[var(--panel)]/95 shadow-sm backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4">
        <div className="min-w-0">
          <p className="font-[family-name:var(--font-display)] text-[13px] font-semibold tracking-tight text-[var(--ink)] sm:text-sm">
            free smoking place demo 0.01
          </p>
          {session?.user ? (
            <p className="truncate text-[11px] text-[var(--muted)] sm:text-xs">
              {name} · {points}pt · いいね {likes}
              <span className="text-[var(--muted)]/70"> · 地図 {placeCount}</span>
            </p>
          ) : (
            <p className="text-[11px] text-[var(--muted)]">ログインして投稿・チェックイン</p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {session?.user ? (
            <>
              <Link
                href="/me"
                className="rounded-md bg-black/5 px-2 py-1.5 text-[11px] text-[var(--ink)]"
              >
                マイページ
              </Link>
              <button
                type="button"
                onClick={onPost}
                className="rounded-md bg-[var(--accent)] px-2.5 py-1.5 text-[11px] font-medium text-white"
              >
                投稿
              </button>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="rounded-md bg-black/5 px-2 py-1.5 text-[11px] text-[var(--muted)]"
              >
                退出
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-[11px] font-medium text-white"
            >
              ログイン
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
