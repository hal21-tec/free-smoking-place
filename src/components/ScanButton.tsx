"use client";

import { useState } from "react";
import type { PlaceDto } from "@/lib/places";
import { LoadingDots } from "./LoadingDots";

export type ScanHit = { place: PlaceDto; distanceM: number };

export type ScanLocation = { lat: number; lng: number };

type Props = {
  loggedIn: boolean;
  onHits: (hits: ScanHit[], location: ScanLocation) => void;
  onError: (msg: string | null) => void;
};

function geoErrorMessage(err: GeolocationPositionError): string {
  switch (err.code) {
    case err.PERMISSION_DENIED:
      return "位置情報が拒否されています。スマホの設定 → このブラウザ → 位置情報を「許可」にしてから、もう一度「付近をスキャン」を押してください。";
    case err.POSITION_UNAVAILABLE:
      return "現在地を取得できませんでした。電波の良い場所でもう一度お試しください。";
    case err.TIMEOUT:
      return "位置情報の取得がタイムアウトしました。もう一度お試しください。";
    default:
      return "位置情報の取得を許可してください";
  }
}

async function ensureLocationPermission(): Promise<"granted" | "prompt" | "denied" | "unknown"> {
  try {
    if (!navigator.permissions?.query) return "unknown";
    const status = await navigator.permissions.query({
      name: "geolocation" as PermissionName,
    });
    return status.state as "granted" | "prompt" | "denied";
  } catch {
    return "unknown";
  }
}

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  });
}

export function ScanButton({ loggedIn, onHits, onError }: Props) {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const scan = async () => {
    if (!loggedIn) {
      onError("スキャンにはログインが必要です");
      return;
    }
    if (!navigator.geolocation) {
      onError("この端末では位置情報が使えません");
      return;
    }

    setScanning(true);
    onError(null);
    setResult(null);

    const perm = await ensureLocationPermission();
    if (perm === "denied") {
      onError(
        "位置情報がオフです。スマホの設定でこのサイトの位置情報を許可してから、もう一度押してください。",
      );
      setScanning(false);
      return;
    }
    if (perm === "prompt" || perm === "unknown") {
      setResult("位置情報の許可を求めています…");
    }

    try {
      const pos = await getPosition();
      const location = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };

      setResult("付近をスキャン中…");
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: location.lat,
          longitude: location.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onError(data.error ?? "スキャンに失敗しました");
        setResult(null);
        return;
      }
      const hits = (data.hits as ScanHit[]) ?? [];
      onHits(hits, location);
      setResult(
        hits.length === 0
          ? "付近にヒットなし（半径150m）"
          : `近い順 ${Math.min(3, hits.length)} 件を表示`,
      );
    } catch (err) {
      if (err && typeof err === "object" && "code" in err) {
        onError(geoErrorMessage(err as GeolocationPositionError));
      } else {
        onError("スキャンに失敗しました");
      }
      setResult(null);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={() => void scan()}
        disabled={scanning}
        aria-busy={scanning}
        className="btn-like w-full rounded-md border border-transparent bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--bg)] shadow-lg disabled:opacity-60"
      >
        {scanning ? <LoadingDots label="スキャン中" /> : "付近をスキャン"}
      </button>
      {result && (
        <p className="rounded-md bg-[var(--panel)]/95 px-3 py-2 text-center text-xs text-[var(--muted)]">
          {result}
        </p>
      )}
    </div>
  );
}
