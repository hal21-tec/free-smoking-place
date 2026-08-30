"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APIProvider, Map, Marker, useMap } from "@vis.gl/react-google-maps";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import type { PlaceDto } from "@/lib/places";
import { CHECKIN_RADIUS_M, CLAIM_RADIUS_M, distanceMeters, markerHex } from "@/lib/points";
import { PlacePanel } from "./PlacePanel";
import { PostPlaceModal } from "./PostPlaceModal";
import { RulesIntroModal } from "./RulesIntroModal";
import { TopBar } from "./TopBar";

function LocationArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={className}
      fill="currentColor"
    >
      {/* Google Maps-style “near me” / my-location arrow */}
      <path d="M21 3 3 11.53v.98l6.84 2.65L12.49 22h.98L21 3z" />
    </svg>
  );
}

const DEFAULT_CENTER = { lat: 32.88888, lng: 130.8539 };

/** 100 soft stops for canvas radial smoke (smooth fade, no ring edges). */
const SMOKE_STOPS = 100;

function metersToPixels(lat: number, meters: number, zoom: number): number {
  const metersPerPx =
    (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
  return meters / metersPerPx;
}

/**
 * Wide Japan view: dense ash so regions read clearly.
 * Fade starts early so mid-zoom stays readable; street zoom is lightest.
 */
function smokeDensityForZoom(zoom: number): number {
  if (zoom <= 5) return 1;
  if (zoom >= 12) return 0.18;
  return 1 - ((zoom - 5) / 7) * 0.82;
}

/**
 * Canvas smoke layer: gray/red claim haze with 100-stop radial gradients.
 * Avoids thousands of Google Circle overlays which show hard edges and lag.
 */
function SmokeOverlay({
  places,
  myId,
}: {
  places: PlaceDto[];
  myId: string | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;

    let canvas: HTMLCanvasElement | null = null;
    let cancelled = false;

    const overlay = new google.maps.OverlayView();

    overlay.onAdd = function onAdd() {
      canvas = document.createElement("canvas");
      canvas.style.position = "absolute";
      canvas.style.left = "0";
      canvas.style.top = "0";
      canvas.style.pointerEvents = "none";
      this.getPanes()?.overlayLayer.appendChild(canvas);
    };

    overlay.draw = function draw() {
      if (!canvas || cancelled) return;
      const proj = this.getProjection();
      if (!proj) return;
      const zoom = map.getZoom();
      if (typeof zoom !== "number") return;
      const bounds = map.getBounds();
      if (!bounds) return;

      const sw = proj.fromLatLngToDivPixel(bounds.getSouthWest());
      const ne = proj.fromLatLngToDivPixel(bounds.getNorthEast());
      if (!sw || !ne) return;

      const w = Math.max(1, Math.ceil(ne.x - sw.x));
      const h = Math.max(1, Math.ceil(sw.y - ne.y));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.style.left = `${sw.x}px`;
      canvas.style.top = `${ne.y}px`;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const padDeg = CLAIM_RADIUS_M / 111_320;
      const neLat = bounds.getNorthEast().lat();
      const neLng = bounds.getNorthEast().lng();
      const swLat = bounds.getSouthWest().lat();
      const swLng = bounds.getSouthWest().lng();

      for (const place of places) {
        if (place.closedConfirmed) continue;
        if (
          place.latitude < swLat - padDeg ||
          place.latitude > neLat + padDeg ||
          place.longitude < swLng - padDeg ||
          place.longitude > neLng + padDeg
        ) {
          continue;
        }

        const center = proj.fromLatLngToDivPixel(
          new google.maps.LatLng(place.latitude, place.longitude),
        );
        if (!center) continue;

        const x = center.x - sw.x;
        const y = center.y - ne.y;
        const radiusPx = metersToPixels(place.latitude, CLAIM_RADIUS_M, zoom);
        if (radiusPx < 2) continue;

        const mine = myId != null && place.author.id === myId;
        const rgb = mine ? "185,28,28" : "40,44,50";
        const density = smokeDensityForZoom(zoom);
        const peak = (mine ? 0.32 : 0.68) * density;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, radiusPx);

        for (let i = 0; i <= SMOKE_STOPS; i++) {
          const t = i / SMOKE_STOPS;
          const alpha = peak * (1 - t) ** 1.7;
          grad.addColorStop(t, `rgba(${rgb},${alpha.toFixed(4)})`);
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radiusPx, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    overlay.onRemove = function onRemove() {
      canvas?.parentElement?.removeChild(canvas);
      canvas = null;
    };

    overlay.setMap(map);

    const redraw = () => {
      if (!cancelled) overlay.draw();
    };
    const listeners = [
      map.addListener("idle", redraw),
      map.addListener("bounds_changed", redraw),
      map.addListener("zoom_changed", redraw),
    ];

    redraw();

    return () => {
      cancelled = true;
      for (const l of listeners) google.maps.event.removeListener(l);
      overlay.setMap(null);
    };
  }, [map, places, myId]);

  return null;
}

function circleIcon(
  color: string,
  opts?: { scale?: number; mine?: boolean; ecigOnly?: boolean },
) {
  const scale = opts?.scale ?? 1;
  const mine = opts?.mine ?? false;
  const ecigOnly = opts?.ecigOnly ?? false;
  // Diameter ~half of earlier size; extra room when triangle frame is drawn
  const base = mine ? 28 : 24;
  const size = Math.round((ecigOnly ? base * 1.35 : base) * scale);
  const r = mine ? 11 : 12;
  const ring = mine
    ? `<circle cx="22" cy="24" r="14" fill="none" stroke="#1c1a17" stroke-width="3.5"/>
       <circle cx="22" cy="24" r="14" fill="none" stroke="#f5d76e" stroke-width="2"/>`
    : `<circle cx="22" cy="24" r="13" fill="none" stroke="#fff" stroke-width="2.5" opacity="0.95"/>`;
  const triangle = ecigOnly
    ? `<polygon points="22,2 41,40 3,40" fill="none" stroke="#1c1a17" stroke-width="2.4" stroke-linejoin="round"/>`
    : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 44 44">
    ${triangle}
    ${ring}
    <circle cx="22" cy="24" r="${r}" fill="${color}" stroke="#fff" stroke-width="2.5"/>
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
  const router = useRouter();
  const myId = session?.user?.id ?? null;

  const [places, setPlaces] = useState<PlaceDto[]>(initialPlaces);
  const [totalPlaces, setTotalPlaces] = useState(
    initialTotalPlaces ?? initialPlaces.length,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [focusZoom, setFocusZoom] = useState<number | null>(null);
  const [followUser, setFollowUser] = useState(true);
  const [postOpen, setPostOpen] = useState(false);
  const [postLatLng, setPostLatLng] = useState<{ lat: number; lng: number } | null>(null);
  const [pendingAdd, setPendingAdd] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statsKey, setStatsKey] = useState(0);

  const followUserRef = useRef(followUser);
  followUserRef.current = followUser;
  const focusedFromQuery = useRef(false);
  const skipStartupFollow = useRef(false);

  const selected = useMemo(
    () => places.find((p) => p.id === selectedId) ?? null,
    [places, selectedId],
  );

  const nearbyPlace = useMemo(() => {
    if (!userPos) return null;
    let best: { place: PlaceDto; distanceM: number } | null = null;
    for (const place of places) {
      if (place.closedConfirmed) continue;
      const d = distanceMeters(
        userPos.lat,
        userPos.lng,
        place.latitude,
        place.longitude,
      );
      if (d > CHECKIN_RADIUS_M) continue;
      if (!best || d < best.distanceM) best = { place, distanceM: d };
    }
    return best;
  }, [userPos, places]);

  useEffect(() => {
    if (focusedFromQuery.current || places.length === 0) return;
    const id = new URLSearchParams(window.location.search).get("place");
    if (!id) return;
    const p = places.find((x) => x.id === id);
    if (!p) return;
    focusedFromQuery.current = true;
    skipStartupFollow.current = true;
    setSelectedId(p.id);
    setCenter({ lat: p.latitude, lng: p.longitude });
    setFocusZoom(16);
    setFollowUser(false);
    router.replace("/", { scroll: false });
  }, [places, router]);

  const refresh = useCallback(async () => {
    try {
      const { getGuestId } = await import("@/lib/guest-client");
      const res = await fetch("/api/places", {
        cache: "no-store",
        headers: { "X-Guest-Id": getGuestId() },
      });
      const data = await res.json();
      if (Array.isArray(data.places)) setPlaces(data.places);
      if (typeof data.total === "number") setTotalPlaces(data.total);
    } catch {
      /* keep current */
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [myId, refresh]);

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

  const goToCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    skipStartupFollow.current = false;
    setFollowUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(next);
        setCenter(next);
        setFocusZoom(15);
        setLocating(false);
        setError(null);
      },
      () => {
        setLocating(false);
        setError("現在地を取得できませんでした");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }, []);

  // Continuous follow while walking
  useEffect(() => {
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(next);
        if (followUserRef.current) {
          setCenter(next);
        }
      },
      () => {
        /* keep last known */
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Startup: ask for location once (also seeds follow), unless deep-linked to a place
  useEffect(() => {
    const placeId = new URLSearchParams(window.location.search).get("place");
    if (placeId) {
      skipStartupFollow.current = true;
      setFollowUser(false);
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          /* keep map on linked place */
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60_000 },
      );
      return;
    }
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
      <div className="app-chrome box-border flex h-[100dvh] w-full flex-col bg-[var(--bg)] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-[max(0.5rem,env(safe-area-inset-top))] sm:p-3">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--panel)] shadow-md">
          <TopBar
            onPost={() => {
              if (!session?.user) {
                router.push(`/login?callbackUrl=${encodeURIComponent("/")}`);
                return;
              }
              setPostLatLng(userPos);
              setPostOpen(true);
            }}
            placeCount={totalPlaces}
            refreshKey={statsKey}
          />

          <div className="relative mx-2 mb-1.5 min-h-0 flex-1 overflow-hidden rounded-lg border border-[var(--line)] bg-[#cfc8bc]">
            <RulesIntroModal />
            <Map
              defaultCenter={center}
              defaultZoom={14}
              gestureHandling="greedy"
              disableDefaultUI={false}
              rotateControl
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              {...({
                headingInteractionEnabled: true,
                tiltInteractionEnabled: true,
              } as any)}
              style={{ width: "100%", height: "100%" }}
              className="h-full w-full"
            >
              <MapController
                center={center}
                focusZoom={focusZoom}
                setFocusZoom={setFocusZoom}
                onUserGesture={() => setFollowUser(false)}
              />
              <LongPressCatcher
                onLongPress={(lat, lng) => {
                  if (!session?.user) {
                    router.push(`/login?callbackUrl=${encodeURIComponent("/")}`);
                    return;
                  }
                  setPendingAdd({ lat, lng });
                }}
              />
              <SmokeOverlay places={places} myId={myId} />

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
                const isSelected = selectedId === place.id;
                return (
                  <Marker
                    key={place.id}
                    position={{ lat: place.latitude, lng: place.longitude }}
                    title={place.title}
                    zIndex={isSelected ? 950 : mine ? 900 : 100}
                    onClick={() => setSelectedId(place.id)}
                    icon={circleIcon(markerHex(place.color), {
                      scale: isSelected ? 1.12 : 1,
                      mine,
                      ecigOnly: place.ecigOnly,
                    })}
                  />
                );
              })}
            </Map>

            <button
              type="button"
              onClick={goToCurrentLocation}
              disabled={locating}
              className={`btn-like absolute right-2 top-2 z-20 flex h-10 w-10 items-center justify-center rounded-full border shadow-md ${
                followUser
                  ? "border-transparent bg-white text-[#1a73e8]"
                  : "border-[var(--line)] bg-white text-[#5f6368]"
              }`}
              aria-label="現在地を追従"
              title={followUser ? "現在地を追従中" : "現在地へ移動・追従再開"}
            >
              {locating ? (
                <span className="text-sm">…</span>
              ) : (
                <LocationArrowIcon className="h-5 w-5" />
              )}
            </button>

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
                      className="btn-like min-h-12 rounded-md border border-[var(--line)] bg-[var(--panel)] text-sm shadow-sm"
                    >
                      キャンセル
                    </button>
                    <button
                      type="button"
                      onClick={() => openPostAt(pendingAdd.lat, pendingAdd.lng)}
                      className="btn-like min-h-12 rounded-md border border-transparent bg-[var(--accent)] text-sm font-semibold text-white shadow-sm"
                    >
                      追加
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 p-2 pb-2">
              <div className="pointer-events-auto mx-auto flex w-full max-w-lg flex-col gap-2">
                {error && (
                  <p className="rounded-md bg-red-900/80 px-3 py-2 text-sm text-white">{error}</p>
                )}
                {nearbyPlace && !selected && (
                  <button
                    type="button"
                    onClick={() => setSelectedId(nearbyPlace.place.id)}
                    className="btn-like w-full rounded-md border border-[var(--line)] bg-[var(--panel)] px-3 py-2.5 text-left shadow-md"
                  >
                    <p className="text-[10px] font-medium text-[var(--muted)]">
                      チェックイン圏内 · 約{Math.round(nearbyPlace.distanceM)}m
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                      {nearbyPlace.place.title}
                      {nearbyPlace.place.ecigOnly ? (
                        <span className="ml-1.5 text-[10px] font-medium text-[var(--muted)]">
                          △電子タバコのみ
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--accent)]">
                      タップして詳細を開く
                    </p>
                  </button>
                )}
                {selected && (
                  <PlacePanel
                    place={selected}
                    isMine={myId != null && selected.author.id === myId}
                    onClose={() => setSelectedId(null)}
                    onUpdated={upsertPlace}
                    onDeleted={(id) => {
                      setPlaces((prev) => prev.filter((p) => p.id !== id));
                      setTotalPlaces((n) => Math.max(0, n - 1));
                      setSelectedId(null);
                      setStatsKey((k) => k + 1);
                    }}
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
                  setStatsKey((k) => k + 1);
                }}
              />
            )}
          </div>

          <div className="shrink-0 border-t border-[var(--line)] px-3 py-2">
            <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] leading-snug text-[var(--muted)]">
              <li className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ background: "#1faa5c" }}
                  aria-hidden
                />
                緑＝1週間以内のチェックイン
              </li>
              <li className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ background: "#e6b800" }}
                  aria-hidden
                />
                黄＝閉鎖されてるかも？
              </li>
              <li className="inline-flex items-center gap-1">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ background: "#d64545" }}
                  aria-hidden
                />
                赤＝2人が閉鎖を報告
              </li>
              <li className="inline-flex items-center gap-1">
                <span className="text-[11px] leading-none text-[var(--ink)]" aria-hidden>
                  △
                </span>
                三角＝電子タバコのみ
              </li>
            </ul>
          </div>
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
      if (now - firedAt < 800) return;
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

    const onContextMenuDom = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    div.addEventListener("contextmenu", onContextMenuDom, true);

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
  onUserGesture,
}: {
  center: { lat: number; lng: number };
  focusZoom: number | null;
  setFocusZoom: (z: number | null) => void;
  onUserGesture: () => void;
}) {
  const map = useMap();
  const onUserGestureRef = useRef(onUserGesture);
  onUserGestureRef.current = onUserGesture;

  useEffect(() => {
    if (!map) return;
    map.panTo(center);
  }, [map, center]);

  useEffect(() => {
    if (!map || focusZoom == null) return;
    map.setZoom(focusZoom);
    setFocusZoom(null);
  }, [map, focusZoom, setFocusZoom]);

  useEffect(() => {
    if (!map) return;
    map.setOptions({
      rotateControl: true,
      gestureHandling: "greedy",
      // Vector-map gesture options (ignored on older raster builds)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...( {
        headingInteractionEnabled: true,
        tiltInteractionEnabled: true,
      } as any),
    });
    const drag = map.addListener("dragstart", () => onUserGestureRef.current());
    const heading = map.addListener("heading_changed", () =>
      onUserGestureRef.current(),
    );
    return () => {
      google.maps.event.removeListener(drag);
      google.maps.event.removeListener(heading);
    };
  }, [map]);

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
