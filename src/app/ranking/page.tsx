import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME } from "@/lib/brand";
import { loadPlaceRanking, loadUserRanking } from "@/lib/ranking";
import { extractStationHint } from "@/lib/seo";

export const metadata: Metadata = {
  title: `喫煙所ランキング｜${SITE_NAME}`,
  description:
    "今週よく使われた喫煙所と、登録・ポイント上位のユーザーランキング。駅周辺の喫煙所探しにも。",
  openGraph: {
    title: `喫煙所ランキング｜${SITE_NAME}`,
    description: "今週の人気喫煙所・貢献ユーザーランキング",
    locale: "ja_JP",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default async function RankingPage() {
  const [places, users] = await Promise.all([
    loadPlaceRanking(20),
    loadUserRanking(20),
  ]);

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
          直近7日のチェックイン・お気に入りで人気喫煙所を集計。スポットをタップするとこのサイトの地図で位置を開けます。
        </p>
      </header>

      <section className="mt-6">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]">
          今週の人気喫煙所
        </h2>
        {places.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">
            まだデータがありません。チェックインやお気に入りでランキングが動き出します。
          </p>
        ) : (
          <ol className="mt-3 space-y-2">
            {places.map((p, i) => {
              const station = extractStationHint(p.title, p.address);
              return (
                <li key={p.id}>
                  <Link
                    href={`/?place=${encodeURIComponent(p.id)}`}
                    className="btn-like flex items-start gap-3 rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-3 shadow-sm"
                  >
                    <span className="w-6 shrink-0 text-sm font-semibold text-[var(--muted)]">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[var(--ink)]">{p.title}</p>
                      {station && (
                        <p className="mt-0.5 text-[11px] text-[var(--accent)]">
                          {station}の喫煙所
                        </p>
                      )}
                      {p.address && (
                        <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
                          {p.address}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-[var(--muted)]">
                        CI {p.checkIns} · お気に入り {p.likes} · {p.authorName}
                      </p>
                      <p className="mt-1.5 text-[11px] font-medium text-[var(--accent)]">
                        マップで位置を見る →
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]">
          貢献ユーザー
        </h2>
        {users.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted)]">まだユーザーがいません。</p>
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
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">{u.name}</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      登録 {u.placesPosted} · 今週の利用 {u.weeklyUses}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-medium text-[var(--accent)]">
                  {u.points.toLocaleString("ja-JP")}pt
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
