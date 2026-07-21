"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APIProvider, Map, Marker, useMap } from "@vis.gl/react-google-maps";
import { useSession } from "next-auth/react";
import type { PlaceDto } from "@/lib/places";
import { markerHex } from "@/lib/points";
import { PlacePanel } from "./PlacePanel";
import { PostPlaceModal } from "./PostPlaceModal";
import { ScanButton, type ScanHit } from "./ScanButton";
import { TopBar } from "./TopBar";

const DEFAULT_CENTER = { lat: 32.88888, lng: 130.8539 };

function circleIcon(color: string, opts?: { scale?: number; mine?: boolean }) {
  const scale = opts?.scale ?? 1;
  const mine = opts?.mine ?? false;
  // Larger than typical POI pins so smoking spots stand out on Google Maps
  const size = Math.round((mine ? 52 : 44) * scale);
  const r = mine ? 11 : 12;
  const ring = mine
    ? `<circle cx="22" cy="22" r="19" fill="none" stroke="#1c1a17" stroke-width="4"/>
       <circle cx="22" cy="22" r="19" fill="none" stroke="#f5d76e" stroke-width="2.5"/>`
    : `<circle cx="22" cy="22" r="18" fill="none" stroke="#fff" stroke-width="3" opacity="0.9"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 44 44">
    ${ring}
    <circle cx="22" cy="22" r="${r}" fill="${color}" stroke="#fff" stroke-width="3"/>
  </svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: { width: size, height: size },
    anchor: { x: size / 2, y: size / 2 },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}

type Props = {
  apiKey: string;
  initialPlaces: PlaceDto[];
  initialTotalPlaces?: number;
};

export function MapApp({ apiKey, initialPlaces, initialTotalPlaces }: Props) {
  const { data: session } = useSession();
  const myId = session?.user?.id ?? null;

  const [places, setPlaces] = useState<PlaceDto[]>(initialPlaces);
  const [totalPlaces, setTotalPlaces] = useState(
    initialTotalPlaces ?? initialPlaces.length,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [focusZoom, setFocusZoom] = useState<number | null>(null);
  const [postOpen, setPostOpen] = useState(false);
  const [postLatLng, setPostLatLng] = useState<{ lat: number; lng: number } | null>(null);
  const [pendingAdd, setPendingAdd] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [scanHits, setScanHits] = useState<ScanHit[]>([]);
  const [listOpen, setListOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statsKey, setStatsKey] = useState(0);

  const selected = useMemo(
    () => places.find((p) => p.id === selectedId) ?? null,
    [places, selectedId],
  );

  const nearestThree = useMemo(() => scanHits.slice(0, 3), [scanHits]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/places", { cache: "no-store" });
      const data = await res.json();
      if (Array.isArray(data.places)) setPlaces(data.places);
      if (typeof data.total === "number") setTotalPlaces(data.total);
    } catch {
      /* keep current */
    }
  }, []);

  const upsertPlace = (place: PlaceDto) => {
    setPlaces((prev) => {
      const idx = prev.findIndex((p) => p.id === place.id);
      if (idx === -1) {
        setTotalPlaces((n) => n + 1);
        return [place, ...prev];
      }
      const copy = [...prev];
      copy[idx] = place;
      return copy;
    });
  };

  const applyPosition = useCallback(
    (pos: GeolocationPosition, pan: boolean) => {
      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setUserPos(next);
      if (pan) {
        setCenter(next);
        setFocusZoom(15);
      }
    },
    [],
  );

  const goToCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyPosition(pos, true);
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }, [applyPosition]);

  // Startup: ask phone for location permission / current position
  useEffect(() => {
    const t = window.setTimeout(goToCurrentLocation, 300);
    return () => window.clearTimeout(t);
  }, [goToCurrentLocation]);

  const openPostAt = (lat: number, lng: number) => {
    setPendingAdd(null);
    setPostLatLng({ lat, lng });
    setPostOpen(true);
  };

  if (!apiKey) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4 text-center">
        Google Maps API キー未設定
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey}>
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#d6d0c4]">
        <TopBar
          onPost={() => {
            setPostLatLng(userPos);
            setPostOpen(true);
          }}
          placeCount={totalPlaces}
          refreshKey={statsKey}
        />

        <div className="relative min-h-0 flex-1">
          <Map
            defaultCenter={center}
            defaultZoom={14}
            gestureHandling="greedy"
            disableDefaultUI={false}
            style={{ width: "100%", height: "100%" }}
            className="h-full w-full"
          >
            <MapController center={center} focusZoom={focusZoom} setFocusZoom={setFocusZoom} />
            <LongPressCatcher
              onLongPress={(lat, lng) => setPendingAdd({ lat, lng })}
            />

            {userPos && (
              <Marker
                position={userPos}
                title="現在地"
                zIndex={1000}
                icon={userLocationIcon()}
              />
            )}

            {places.map((place) => {
              const mine = myId != null && place.author.id === myId;
              return (
                <Marker
                  key={place.id}
                  position={{ lat: place.latitude, lng: place.longitude }}
                  title={place.title}
                  zIndex={mine ? 900 : 100}
                  onClick={() => {
                    setSelectedId(place.id);
                    setListOpen(false);
                  }}
                  icon={circleIcon(markerHex(place.color), {
                    scale:
                      selectedId === place.id ||
                      scanHits.some((h) => h.place.id === place.id)
                        ? 1.2
                        : 1,
                    mine,
                  })}
                />
              );
            })}
          </Map>

          <button
            type="button"
            onClick={goToCurrentLocation}
            disabled={locating}
            className="absolute right-3 top-3 z-20 flex h-11 w-11 items-center justify-center rounded-md bg-[var(--panel)] text-lg shadow-md"
            aria-label="現在地"
          >
            {locating ? "…" : "◎"}
          </button>

          {listOpen && nearestThree.length > 0 && (
            <div className="absolute left-3 right-3 top-3 z-30 max-h-[min(42vh,20rem)] overflow-auto rounded-lg bg-[var(--panel)] p-3 shadow-xl sm:right-auto sm:w-80">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--ink)]">近いスポット（最大3件）</p>
                <button
                  type="button"
                  onClick={() => setListOpen(false)}
                  className="min-h-10 min-w-10 rounded-md bg-black/10 text-lg text-[var(--ink)]"
                  aria-label="一覧を閉じる"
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
                        setCenter({ lat: h.place.latitude, lng: h.place.longitude });
                        setFocusZoom(17);
                      }}
                      className={`w-full rounded-md px-3 py-2.5 text-left text-sm ${
                        selectedId === h.place.id
                          ? "bg-[var(--accent)] text-white"
                          : "bg-black/5 text-[var(--ink)]"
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
                <p className="text-base font-semibold text-[var(--ink)]">
                  スポット追加しますか？
                </p>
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
                    onClick={() => openPostAt(pendingAdd.lat, pendingAdd.lng)}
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
                onHits={(hits, location) => {
                  setUserPos(location);
                  setCenter(location);
                  setFocusZoom(15);
                  setScanHits(hits);
                  setListOpen(hits.length > 0);
                  if (hits[0]) setSelectedId(hits[0].place.id);
                  void refresh();
                }}
                onError={setError}
              />
              <p className="text-center text-[10px] text-white/90 drop-shadow">
                地図を長押しでスポット追加 · ピンをタップで詳細／いいね
              </p>
              {selected && (
                <PlacePanel
                  place={selected}
                  isMine={myId != null && selected.author.id === myId}
                  onClose={() => setSelectedId(null)}
                  onUpdated={upsertPlace}
                  onStatsChanged={() => setStatsKey((k) => k + 1)}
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
                setCenter({ lat: place.latitude, lng: place.longitude });
                setPostOpen(false);
                setPostLatLng(null);
              }}
            />
          )}
        </div>
      </div>
    </APIProvider>
  );
}

function LongPressCatcher({
  onLongPress,
}: {
  onLongPress: (lat: number, lng: number) => void;
}) {
  const map = useMap();
  const onLongPressRef = useRef(onLongPress);
  onLongPressRef.current = onLongPress;

  useEffect(() => {
    if (!map) return;
    const div = map.getDiv();
    div.classList.add("map-touch-surface");

    let timer: number | undefined;
    let startX = 0;
    let startY = 0;
    let moved = false;
    let firedAt = 0;

    const clear = () => {
      if (timer != null) window.clearTimeout(timer);
      timer = undefined;
    };

    const fire = (lat: number, lng: number) => {
      const now = Date.now();
      if (now - firedAt < 800) return; // debounce double fire
      firedAt = now;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(12);
        } catch {
          /* ignore */
        }
      }
      onLongPressRef.current(lat, lng);
    };

    const overlay = new google.maps.OverlayView();
    overlay.onAdd = function onAdd() {};
    overlay.draw = function draw() {};
    overlay.onRemove = function onRemove() {};
    overlay.setMap(map);

    const toLatLng = (clientX: number, clientY: number) => {
      const rect = div.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const proj = overlay.getProjection();
      if (!proj) return null;
      const ll = proj.fromContainerPixelToLatLng(new google.maps.Point(x, y));
      return ll ? { lat: ll.lat(), lng: ll.lng() } : null;
    };

    // Block browser "Save image" / share sheet on map tiles
    const onContextMenuDom = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    div.addEventListener("contextmenu", onContextMenuDom, true);

    // Google Maps contextmenu (desktop right-click / many Android long-press)
    const mapsListener = map.addListener(
      "contextmenu",
      (e: google.maps.MapMouseEvent) => {
        if (e.latLng) fire(e.latLng.lat(), e.latLng.lng());
      },
    );

    const onStart = (clientX: number, clientY: number) => {
      moved = false;
      startX = clientX;
      startY = clientY;
      clear();
      timer = window.setTimeout(() => {
        if (moved) return;
        const ll = toLatLng(clientX, clientY);
        if (ll) fire(ll.lat, ll.lng);
      }, 550);
    };

    const onMove = (clientX: number, clientY: number) => {
      if (Math.abs(clientX - startX) > 12 || Math.abs(clientY - startY) > 12) {
        moved = true;
        clear();
      }
    };

    const touchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        clear();
        return;
      }
      onStart(e.touches[0].clientX, e.touches[0].clientY);
    };
    const touchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        clear();
        return;
      }
      onMove(e.touches[0].clientX, e.touches[0].clientY);
    };
    const mouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      onStart(e.clientX, e.clientY);
    };
    const mouseMove = (e: MouseEvent) => onMove(e.clientX, e.clientY);

    div.addEventListener("touchstart", touchStart, { passive: true });
    div.addEventListener("touchmove", touchMove, { passive: true });
    div.addEventListener("touchend", clear);
    div.addEventListener("touchcancel", clear);
    div.addEventListener("mousedown", mouseDown);
    div.addEventListener("mousemove", mouseMove);
    div.addEventListener("mouseup", clear);
    div.addEventListener("mouseleave", clear);

    return () => {
      clear();
      overlay.setMap(null);
      google.maps.event.removeListener(mapsListener);
      div.classList.remove("map-touch-surface");
      div.removeEventListener("contextmenu", onContextMenuDom, true);
      div.removeEventListener("touchstart", touchStart);
      div.removeEventListener("touchmove", touchMove);
      div.removeEventListener("touchend", clear);
      div.removeEventListener("touchcancel", clear);
      div.removeEventListener("mousedown", mouseDown);
      div.removeEventListener("mousemove", mouseMove);
      div.removeEventListener("mouseup", clear);
      div.removeEventListener("mouseleave", clear);
    };
  }, [map]);

  return null;
}

function MapController({
  center,
  focusZoom,
  setFocusZoom,
}: {
  center: { lat: number; lng: number };
  focusZoom: number | null;
  setFocusZoom: (z: number | null) => void;
}) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(center);
  }, [map, center]);
  useEffect(() => {
    if (!map || focusZoom == null) return;
    map.setZoom(focusZoom);
    setFocusZoom(null);
  }, [map, focusZoom, setFocusZoom]);
  return null;
}

function userLocationIcon() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12" fill="#3b82f6" fill-opacity="0.2"/><circle cx="14" cy="14" r="7" fill="#3b82f6" stroke="#fff" stroke-width="3"/></svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: { width: 28, height: 28 },
    anchor: { x: 14, y: 14 },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}
