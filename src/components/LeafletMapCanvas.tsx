"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { PlaceDto } from "@/lib/places";
import { markerHex } from "@/lib/points";

type Props = {
  center: { lat: number; lng: number };
  zoom: number;
  focusNonce: number;
  userPos: { lat: number; lng: number } | null;
  places: PlaceDto[];
  selectedId: string | null;
  scanHitIds: string[];
  myUserId: string | null;
  onSelect: (id: string) => void;
  onLongPress: (lat: number, lng: number) => void;
};

function makeIcon(color: string, mine: boolean, active: boolean) {
  const size = active ? 28 : mine ? 26 : 22;
  const ring = mine
    ? `<circle cx="14" cy="14" r="12" fill="none" stroke="#1c1a17" stroke-width="3"/><circle cx="14" cy="14" r="12" fill="none" stroke="#f5d76e" stroke-width="2"/>`
    : "";
  const svg = encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 28 28">${ring}<circle cx="14" cy="14" r="8" fill="${color}" stroke="#fff" stroke-width="2"/></svg>`,
  );
  return L.icon({
    iconUrl: `data:image/svg+xml,${svg}`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

const userIcon = L.icon({
  iconUrl: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12" fill="#3b82f6" fill-opacity="0.25"/><circle cx="14" cy="14" r="7" fill="#3b82f6" stroke="#fff" stroke-width="3"/></svg>`,
  )}`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export function LeafletMapCanvas({
  center,
  zoom,
  focusNonce,
  userPos,
  places,
  selectedId,
  scanHitIds,
  myUserId,
  onSelect,
  onLongPress,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  const onLongPressRef = useRef(onLongPress);
  onSelectRef.current = onSelect;
  onLongPressRef.current = onLongPress;

  // init map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true,
    }).setView([center.lat, center.lng], zoom);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
    }).addTo(map);

    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Long press
    let timer: number | undefined;
    let startLatLng: L.LatLng | null = null;
    let moved = false;

    const clear = () => {
      if (timer != null) window.clearTimeout(timer);
      timer = undefined;
    };

    const onDown = (e: L.LeafletMouseEvent) => {
      moved = false;
      startLatLng = e.latlng;
      clear();
      timer = window.setTimeout(() => {
        if (!moved && startLatLng) {
          onLongPressRef.current(startLatLng.lat, startLatLng.lng);
        }
      }, 650);
    };
    const onMove = (e: L.LeafletMouseEvent) => {
      if (!startLatLng) return;
      if (startLatLng.distanceTo(e.latlng) > 20) {
        moved = true;
        clear();
      }
    };

    map.on("mousedown", onDown);
    map.on("mousemove", onMove);
    map.on("mouseup", clear);
    map.on("dragstart", clear);
    // touch via DOM
    const el = map.getContainer();
    const touchStart = (ev: TouchEvent) => {
      if (ev.touches.length !== 1) return;
      const t = ev.touches[0];
      const rect = el.getBoundingClientRect();
      const containerPoint = L.point(t.clientX - rect.left, t.clientY - rect.top);
      startLatLng = map.containerPointToLatLng(containerPoint);
      moved = false;
      clear();
      timer = window.setTimeout(() => {
        if (!moved && startLatLng) {
          onLongPressRef.current(startLatLng.lat, startLatLng.lng);
        }
      }, 650);
    };
    const touchMove = (ev: TouchEvent) => {
      if (!startLatLng || ev.touches.length !== 1) return;
      const t = ev.touches[0];
      const rect = el.getBoundingClientRect();
      const ll = map.containerPointToLatLng(
        L.point(t.clientX - rect.left, t.clientY - rect.top),
      );
      if (startLatLng.distanceTo(ll) > 20) {
        moved = true;
        clear();
      }
    };
    el.addEventListener("touchstart", touchStart, { passive: true });
    el.addEventListener("touchmove", touchMove, { passive: true });
    el.addEventListener("touchend", clear);
    el.addEventListener("touchcancel", clear);

    // Fix size after mount (mobile / tunnel)
    requestAnimationFrame(() => map.invalidateSize());
    const t = window.setTimeout(() => map.invalidateSize(), 300);

    return () => {
      clear();
      window.clearTimeout(t);
      el.removeEventListener("touchstart", touchStart);
      el.removeEventListener("touchmove", touchMove);
      el.removeEventListener("touchend", clear);
      el.removeEventListener("touchcancel", clear);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // pan/zoom when focus changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([center.lat, center.lng], zoom, { animate: true });
    map.invalidateSize();
  }, [center.lat, center.lng, zoom, focusNonce]);

  // user marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!userPos) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }
    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker([userPos.lat, userPos.lng], {
        icon: userIcon,
        zIndexOffset: 1000,
      }).addTo(map);
    } else {
      userMarkerRef.current.setLatLng([userPos.lat, userPos.lng]);
    }
  }, [userPos]);

  // place markers
  useEffect(() => {
    const group = markersRef.current;
    if (!group) return;
    group.clearLayers();
    for (const place of places) {
      const mine = myUserId != null && place.author.id === myUserId;
      const active = selectedId === place.id || scanHitIds.includes(place.id);
      const marker = L.marker([place.latitude, place.longitude], {
        icon: makeIcon(markerHex(place.color), mine, active),
        zIndexOffset: mine ? 900 : 100,
      });
      marker.on("click", () => onSelectRef.current(place.id));
      group.addLayer(marker);
    }
  }, [places, selectedId, scanHitIds, myUserId]);

  return <div ref={containerRef} className="h-full w-full" style={{ minHeight: "100%" }} />;
}
