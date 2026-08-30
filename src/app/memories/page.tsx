import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME } from "@/lib/brand";
import { displayUserName } from "@/lib/guest";
import { ensureSchema, prisma } from "@/lib/prisma";
import { formatTimeAgo } from "@/lib/points";
import { extractPrefAndLocality } from "@/lib/seo";

export const metadata: Metadata = {
  title: `みんなのメモリー｜${SITE_NAME}`,
  description: "各地の喫煙所チェックイン写真（メモリー）一覧。",
  openGraph: {
    title: `みんなのメモリー｜${SITE_NAME}`,
    description: "各地の喫煙所チェックイン写真一覧",
    locale: "ja_JP",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default async function MemoriesPage() {
  await ensureSchema();

  const rows = await prisma.placeMemory.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      place: {
        select: {
          id: true,
          title: true,
          address: true,
          ecigOnly: true,
        },
      },
      user: { select: { name: true } },
    },
  });

  const now = new Date();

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
          みんなのメモリー
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
          チェックイン時に残された最新写真です。場所ごとに1枚・次のチェックインで入れ替わります。
        </p>
      </header>

      {rows.length === 0 ? (
        <p className="mt-8 text-sm text-[var(--muted)]">
          まだメモリーはありません。ログインしてチェックイン後に写真を残せます。
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {rows.map((m) => {
            const loc = extractPrefAndLocality(m.place.address);
            return (
              <li key={m.id}>
                <Link
                  href={`/?place=${encodeURIComponent(m.place.id)}`}
                  className="block overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--panel)] shadow-sm transition hover:border-[var(--accent)]/40"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={m.imageUrl}
                    alt=""
                    className="aspect-square w-full object-cover"
                  />
                  <div className="px-3 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 font-[family-name:var(--font-display)] text-base font-semibold text-[var(--ink)]">
                        {m.place.title}
                        {m.place.ecigOnly ? (
                          <span className="ml-1.5 text-[10px] font-medium text-[var(--muted)]">
                            △電子タバコのみ
                          </span>
                        ) : null}
                      </p>
                      {loc ? (
                        <p className="shrink-0 pt-0.5 text-right text-[11px] leading-snug text-[var(--muted)]">
                          <span className="block">{loc.prefecture}</span>
                          {loc.locality ? (
                            <span className="block">{loc.locality}</span>
                          ) : null}
                        </p>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      {displayUserName(m.user.name)} · {formatTimeAgo(m.createdAt, now)}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
