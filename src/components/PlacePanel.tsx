"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import type { PlaceDto } from "@/lib/places";
import { CHECKIN_RADIUS_M, formatCooldownLeft } from "@/lib/points";
import { guestHeaders } from "@/lib/guest-client";
import { LoadingDots } from "./LoadingDots";
import { MemoryCaptureModal } from "./MemoryCaptureModal";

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
  onDeleted?: (placeId: string) => void;
  onStatsChanged?: () => void;
};

async function getCoords(): Promise<{ latitude: number; longitude: number }> {
  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 5000,
    });
  });
  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
  };
}

function goLogin(router: ReturnType<typeof useRouter>, path = "/") {
  router.push(`/login?callbackUrl=${encodeURIComponent(path)}`);
}

export function PlacePanel({
  place,
  isMine,
  onClose,
  onUpdated,
  onDeleted,
  onStatsChanged,
}: Props) {
  const { data: session, update } = useSession();
  const router = useRouter();
  const [rating, setRating] = useState(place.myReview?.rating ?? 4);
  const [comment, setComment] = useState(place.myReview?.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<
    "like" | "checkin" | "closure" | "delete" | "review" | "memory" | null
  >(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgTone, setMsgTone] = useState<"normal" | "error">("normal");
  const [memoryOpen, setMemoryOpen] = useState(false);

  useEffect(() => {
    setRating(place.myReview?.rating ?? 4);
    setComment("");
    setMsg(null);
    setMemoryOpen(false);
  }, [place.id]);

  const refreshSession = async () => {
    await update();
    onStatsChanged?.();
  };

  const like = async () => {
    if (!session?.user) {
      goLogin(router, "/");
      return;
    }
    if (isMine) {
      setMsg("自分の投稿はお気に入り登録できません");
      return;
    }
    setBusy(true);
    setBusyAction("like");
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
      setBusyAction(null);
    }
  };

  const checkIn = async () => {
    if (!session?.user) {
      goLogin(router, "/");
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
    setBusyAction("checkin");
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
        if (res.status === 401) {
          goLogin(router, "/");
          return;
        }
        setMsg(data.error ?? "失敗しました");
        return;
      }
      onUpdated(data.place);
      const gained = Number(data.pointsGained ?? 0);
      setMsg(
        gained > 0
          ? `チェックイン完了 · +${gained}pt`
          : "チェックイン完了",
      );
      await refreshSession();
      if (data.canAddMemory && session?.user) {
        setMemoryOpen(true);
      }
    } catch {
      setMsg("位置情報の取得に失敗しました");
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  };

  const deleteMemory = async () => {
    if (!session?.user) {
      goLogin(router, "/");
      return;
    }
    if (!place.memory) return;
    if (!window.confirm("このメモリー写真を削除しますか？")) return;
    setBusy(true);
    setBusyAction("memory");
    setMsgTone("normal");
    try {
      const res = await fetch(`/api/places/${place.id}/memory`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setMsgTone("error");
        setMsg(data.error ?? "削除に失敗しました");
        return;
      }
      onUpdated({ ...place, memory: null });
      setMsg("メモリーを削除しました");
    } catch {
      setMsgTone("error");
      setMsg("削除に失敗しました");
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  };

  const reportClosed = async () => {
    if (!session?.user) {
      goLogin(router, "/");
      return;
    }
    setBusy(true);
    setBusyAction("closure");
    setMsgTone("normal");
    setMsg("閉鎖報告を処理中…");
    try {
      const res = await fetch(`/api/places/${place.id}/closure-reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsgTone("error");
        setMsg(String(data.error ?? "失敗しました"));
        return;
      }
      onUpdated(data.place);
      setMsgTone("normal");
      setMsg(
        data.reported
          ? data.place.closedConfirmed
            ? "閉鎖が確定しました（赤マーカー）"
            : "閉鎖報告を送りました（黄マーカー・別ユーザーあと1人で確定）"
          : "閉鎖報告を取り消しました",
      );
      await refreshSession();
    } catch {
      setMsgTone("error");
      setMsg("閉鎖報告に失敗しました");
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  };

  const deleteClosedPlace = async () => {
    if (!session?.user) {
      goLogin(router, "/");
      return;
    }
    if (!place.canDeleteClosed) {
      setMsgTone("error");
      setMsg("削除できるのは、黄・赤の報告者以外のユーザーです");
      return;
    }
    if (!window.confirm("この喫煙所を地図から削除しますか？")) return;

    setBusy(true);
    setBusyAction("delete");
    setMsgTone("normal");
    setMsg("削除を処理中…");
    try {
      const res = await fetch(`/api/places/${place.id}/closure-reports`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsgTone("error");
        setMsg(data.error ?? "削除に失敗しました");
        return;
      }
      onDeleted?.(place.id);
      onClose();
      await refreshSession();
    } catch {
      setMsgTone("error");
      setMsg("削除に失敗しました");
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  };

  const review = async () => {
    setBusy(true);
    setBusyAction("review");
    try {
      const res = await fetch(`/api/places/${place.id}/reviews`, {
        method: "POST",
        headers: guestHeaders(),
        body: JSON.stringify({ rating, comment: comment || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error ?? "失敗しました");
        return;
      }
      onUpdated(data.place);
      setComment("");
      setRating(4);
      setMsg("レビューを保存しました");
      await refreshSession();
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  };

  const checkInLabel =
    busyAction === "checkin" ? (
      <LoadingDots label="チェックイン中" />
    ) : place.checkInCooldownActive ? (
      `登録済（${
        place.checkInCooldownUntil
          ? formatCooldownLeft(new Date(place.checkInCooldownUntil).getTime())
          : "3時間後"
      }）`
    ) : (
      "チェックイン"
    );

  const reviewList = place.reviews ?? [];

  return (
    <section className="relative z-50 max-h-[70dvh] overflow-y-auto rounded-lg bg-[var(--panel)] p-4 shadow-xl">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
            {place.title}
            {place.ecigOnly ? (
              <span className="ml-2 align-middle text-[11px] font-semibold tracking-wide text-[var(--muted)]">
                △ 電子タバコのみ
              </span>
            ) : null}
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
          {place.address && (
            <p className="mt-1 text-xs leading-snug text-[var(--muted)]">
              {place.address}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }}
          className="btn-like flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-[var(--line)] bg-[var(--panel)] text-lg text-[var(--ink)] shadow-sm"
          aria-label="閉じる"
        >
          ✕
        </button>
      </div>

      {place.description && (
        <p className="mb-3 text-sm text-[var(--ink)]/80">{place.description}</p>
      )}

      {place.memory && (
        <div className="mb-3 flex items-start gap-2 rounded-md border border-[var(--line)] bg-[var(--bg)] p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={place.memory.imageUrl}
            alt=""
            className="h-16 w-16 shrink-0 rounded object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium text-[var(--muted)]">メモリー</p>
            <p className="truncate text-xs text-[var(--ink)]">{place.memory.userName}</p>
            {session?.user ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void deleteMemory()}
                className="btn-like mt-1 text-[10px] text-[#b91c1c] underline-offset-2 hover:underline"
              >
                不適切として削除
              </button>
            ) : null}
            {busyAction === "memory" ? (
              <p className="mt-1 text-[10px] text-[var(--muted)]">
                <LoadingDots label="削除中" />
              </p>
            ) : null}
          </div>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-[var(--ink)]">
          ★ {place.avgRating?.toFixed(1) ?? "—"}
          <span className="text-[var(--muted)]"> ({place.reviewCount})</span>
        </span>
        <span className="text-xs text-[var(--muted)]">お気に入り {place.likeCount}</span>
        <span className="text-xs text-[var(--muted)]">
          最終CI {place.lastCheckInLabel}
        </span>
      </div>

      <div className={`mb-3 grid gap-2 ${isMine ? "grid-cols-1" : "grid-cols-2"}`}>
        {!isMine && (
          <button
            type="button"
            disabled={busy}
            aria-busy={busyAction === "like"}
            onClick={like}
            className={`btn-like min-h-11 rounded-md border px-3 py-2 text-sm shadow-sm ${
              place.likedByMe
                ? "border-transparent bg-[var(--accent)] text-white"
                : "border-[var(--line)] bg-[var(--panel)] text-[var(--ink)]"
            }`}
          >
            {busyAction === "like" ? (
              <LoadingDots label="処理中" />
            ) : place.likedByMe ? (
              "お気に入り済"
            ) : (
              "お気に入り登録"
            )}
          </button>
        )}
        <button
          type="button"
          disabled={busy || place.checkInCooldownActive}
          aria-busy={busyAction === "checkin"}
          onClick={checkIn}
          className={`btn-like min-h-11 rounded-md border px-2 py-2 text-sm leading-tight shadow-sm ${
            place.checkInCooldownActive
              ? "border-transparent bg-[var(--accent)] text-white"
              : "border-[var(--line)] bg-[var(--panel)] text-[var(--ink)]"
          }`}
        >
          {checkInLabel}
        </button>
        {!place.closedConfirmed && (
          <button
            type="button"
            disabled={busy}
            aria-busy={busyAction === "closure"}
            onClick={reportClosed}
            className={`btn-like min-h-11 rounded-md border border-transparent px-3 py-2 text-sm font-medium shadow-sm ${
              isMine ? "" : "col-span-2"
            } ${
              place.reportedClosedByMe
                ? "bg-[#b91c1c] text-white"
                : "bg-[#d64545] text-white"
            } disabled:opacity-70`}
          >
            {busyAction === "closure" ? (
              <LoadingDots label="処理中" />
            ) : place.reportedClosedByMe ? (
              "閉鎖報告を取消"
            ) : (
              "閉鎖報告"
            )}
          </button>
        )}
        {place.canDeleteClosed && (
          <button
            type="button"
            disabled={busy}
            aria-busy={busyAction === "delete"}
            onClick={deleteClosedPlace}
            className={`btn-like min-h-11 rounded-md border border-transparent bg-[#7f1d1d] px-3 py-2 text-sm font-medium text-white shadow-sm disabled:opacity-70 ${
              isMine ? "" : "col-span-2"
            }`}
          >
            {busyAction === "delete" ? (
              <LoadingDots label="処理中" />
            ) : (
              "閉鎖スポットを削除"
            )}
          </button>
        )}
        {place.closedConfirmed && place.reportedClosedByMe && (
          <p className={`${isMine ? "" : "col-span-2"} text-[10px] text-[#b91c1c]`}>
            閉鎖確定済み。削除は報告していない別ユーザーが行えます。
          </p>
        )}
        <p className={`${isMine ? "" : "col-span-2"} text-[10px] text-[var(--muted)]`}>
          黄=1人目報告 · 赤=2人目で確定 · 削除=3人目（報告者以外・遠隔可） · CIは
          {CHECKIN_RADIUS_M}m以内
        </p>
      </div>

      <div className="space-y-2 border-t border-black/5 pt-3">
        <p className="text-xs font-medium text-[var(--muted)]">レビュー</p>

        {reviewList.length === 0 ? (
          <p className="text-[11px] text-[var(--muted)]">まだレビューはありません</p>
        ) : (
          <ul className="max-h-40 space-y-2 overflow-y-auto">
            {reviewList.map((r) => (
              <li
                key={`${r.userId}-${r.createdAt}`}
                className="rounded-md bg-black/[0.04] px-2.5 py-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-medium text-[var(--ink)]">
                    {r.userName}
                    {session?.user?.id === r.userId ? "（自分）" : ""}
                  </span>
                  <span className="shrink-0 text-xs text-[var(--accent)]">
                    ★ {r.rating}
                  </span>
                </div>
                {r.comment ? (
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[var(--ink)]/85">
                    {r.comment}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--muted)]">（コメントなし）</p>
                )}
              </li>
            ))}
          </ul>
        )}

        {!isMine && (
          <div className="space-y-2 border-t border-black/5 pt-3">
            <p className="text-[11px] text-[var(--muted)]">
              {place.myReview ? "あなたのレビューを更新" : "レビューを書く"}
            </p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`btn-like h-9 w-9 rounded border text-sm shadow-sm ${
                    rating >= n
                      ? "border-transparent bg-[var(--accent)] text-white"
                      : "border-[var(--line)] bg-[var(--panel)] text-[var(--muted)]"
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
              aria-busy={busyAction === "review"}
              onClick={review}
              className="btn-like w-full rounded-md border border-transparent bg-[var(--accent)] py-2.5 text-sm font-medium text-white shadow-sm disabled:opacity-60"
            >
              {busyAction === "review" ? (
                <LoadingDots label="送信中" />
              ) : place.myReview ? (
                "レビューを更新"
              ) : (
                "レビューを送る"
              )}
            </button>
          </div>
        )}
      </div>

      {msg && (
        <p
          className={`mt-2 text-center text-xs font-medium ${
            msgTone === "error" || msg.includes("メートル以内") || msg.includes("半径")
              ? "text-[#dc2626]"
              : "text-[var(--muted)]"
          }`}
        >
          {msg}
        </p>
      )}

      {memoryOpen && (
        <MemoryCaptureModal
          placeId={place.id}
          placeTitle={place.title}
          onClose={() => setMemoryOpen(false)}
          onSaved={(memory) => {
            onUpdated({ ...place, memory });
            setMsg("メモリーを保存しました");
          }}
        />
      )}
    </section>
  );
}
