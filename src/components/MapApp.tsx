"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import type { PlaceDto } from "@/lib/places";
import { PlacePanel } from "./PlacePanel";
import { PostPlaceModal } from "./PostPlaceModal";
import { ScanButton, type ScanHit } from "./ScanButton";
import { TopBar } from "./TopBar";

const LeafletMapCanvas = dynamic(
  () => import("./LeafletMapCanvas").then((m) => m.LeafletMapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center bg-[#d6d0c4] text-sm text-[var(--muted)]">
        地図を準備中…
      </div>
    ),
  },
);

const DEFAULT_CENTER = { lat: 32.88888, lng: 130.8539 };

type Props = {
  initialPlaces: PlaceDto[];
};

export function MapApp({ initialPlaces }: Props) {
  const { data: session } = useSession();
  const myId = session?.user?.id ?? null;

  const [places, setPlaces] = useState<PlaceDto[]>(initialPlaces);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [zoom, setZoom] = useState(14);
  const [focusNonce, setFocusNonce] = useState(0);
  const [postOpen, setPostOpen] = useState(false);
  const [postLatLng, setPostLatLng] = useState<{ lat: number; lng: number } | null>(null);
  const [pendingAdd, setPendingAdd] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [scanHits, setScanHits] = useState<ScanHit[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = useMemo(
    () => places.find((p) => p.id === selectedId) ?? null,
    [places, selectedId],
  );
  const nearestThree = useMemo(() => scanHits.slice(0, 3), [scanHits]);
  const scanHitIds = useMemo(() => scanHits.map((h) => h.place.id), [scanHits]);

  const focusOn = useCallback((lat: number, lng: number, z = 16) => {
    setCenter({ lat, lng });
    setZoom(z);
    setFocusNonce((n) => n + 1);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/places", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data.places)) setPlaces(data.places);
    } catch {
      /* keep */
    }
  }, []);

  const goToCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(next);
        focusOn(next.lat, next.lng, 15);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 },
    );
  }, [focusOn]);

  useEffect(() => {
    const t = window.setTimeout(goToCurrentLocation, 400);
    return () => window.clearTimeout(t);
  }, [goToCurrentLocation]);

  const upsertPlace = (place: PlaceDto) => {
    setPlaces((prev) => {
      const idx = prev.findIndex((p) => p.id === place.id);
      if (idx === -1) return [place, ...prev];
      const copy = [...prev];
      copy[idx] = place;
      return copy;
    });
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#d6d0c4]">
      <TopBar
        onPost={() => {
          setPostLatLng(userPos);
          setPostOpen(true);
        }}
        placeCount={places.length}
        loading={false}
      />

      <div className="absolute inset-0 z-0">
        <LeafletMapCanvas
          center={center}
          zoom={zoom}
          focusNonce={focusNonce}
          userPos={userPos}
          places={places}
          selectedId={selectedId}
          scanHitIds={scanHitIds}
          myUserId={myId}
          onSelect={(id) => {
            setSelectedId(id);
            setListOpen(false);
          }}
          onLongPress={(lat, lng) => setPendingAdd({ lat, lng })}
        />
      </div>

      <button
        type="button"
        onClick={goToCurrentLocation}
        disabled={locating}
        className="absolute right-3 top-20 z-20 flex h-11 w-11 items-center justify-center rounded-md bg-[var(--panel)] text-lg shadow-md"
        aria-label="現在地"
      >
        {locating ? "…" : "◎"}
      </button>

      {listOpen && nearestThree.length > 0 && (
        <div className="absolute left-3 right-3 top-20 z-30 max-h-[42vh] overflow-auto rounded-lg bg-[var(--panel)] p-3 shadow-xl sm:right-auto sm:w-80">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">近いスポット（最大3件）</p>
            <button
              type="button"
              onClick={() => setListOpen(false)}
              className="flex h-11 w-11 items-center justify-center rounded-md bg-black/10 text-lg"
              aria-label="閉じる"
            >
              ✕
            </button>
          </div>
          <ul className="space-y-1.5">
            {nearestThree.map((h) => (
              <li key={h.place.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(h.place.id);
                    focusOn(h.place.latitude, h.place.longitude, 17);
                  }}
                  className={`w-full rounded-md px-3 py-2.5 text-left text-sm ${
                    selectedId === h.place.id
                      ? "bg-[var(--accent)] text-white"
                      : "bg-black/5"
                  }`}
                >
                  <span className="font-medium">{h.place.title}</span>
                  <span className="mt-0.5 block text-[11px] opacity-80">
                    {h.distanceM}m · 投稿 {h.place.author.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {pendingAdd && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-lg bg-[var(--panel)] p-4 shadow-2xl">
            <p className="text-base font-semibold">スポット追加しますか？</p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              長押しした位置に喫煙所を登録します
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPendingAdd(null)}
                className="min-h-12 rounded-md bg-black/10 text-sm"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={() => {
                  setPostLatLng(pendingAdd);
                  setPendingAdd(null);
                  setPostOpen(true);
                }}
                className="min-h-12 rounded-md bg-[var(--accent)] text-sm font-semibold text-white"
              >
                追加
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto mx-auto flex w-full max-w-lg flex-col gap-2">
          {error && (
            <p className="rounded-md bg-red-900/80 px-3 py-2 text-sm text-white">{error}</p>
          )}
          <ScanButton
            loggedIn={!!session?.user}
            onHits={(hits) => {
              setScanHits(hits);
              setListOpen(hits.length > 0);
              if (hits[0]) {
                setSelectedId(hits[0].place.id);
                focusOn(hits[0].place.latitude, hits[0].place.longitude, 16);
              }
              void refresh();
            }}
            onError={setError}
          />
          <p className="text-center text-[10px] text-white drop-shadow">
            長押しで追加 · ピンタップで詳細／いいね（OSM地図）
          </p>
          {selected && (
            <PlacePanel
              place={selected}
              isMine={myId != null && selected.author.id === myId}
              onClose={() => setSelectedId(null)}
              onUpdated={upsertPlace}
            />
          )}
        </div>
      </div>

      {postOpen && (
        <PostPlaceModal
          userPos={postLatLng ?? userPos}
          onClose={() => {
            setPostOpen(false);
            setPostLatLng(null);
          }}
          onCreated={(place) => {
            upsertPlace(place);
            setSelectedId(place.id);
            focusOn(place.latitude, place.longitude, 16);
            setPostOpen(false);
            setPostLatLng(null);
          }}
        />
      )}
    </div>
  );
}
