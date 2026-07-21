"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { BadgeStatus } from "@/lib/badges";

type MeResponse = {
  user: {
    name: string;
    email: string;
    points: number;
    likesReceived: number;
    checkInsReceived: number;
    placesPosted: number;
    checkInsDone: number;
    closureReportsFiled: number;
    isSubscribed: boolean;
    subExpiresAt: string | null;
    pointsForFreeSub: number;
    progress: number;
    badges: BadgeStatus[];
    pointEvents: { id: string; amount: number; reason: string; createdAt: string }[];
  };
};

const REASON_LABEL: Record<string, string> = {
  scan_hit: "スキャンヒット（投稿者）",
  review_received: "レビュー獲得",
  like_received: "いいね獲得（+50）",
  checkin_self: "チェックイン",
  checkin_received: "チェックイン獲得（投稿者 +50）",
};

function BadgeCard({ badge }: { badge: BadgeStatus }) {
  const unlocked = badge.unlocked;
  return (
    <li
      className={`rounded-md border p-3 ${
        unlocked
          ? "border-[var(--line)] bg-[var(--panel)]"
          : "border-[var(--line)] bg-[var(--bg)]"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-xl ${
            unlocked ? "bg-black/[0.04]" : "bg-black/[0.06]"
          }`}
          aria-hidden
        >
          {unlocked ? (
            <span>{badge.icon}</span>
          ) : (
            <span className="inline-block h-6 w-6 rounded-full bg-black/20" title="未解放" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p
            className={`text-sm font-semibold leading-tight ${
              unlocked ? "text-[var(--ink)]" : "text-[var(--muted)]"
            }`}
          >
            {unlocked ? badge.name : "？？？"}
          </p>
          <p className="mt-1 text-[11px] leading-snug text-[var(--muted)]">
            {unlocked
              ? `${badge.currentGrade?.label ?? ""} · ${badge.description}`
              : "条件達成で解放"}
          </p>
          {unlocked && badge.nextGrade && (
            <p className="mt-1.5 text-[10px] text-[var(--muted)]">
              次 {badge.nextGrade.label} · あと{" "}
              {Math.max(0, badge.nextGrade.threshold - badge.value)}
            </p>
          )}
          {!unlocked && badge.nextGrade && (
            <p className="mt-1.5 text-[10px] text-[var(--muted)]">
              解放まであと {Math.max(0, badge.nextGrade.threshold - badge.value)}
            </p>
          )}
          {unlocked && !badge.nextGrade && (
            <p className="mt-1.5 text-[10px] text-[var(--muted)]">最高グレード</p>
          )}
        </div>
      </div>
    </li>
  );
}

export default function MePage() {
  const { status } = useSession();
  const router = useRouter();
  const [data, setData] = useState<MeResponse["user"] | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }
    if (status !== "authenticated") return;
    void fetch("/api/me")
      .then((r) => r.json())
      .then((d) => setData(d.user));
  }, [status, router]);

  if (!data) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[var(--bg)] text-sm text-[var(--muted)]">
        読み込み中…
      </main>
    );
  }

  const badges = data.badges ?? [];
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <main className="mx-auto min-h-dvh max-w-lg bg-[var(--bg)] px-4 pb-16 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <Link
        href="/"
        className="inline-flex min-h-10 items-center text-sm text-[var(--accent)]"
      >
        ← マップへ
      </Link>

      <header className="mt-4 border-b border-[var(--line)] pb-4">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--ink)] sm:text-3xl">
          {data.name}
        </h1>
        <p className="mt-1 text-xs text-[var(--muted)]">{data.email}</p>
      </header>

      <section className="mt-5 border-b border-[var(--line)] pb-5">
        <p className="text-[11px] uppercase tracking-wide text-[var(--muted)]">ポイント</p>
        <p className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold text-[var(--ink)]">
          {data.points.toLocaleString("ja-JP")}
          <span className="ml-1 text-sm font-normal text-[var(--muted)]">
            / {data.pointsForFreeSub}
          </span>
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md bg-[var(--panel)] px-2 py-2">
            <dt className="text-[10px] text-[var(--muted)]">登録済</dt>
            <dd className="text-base font-semibold text-[var(--ink)]">
              {data.placesPosted ?? 0}
            </dd>
          </div>
          <div className="rounded-md bg-[var(--panel)] px-2 py-2">
            <dt className="text-[10px] text-[var(--muted)]">いいね</dt>
            <dd className="text-base font-semibold text-[var(--ink)]">
              {data.likesReceived ?? 0}
            </dd>
          </div>
          <div className="rounded-md bg-[var(--panel)] px-2 py-2">
            <dt className="text-[10px] text-[var(--muted)]">CI受信</dt>
            <dd className="text-base font-semibold text-[var(--ink)]">
              {data.checkInsReceived ?? 0}
            </dd>
          </div>
        </dl>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/10">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all"
            style={{ width: `${Math.min(100, data.progress)}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted)]">
          {data.isSubscribed
            ? `サブスク無料中${data.subExpiresAt ? ` · ${new Date(data.subExpiresAt).toLocaleDateString("ja-JP")} まで` : ""}`
            : `${data.pointsForFreeSub}pt でサブスク無料`}
        </p>
      </section>

      <section className="mt-6">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-[var(--ink)]">
            バッジ
          </h2>
          <p className="text-[11px] text-[var(--muted)]">
            {unlockedCount}/{badges.length}
          </p>
        </div>
        <p className="mb-3 text-[11px] text-[var(--muted)]">
          未達成はシルエットのみ。数でグレードが上がります。
        </p>
        <ul className="grid grid-cols-1 gap-2">
          {badges.map((b) => (
            <BadgeCard key={b.id} badge={b} />
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-medium text-[var(--ink)]">ポイント履歴</h2>
        <ul className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {data.pointEvents.length === 0 && (
            <li className="py-3 text-xs text-[var(--muted)]">まだ履歴がありません</li>
          )}
          {data.pointEvents.map((e) => (
            <li
              key={e.id}
              className="flex items-center justify-between gap-3 py-2.5 text-sm"
            >
              <span className="min-w-0 truncate text-[var(--ink)]">
                {REASON_LABEL[e.reason] ?? e.reason}
              </span>
              <span className="shrink-0 font-medium text-[var(--accent)]">+{e.amount}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
