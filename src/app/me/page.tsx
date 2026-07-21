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
      className={`rounded-lg border p-3 ${
        unlocked
          ? "border-[var(--accent)]/30 bg-[var(--panel)]"
          : "border-black/5 bg-black/[0.03]"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl ${
            unlocked ? "bg-[var(--accent)]/15" : "bg-black/10"
          }`}
          aria-hidden
        >
          <span className={unlocked ? "" : "opacity-25 grayscale blur-[1px] select-none"}>
            {badge.icon}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-semibold ${unlocked ? "text-[var(--ink)]" : "text-[var(--muted)]"}`}>
            {unlocked ? badge.name : "？？？"}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
            {unlocked
              ? `${badge.currentGrade?.label ?? ""} · ${badge.description}`
              : "条件達成で解放"}
          </p>
          {unlocked && badge.nextGrade && (
            <p className="mt-1 text-[10px] text-[var(--accent)]">
              次: {badge.nextGrade.label}（あと{" "}
              {Math.max(0, badge.nextGrade.threshold - badge.value)}）
            </p>
          )}
          {!unlocked && badge.nextGrade && (
            <p className="mt-1 text-[10px] text-[var(--muted)]">
              解放まで あと {Math.max(0, badge.nextGrade.threshold - badge.value)}
            </p>
          )}
          {unlocked && !badge.nextGrade && (
            <p className="mt-1 text-[10px] text-[var(--accent)]">最高グレード達成</p>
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
      <main className="flex min-h-dvh items-center justify-center text-[var(--muted)]">
        読み込み中…
      </main>
    );
  }

  const badges = data.badges ?? [];
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <main className="mx-auto min-h-dvh max-w-lg px-4 py-8 pb-16">
      <Link href="/" className="text-sm text-[var(--accent)]">
        ← マップへ
      </Link>
      <h1 className="mt-4 font-[family-name:var(--font-display)] text-3xl text-[var(--ink)]">
        {data.name}
      </h1>
      <p className="text-sm text-[var(--muted)]">{data.email}</p>

      <section className="mt-6 rounded-lg bg-[var(--panel)] p-4">
        <p className="text-xs text-[var(--muted)]">ポイント</p>
        <p className="mt-1 text-3xl font-semibold text-[var(--ink)]">
          {data.points}
          <span className="ml-1 text-sm font-normal text-[var(--muted)]">
            / {data.pointsForFreeSub}
          </span>
        </p>
        <p className="mt-2 text-sm text-[var(--ink)]">
          登録済 <span className="font-semibold">{data.placesPosted ?? 0}</span>
          <span className="mx-2 text-[var(--muted)]">·</span>
          いいね <span className="font-semibold">{data.likesReceived ?? 0}</span>
          <span className="mx-2 text-[var(--muted)]">·</span>
          CI受信 <span className="font-semibold">{data.checkInsReceived ?? 0}</span>
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/10">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all"
            style={{ width: `${data.progress}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          {data.isSubscribed
            ? `サブスク無料中${data.subExpiresAt ? ` · ${new Date(data.subExpiresAt).toLocaleDateString("ja-JP")} まで` : ""}`
            : `${data.pointsForFreeSub}pt でサブスク無料（広告なしは最初から）`}
        </p>
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
            バッジ
          </h2>
          <p className="text-xs text-[var(--muted)]">
            {unlockedCount} / {badges.length} 解放
          </p>
        </div>
        <p className="mb-3 text-[11px] text-[var(--muted)]">
          未達成はシルエットのみ。数に応じてグレードが上がります。
        </p>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {badges.map((b) => (
            <BadgeCard key={b.id} badge={b} />
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-medium text-[var(--ink)]">ポイント履歴</h2>
        <ul className="mt-2 space-y-2">
          {data.pointEvents.length === 0 && (
            <li className="text-xs text-[var(--muted)]">まだ履歴がありません</li>
          )}
          {data.pointEvents.map((e) => (
            <li
              key={e.id}
              className="flex items-center justify-between rounded-md bg-[var(--panel)] px-3 py-2 text-sm"
            >
              <span>{REASON_LABEL[e.reason] ?? e.reason}</span>
              <span className="font-medium text-[var(--accent)]">+{e.amount}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
