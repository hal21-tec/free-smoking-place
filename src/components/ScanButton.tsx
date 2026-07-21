"use client";

import { useState } from "react";
import type { PlaceDto } from "@/lib/places";

export type ScanHit = { place: PlaceDto; distanceM: number };

type Props = {
  loggedIn: boolean;
  onHits: (hits: ScanHit[]) => void;
  onError: (msg: string | null) => void;
};

export function ScanButton({ loggedIn, onHits, onError }: Props) {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const scan = () => {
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

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch("/api/scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            onError(data.error ?? "スキャンに失敗しました");
            return;
          }
          const hits = (data.hits as ScanHit[]) ?? [];
          onHits(hits);
          setResult(
            hits.length === 0
              ? "付近にヒットなし（半径150m）"
              : `近い順 ${Math.min(3, hits.length)} 件を表示`,
          );
        } catch {
          onError("スキャンに失敗しました");
        } finally {
          setScanning(false);
        }
      },
      () => {
        onError("位置情報の取得を許可してください");
        setScanning(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5000 },
    );
  };

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={scan}
        disabled={scanning}
        className="w-full rounded-md bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--bg)] shadow-lg disabled:opacity-60"
      >
        {scanning ? "スキャン中…" : "付近をスキャン"}
      </button>
      {result && (
        <p className="rounded-md bg-[var(--panel)]/95 px-3 py-2 text-center text-xs text-[var(--muted)]">
          {result}
        </p>
      )}
    </div>
  );
}
