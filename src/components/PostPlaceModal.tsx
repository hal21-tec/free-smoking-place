"use client";

import { useEffect, useState } from "react";
import type { PlaceDto } from "@/lib/places";

type Props = {
  userPos: { lat: number; lng: number } | null;
  onClose: () => void;
  onCreated: (place: PlaceDto) => void;
};

export function PostPlaceModal({ userPos, onClose, onCreated }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [placeType, setPlaceType] = useState("outdoor");
  const [lat, setLat] = useState(userPos?.lat?.toFixed(6) ?? "");
  const [lng, setLng] = useState(userPos?.lng?.toFixed(6) ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userPos) {
      setLat(userPos.lat.toFixed(6));
      setLng(userPos.lng.toFixed(6));
    }
  }, [userPos]);

  const useCurrent = () => {
    if (!navigator.geolocation) {
      setError("位置情報が使えません");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      () => setError("位置情報の取得に失敗しました"),
      { enableHighAccuracy: true },
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || null,
          address: address || null,
          placeType,
          latitude: Number(lat),
          longitude: Number(lng),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "投稿に失敗しました");
        return;
      }
      onCreated(data.place);
    } catch {
      setError("投稿に失敗しました");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/40 p-3 sm:items-center">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-lg bg-[var(--panel)] p-4 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
            喫煙所を投稿
          </h2>
          <button type="button" onClick={onClose} className="text-[var(--muted)]">
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <label className="block text-xs text-[var(--muted)]">
            名称
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
              placeholder="例: 駅前ビル脇"
            />
          </label>

          <label className="block text-xs text-[var(--muted)]">
            タイプ
            <select
              value={placeType}
              onChange={(e) => setPlaceType(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none"
            >
              <option value="outdoor">屋外</option>
              <option value="indoor">屋内</option>
              <option value="roof">屋上</option>
              <option value="station">駅周辺</option>
              <option value="other">その他</option>
            </select>
          </label>

          <label className="block text-xs text-[var(--muted)]">
            説明
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="mt-1 w-full resize-none rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none"
              placeholder="屋根あり、灰皿多め など"
            />
          </label>

          <label className="block text-xs text-[var(--muted)]">
            住所（任意）
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs text-[var(--muted)]">
              緯度
              <input
                required
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="block text-xs text-[var(--muted)]">
              経度
              <input
                required
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={useCurrent}
            className="text-xs text-[var(--accent)] underline"
          >
            現在地を使う
          </button>

          {error && <p className="text-xs text-red-700">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-md bg-[var(--accent)] py-2.5 text-sm font-medium text-white disabled:opacity-60"
          >
            {busy ? "投稿中…" : "投稿する"}
          </button>
        </div>
      </form>
    </div>
  );
}
