"use client";

const STORAGE_KEY = "fsp-guest-id";

function randomGuestId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `g_${hex}`;
}

/** Stable anonymous actor id for check-in / review without login. */
export function getGuestId(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && /^g_[a-f0-9]{32}$/i.test(existing)) return existing.toLowerCase();
    const next = randomGuestId();
    window.localStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    return randomGuestId();
  }
}

/** Headers for guest-capable API calls (omit when logged-in session cookies apply). */
export function guestHeaders(extra?: HeadersInit): HeadersInit {
  return {
    "Content-Type": "application/json",
    "X-Guest-Id": getGuestId(),
    ...extra,
  };
}
