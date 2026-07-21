"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type MeResponse = {
  user: {
    name: string;
    email: string;
    points: number;
    likesReceived: number;
    checkInsReceived: number;
    isSubscribed: boolean;
    subExpiresAt: string | null;
    pointsForFreeSub: number;
    progress: number;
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

  return (
    <main className="mx-auto min-h-dvh max-w-lg px-4 py-8">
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
          いいねされた総数 <span className="font-semibold">{data.likesReceived ?? 0}</span>
          <span className="mx-2 text-[var(--muted)]">·</span>
          チェックインされた数{" "}
          <span className="font-semibold">{data.checkInsReceived ?? 0}</span>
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

      <section className="mt-6">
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
