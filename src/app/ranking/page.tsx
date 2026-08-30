import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME } from "@/lib/brand";
import { loadUserRanking } from "@/lib/ranking";

export const metadata: Metadata = {
  title: `貢献ランキング｜${SITE_NAME}`,
  description: "喫煙所の登録数による貢献ユーザーランキング。",
  openGraph: {
    title: `貢献ランキング｜${SITE_NAME}`,
    description: "登録数による貢献ユーザーランキング",
    locale: "ja_JP",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default async function RankingPage() {
  const users = await loadUserRanking(20);

  return (
    <main className="mx-auto min-h-dvh max-w-lg bg-[var(--bg)] px-4 pb-16 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="flex flex-wrap gap-2">
        <Link
          href="/"
          className="btn-like inline-flex min-h-10 items-center rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 text-sm font-medium text-[var(--ink)] shadow-sm"
        >
          ← 戻る
        </Link>
        <Link
          href="/"
          className="btn-like inline-flex min-h-10 items-center rounded-md border border-transparent bg-[var(--accent)] px-3 text-sm font-semibold text-white shadow-sm"
        >
          マップを開く
        </Link>
      </div>

      <header className="mt-4 border-b border-[var(--line)] pb-4">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
          ランキング
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
          喫煙所の登録数が多いユーザー順です。
        </p>
      </header>

      <section className="mt-6">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]">
          貢献ユーザー
        </h2>
        {users.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">
            まだ登録がありません。マップから喫煙所を投稿するとここに載ります。
          </p>
        ) : (
          <ol className="mt-3 space-y-2">
            {users.map((u, i) => (
              <li
                key={u.id}
                className="flex items-center justify-between gap-3 rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-3 text-sm shadow-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-6 shrink-0 font-semibold text-[var(--muted)]">
                    {i + 1}
                  </span>
                  <p className="truncate font-medium text-[var(--ink)]">{u.name}</p>
                </div>
                <span className="shrink-0 text-[13px] font-medium text-[var(--accent)]">
                  登録 {u.placesPosted}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
