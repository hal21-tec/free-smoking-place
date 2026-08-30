"use client";

import { useEffect, useState } from "react";
import type { PlaceDto } from "@/lib/places";
import { reverseGeocodeClient } from "@/lib/geocode-client";
import { LoadingDots } from "./LoadingDots";

type Props = {
  userPos: { lat: number; lng: number } | null;
  onClose: () => void;
  onCreated: (place: PlaceDto) => void;
};

/** Keep modal inside the visible viewport when the mobile keyboard opens. */
function useVisualViewportBox() {
  const [box, setBox] = useState({ top: 0, height: 0 });

  useEffect(() => {
    const sync = () => {
      const vv = window.visualViewport;
      if (!vv) {
        setBox({ top: 0, height: window.innerHeight });
        return;
      }
      setBox({ top: vv.offsetTop, height: vv.height });
    };
    sync();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  return box;
}

function scrollFieldIntoView(el: HTMLElement) {
  window.setTimeout(() => {
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 280);
}

export function PostPlaceModal({ userPos, onClose, onCreated }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [placeType, setPlaceType] = useState("outdoor");
  const [ecigOnly, setEcigOnly] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    userPos,
  );
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const viewport = useVisualViewportBox();

  useEffect(() => {
    if (userPos) setCoords(userPos);
  }, [userPos]);

  useEffect(() => {
    if (userPos || !navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setError("位置情報の取得に失敗しました");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, [userPos]);

  const useCurrent = () => {
    if (!navigator.geolocation) {
      setError("位置情報が使えません");
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setError("位置情報の取得に失敗しました");
        setLocating(false);
      },
      { enableHighAccuracy: true },
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coords) {
      setError("現在地を取得してから投稿してください");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const address = await reverseGeocodeClient(coords.lat, coords.lng);
      const res = await fetch("/api/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || null,
          placeType,
          ecigOnly,
          latitude: coords.lat,
          longitude: coords.lng,
          address,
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

  const height = viewport.height > 0 ? viewport.height : undefined;

  return (
    <div
      className="fixed left-0 right-0 z-40 flex justify-center overflow-y-auto bg-black/40 px-3 py-3"
      style={{
        top: viewport.top,
        height: height ?? "100dvh",
      }}
    >
      <form
        onSubmit={submit}
        className="my-auto flex w-full max-w-md flex-col overflow-hidden rounded-lg bg-[var(--panel)] shadow-2xl"
        style={{ maxHeight: height ? Math.max(180, height - 24) : "90dvh" }}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-black/5 px-4 py-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
            喫煙所を投稿
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-like flex h-9 w-9 items-center justify-center rounded-md border border-[var(--line)] text-[var(--muted)] shadow-sm"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          <label className="block text-xs text-[var(--muted)]">
            名称
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onFocus={(e) => scrollFieldIntoView(e.currentTarget)}
              className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--accent)]"
              placeholder="例: 駅前ビル脇"
            />
          </label>

          <label className="block text-xs text-[var(--muted)]">
            タイプ
            <select
              value={placeType}
              onChange={(e) => setPlaceType(e.target.value)}
              onFocus={(e) => scrollFieldIntoView(e.currentTarget)}
              className="mt-1 w-full rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none"
            >
              <option value="outdoor">屋外</option>
              <option value="indoor">屋内</option>
              <option value="roof">屋上</option>
              <option value="station">駅周辺</option>
              <option value="other">その他</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => setEcigOnly((v) => !v)}
            aria-pressed={ecigOnly}
            className={`btn-like flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-sm shadow-sm ${
              ecigOnly
                ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--ink)]"
                : "border-[var(--line)] bg-[var(--panel)] text-[var(--ink)]"
            }`}
          >
            <span>
              <span className="font-medium">電子タバコのみ</span>
              <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                紙巻不可・加熱式／電子タバコ専用
              </span>
            </span>
            <span
              className={`text-xs font-semibold ${
                ecigOnly ? "text-[var(--accent)]" : "text-[var(--muted)]"
              }`}
            >
              {ecigOnly ? "ON · △" : "OFF"}
            </span>
          </button>

          <label className="block text-xs text-[var(--muted)]">
            説明
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onFocus={(e) => scrollFieldIntoView(e.currentTarget)}
              rows={2}
              className="mt-1 w-full resize-none rounded-md border border-black/10 bg-white/70 px-3 py-2 text-sm outline-none"
              placeholder="屋根あり、灰皿多め など"
            />
          </label>

          <div className="rounded-md bg-black/5 px-3 py-2 text-xs text-[var(--muted)]">
            {locating
              ? "現在地を取得中…"
              : coords
                ? "位置: 現在地を使用"
                : "位置未取得"}
            <button
              type="button"
              onClick={useCurrent}
              className="ml-2 text-[var(--accent)] underline"
            >
              再取得
            </button>
          </div>

          {error && <p className="text-xs text-red-700">{error}</p>}
        </div>

        <div className="shrink-0 border-t border-black/5 px-4 py-3">
          <button
            type="submit"
            disabled={busy || !coords}
            aria-busy={busy}
            className="btn-like w-full rounded-md border border-transparent bg-[var(--accent)] py-2.5 text-sm font-medium text-white shadow-sm disabled:opacity-60"
          >
            {busy ? <LoadingDots label="投稿中" /> : "投稿する"}
          </button>
        </div>
      </form>
    </div>
  );
}
