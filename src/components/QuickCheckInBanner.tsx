"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import type { PlaceDto } from "@/lib/places";
import { CHECKIN_RADIUS_M } from "@/lib/points";
import { LoadingDots } from "./LoadingDots";

type Props = {
  place: PlaceDto;
  distanceM: number;
  onCheckedIn: (place: PlaceDto) => void;
  onOpenDetail: () => void;
  onStatsChanged?: () => void;
};

export function QuickCheckInBanner({
  place,
  distanceM,
  onCheckedIn,
  onOpenDetail,
  onStatsChanged,
}: Props) {
  const { data: session } = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (place.checkInCooldownActive) {
    return (
      <div className="rounded-lg bg-[var(--panel)] p-3 shadow-xl">
        <p className="text-sm font-semibold text-[var(--ink)]">{place.title}</p>
        <p className="mt-0.5 text-[11px] text-[var(--muted)]">
          約{Math.round(distanceM)}m · いまはチェックイン済み
        </p>
        <button
          type="button"
          onClick={onOpenDetail}
          className="btn-like mt-2 w-full rounded-md border border-[var(--line)] bg-[var(--panel)] py-2.5 text-sm text-[var(--ink)] shadow-sm"
        >
          詳細を見る
        </button>
      </div>
    );
  }

  const checkIn = async () => {
    if (!session?.user) {
      router.push(`/login?callbackUrl=${encodeURIComponent("/")}`);
      return;
    }
    if (!navigator.geolocation) {
      setMsg("位置情報が使えません");
      return;
    }
    setBusy(true);
    setMsg("処理中…");
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 3000,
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
          router.push(`/login?callbackUrl=${encodeURIComponent("/")}`);
          return;
        }
        setMsg(data.error ?? "失敗しました");
        return;
      }
      onCheckedIn(data.place);
      onStatsChanged?.();
      const gained = Number(data.pointsGained ?? 0);
      setMsg(gained > 0 ? `チェックイン完了 · +${gained}pt` : "チェックイン完了");
    } catch {
      setMsg("位置情報の取得に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg bg-[var(--panel)] p-3 shadow-xl">
      <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">
        最寄り · {CHECKIN_RADIUS_M}m以内
      </p>
      <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">{place.title}</p>
      <p className="text-[11px] text-[var(--muted)]">約{Math.round(distanceM)}m</p>
      <button
        type="button"
        disabled={busy}
        aria-busy={busy}
        onClick={() => void checkIn()}
        className="btn-like mt-2 w-full rounded-md border border-transparent bg-[var(--accent)] py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
      >
        {busy ? <LoadingDots label="処理中" /> : "ここへチェックイン"}
      </button>
      <button
        type="button"
        onClick={onOpenDetail}
        className="btn-like mt-1.5 w-full rounded-md border border-[var(--line)] bg-[var(--panel)] py-2 text-[11px] text-[var(--muted)] shadow-sm"
      >
        詳細を開く
      </button>
      {msg && (
        <p
          className={`mt-2 text-center text-xs ${
            msg.includes("失敗") || msg.includes("以内") || msg.includes("必要")
              ? "text-[#dc2626]"
              : "text-[var(--muted)]"
          }`}
        >
          {msg}
        </p>
      )}
    </div>
  );
}
