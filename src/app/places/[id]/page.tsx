import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { placeSeoDescription, placeSeoTitle } from "@/lib/seo";

type Props = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const place = await prisma.smokingPlace.findUnique({
    where: { id },
    select: {
      title: true,
      address: true,
      description: true,
      placeType: true,
    },
  });
  if (!place) return { title: "喫煙所が見つかりません" };

  const title = placeSeoTitle(place);
  const description = placeSeoDescription(place);
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      locale: "ja_JP",
      type: "website",
    },
  };
}

export default async function PlacePublicPage({ params }: Props) {
  const { id } = await params;
  const place = await prisma.smokingPlace.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      description: true,
      address: true,
      latitude: true,
      longitude: true,
      placeType: true,
      author: { select: { name: true } },
      _count: { select: { likes: true, checkIns: true, reviews: true } },
    },
  });
  if (!place) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Place",
    name: `${place.title}（喫煙所）`,
    description: placeSeoDescription(place),
    address: place.address ?? undefined,
    geo: {
      "@type": "GeoCoordinates",
      latitude: place.latitude,
      longitude: place.longitude,
    },
  };

  return (
    <main className="mx-auto min-h-dvh max-w-lg bg-[var(--bg)] px-4 pb-16 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="flex flex-wrap gap-2">
        <Link
          href="/ranking"
          className="btn-like inline-flex min-h-10 items-center rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 text-sm font-medium text-[var(--ink)] shadow-sm"
        >
          ← ランキング
        </Link>
        <Link
          href="/"
          className="btn-like inline-flex min-h-10 items-center rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 text-sm font-medium text-[var(--ink)] shadow-sm"
        >
          戻る
        </Link>
      </div>

      <header className="mt-4 border-b border-[var(--line)] pb-4">
        <p className="text-[11px] uppercase tracking-wide text-[var(--muted)]">
          完全無料の喫煙所
        </p>
        <h1 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
          {place.title}
        </h1>
        {place.address ? (
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink)]">
            {place.address}
          </p>
        ) : (
          <p className="mt-2 text-sm text-[var(--muted)]">住所未取得</p>
        )}
        <p className="mt-1 text-xs text-[var(--muted)]">
          投稿者 {place.author.name}
        </p>
      </header>

      {place.description && (
        <p className="mt-4 text-sm leading-relaxed text-[var(--ink)]/85">
          {place.description}
        </p>
      )}

      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-md bg-[var(--panel)] px-2 py-2">
          <dt className="text-[10px] text-[var(--muted)]">お気に入り</dt>
          <dd className="text-base font-semibold text-[var(--ink)]">
            {place._count.likes}
          </dd>
        </div>
        <div className="rounded-md bg-[var(--panel)] px-2 py-2">
          <dt className="text-[10px] text-[var(--muted)]">CI</dt>
          <dd className="text-base font-semibold text-[var(--ink)]">
            {place._count.checkIns}
          </dd>
        </div>
        <div className="rounded-md bg-[var(--panel)] px-2 py-2">
          <dt className="text-[10px] text-[var(--muted)]">レビュー</dt>
          <dd className="text-base font-semibold text-[var(--ink)]">
            {place._count.reviews}
          </dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-col gap-2">
        <Link
          href={`/?place=${encodeURIComponent(place.id)}`}
          className="btn-like inline-flex min-h-11 items-center justify-center rounded-md border border-transparent bg-[var(--accent)] text-sm font-semibold text-white shadow-sm"
        >
          マップで位置を見る
        </Link>
        <Link
          href={`/?place=${encodeURIComponent(place.id)}`}
          className="btn-like inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--panel)] text-sm font-medium text-[var(--ink)] shadow-sm"
        >
          マップでチェックイン・レビュー
        </Link>
      </div>

      <p className="mt-8 text-[11px] leading-relaxed text-[var(--muted)]">
        「{place.title}
        」周辺の喫煙所情報です。地図はこのサイト内で開けます。
      </p>
    </main>
  );
}
