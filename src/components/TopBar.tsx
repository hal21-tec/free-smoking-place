"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";

type Props = {
  onPost: () => void;
  placeCount: number;
  loading: boolean;
};

export function TopBar({ onPost, placeCount, loading }: Props) {
  const { data: session } = useSession();

  return (
    <header className="absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 bg-gradient-to-b from-[var(--bg)]/90 via-[var(--bg)]/50 to-transparent p-3 pb-10 sm:p-4">
      <div>
        <Link href="/" className="font-[family-name:var(--font-display)] text-xl tracking-tight text-[var(--ink)] sm:text-2xl">
          Free smoking place
        </Link>
        <p className="mt-0.5 text-xs text-[var(--muted)]">
          {loading ? "更新中…" : `喫煙所 ${placeCount} 件`}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {session?.user ? (
          <>
            <Link
              href="/me"
              className="rounded-md bg-[var(--panel)] px-2.5 py-1.5 text-xs text-[var(--ink)] shadow-sm"
            >
              {session.user.name} · {session.user.points ?? 0}pt
            </Link>
            <button
              type="button"
              onClick={onPost}
              className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white"
            >
              投稿
            </button>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="rounded-md bg-[var(--panel)] px-2.5 py-1.5 text-xs text-[var(--muted)]"
            >
              退出
            </button>
          </>
        ) : (
          <Link
            href="/login"
            className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white"
          >
            ログイン
          </Link>
        )}
      </div>
    </header>
  );
}
