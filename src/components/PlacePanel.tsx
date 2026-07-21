"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type { PlaceDto } from "@/lib/places";

const TYPE_LABEL: Record<string, string> = {
  outdoor: "屋外",
  indoor: "屋内",
  roof: "屋上",
  station: "駅周辺",
  other: "その他",
};

type Props = {
  place: PlaceDto;
  isMine: boolean;
  onClose: () => void;
  onUpdated: (place: PlaceDto) => void;
};

export function PlacePanel({ place, isMine, onClose, onUpdated }: Props) {
  const { data: session, update } = useSession();
  const [rating, setRating] = useState(place.myReview?.rating ?? 4);
  const [comment, setComment] = useState(place.myReview?.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setRating(place.myReview?.rating ?? 4);
    setComment(place.myReview?.comment ?? "");
    setMsg(null);
  }, [place.id, place.myReview?.rating, place.myReview?.comment]);

  const like = async () => {
    if (!session?.user) {
      setMsg("ログインが必要です");
      return;
    }
    if (isMine) {
      setMsg("自分の投稿にはいいねできません");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/places/${place.id}/likes`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error ?? "失敗しました");
        return;
      }
      onUpdated(data.place);
      await update();
    } finally {
      setBusy(false);
    }
  };

  const review = async () => {
    if (!session?.user) {
      setMsg("ログインが必要です");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/places/${place.id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: comment || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error ?? "失敗しました");
        return;
      }
      onUpdated(data.place);
      setMsg("レビューを保存しました");
      await update();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="relative z-50 rounded-lg bg-[var(--panel)] p-4 shadow-xl">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
            {place.title}
          </h2>
          <p className="mt-1 text-sm text-[var(--ink)]">
            投稿者: <span className="font-semibold">{place.author.name}</span>
            {isMine && (
              <span className="ml-2 rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] text-white">
                自分
              </span>
            )}
          </p>
          <p className="text-xs text-[var(--muted)]">
            {TYPE_LABEL[place.placeType] ?? place.placeType}
            {place.address ? ` · ${place.address}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-black/10 text-lg text-[var(--ink)]"
          aria-label="閉じる"
        >
          ✕
        </button>
      </div>

      {place.description && (
        <p className="mb-3 text-sm text-[var(--ink)]/80">{place.description}</p>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <span className="text-[var(--ink)]">
          ★ {place.avgRating?.toFixed(1) ?? "—"}
          <span className="text-[var(--muted)]"> ({place.reviewCount})</span>
        </span>
        {!isMine && (
          <button
            type="button"
            disabled={busy}
            onClick={like}
            className={`min-h-10 rounded-md px-3 py-2 text-sm ${
              place.likedByMe
                ? "bg-[var(--accent)] text-white"
                : "bg-black/10 text-[var(--ink)]"
            }`}
          >
            {place.likedByMe ? "いいね済" : "いいね"} · {place.likeCount}
          </button>
        )}
        {isMine && (
          <span className="text-xs text-[var(--muted)]">いいね {place.likeCount}</span>
        )}
      </div>

      {!isMine && (
        <div className="space-y-2 border-t border-black/5 pt-3">
          <p className="text-xs font-medium text-[var(--muted)]">レビュー</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                className={`h-9 w-9 rounded text-sm ${
                  rating >= n
                    ? "bg-[var(--accent)] text-white"
                    : "bg-black/5 text-[var(--muted)]"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="コメント（任意）"
            rows={2}
            className="w-full resize-none rounded-md border border-black/10 bg-white/60 px-3 py-2 text-sm outline-none"
          />
          <button
            type="button"
            disabled={busy}
            onClick={review}
            className="w-full rounded-md bg-[var(--accent)] py-2.5 text-sm font-medium text-white disabled:opacity-60"
          >
            レビューを送る
          </button>
        </div>
      )}

      {msg && <p className="mt-2 text-center text-xs text-[var(--muted)]">{msg}</p>}
    </section>
  );
}
