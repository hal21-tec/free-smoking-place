"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type { PlaceDto } from "@/lib/places";
import { CHECKIN_RADIUS_M, formatCooldownLeft } from "@/lib/points";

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
  onStatsChanged?: () => void;
};

export function PlacePanel({ place, isMine, onClose, onUpdated, onStatsChanged }: Props) {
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

  const refreshSession = async () => {
    await update();
    onStatsChanged?.();
  };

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
      await refreshSession();
    } finally {
      setBusy(false);
    }
  };

  const checkIn = async () => {
    if (!session?.user) {
      setMsg("ログインが必要です");
      return;
    }
    if (place.checkInCooldownActive) {
      const until = place.checkInCooldownUntil
        ? formatCooldownLeft(new Date(place.checkInCooldownUntil).getTime())
        : "3時間後";
      setMsg(`同じ場所は3時間あける必要があります（${until}）`);
      return;
    }
    if (!navigator.geolocation) {
      setMsg("位置情報が使えません");
      return;
    }

    setBusy(true);
    setMsg(null);
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 10000,
        });
      });

      const res = await fetch(`/api/places/${place.id}/checkins`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error ?? "失敗しました");
        return;
      }
      onUpdated(data.place);
      setMsg(`チェックイン完了 · +${data.pointsGained ?? 1}pt`);
      await refreshSession();
    } catch {
      setMsg("位置情報の取得に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  const reportClosed = async () => {
    if (!session?.user) {
      setMsg("ログインが必要です");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/places/${place.id}/closure-reports`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error ?? "失敗しました");
        return;
      }
      onUpdated(data.place);
      setMsg(
        data.reported
          ? data.place.closedConfirmed
            ? "閉鎖が確定しました（赤マーカー）"
            : "閉鎖報告を送りました（黄マーカー・あと1人で確定）"
          : "閉鎖報告を取り消しました",
      );
      await refreshSession();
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
      await refreshSession();
    } finally {
      setBusy(false);
    }
  };

  const checkInLabel = place.checkInCooldownActive
    ? `登録済（${
        place.checkInCooldownUntil
          ? formatCooldownLeft(new Date(place.checkInCooldownUntil).getTime())
          : "3時間後"
      }）`
    : "チェックイン";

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
            {place.closedConfirmed ? (
              <span className="ml-2 rounded bg-[#d64545] px-1.5 py-0.5 text-[10px] text-white">
                閉鎖済み
              </span>
            ) : place.closedReported ? (
              <span className="ml-2 rounded bg-[#e6b800] px-1.5 py-0.5 text-[10px] text-[#1c1a17]">
                閉鎖報告中
              </span>
            ) : null}
          </p>
          <p className="text-xs text-[var(--muted)]">
            {TYPE_LABEL[place.placeType] ?? place.placeType}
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

      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-[var(--ink)]">
          ★ {place.avgRating?.toFixed(1) ?? "—"}
          <span className="text-[var(--muted)]"> ({place.reviewCount})</span>
        </span>
        <span className="text-xs text-[var(--muted)]">いいね {place.likeCount}</span>
        <span className="text-xs text-[var(--muted)]">
          最終CI {place.lastCheckInLabel}
        </span>
      </div>

      <div className={`mb-3 grid gap-2 ${isMine ? "grid-cols-1" : "grid-cols-2"}`}>
        {!isMine && (
          <button
            type="button"
            disabled={busy}
            onClick={like}
            className={`min-h-11 rounded-md px-3 py-2 text-sm ${
              place.likedByMe
                ? "bg-[var(--accent)] text-white"
                : "bg-black/10 text-[var(--ink)]"
            }`}
          >
            {place.likedByMe ? "いいね済" : "いいね"}
          </button>
        )}
        <button
          type="button"
          disabled={busy || place.checkInCooldownActive}
          onClick={checkIn}
          className={`min-h-11 rounded-md px-2 py-2 text-sm leading-tight ${
            place.checkInCooldownActive
              ? "bg-[var(--accent)] text-white"
              : "bg-black/10 text-[var(--ink)]"
          }`}
        >
          {checkInLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={reportClosed}
          className={`min-h-11 rounded-md px-3 py-2 text-sm font-medium ${
            isMine ? "" : "col-span-2"
          } ${
            place.reportedClosedByMe
              ? "bg-[#b91c1c] text-white"
              : "bg-[#d64545] text-white"
          }`}
        >
          {place.reportedClosedByMe ? "閉鎖報告を取消" : "閉鎖報告"}
        </button>
        <p className={`${isMine ? "" : "col-span-2"} text-[10px] text-[var(--muted)]`}>
          緑=3日以内CI · 青=いいね数（薄→濃）· 黄=閉鎖1件 · 赤=閉鎖確定 · CI半径{CHECKIN_RADIUS_M}m · 同一場所は3時間空けて再可
        </p>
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
