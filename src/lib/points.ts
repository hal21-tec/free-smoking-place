export const POINTS = {
  SCAN_HIT_AUTHOR: 10,
  REVIEW_RECEIVED: 2,
  /** Other user's like → author */
  LIKE_RECEIVED: 50,
  /** Check-in actor */
  CHECKIN_SELF: 1,
  /** Other user's check-in → author */
  CHECKIN_RECEIVED: 50,
  FREE_SUB_THRESHOLD: Number(process.env.POINTS_FOR_FREE_SUB ?? 100),
} as const;

/** Nearby radius for scan (meters) */
export const SCAN_RADIUS_M = 150;

/** Check-in must be closer (meters) */
export const CHECKIN_RADIUS_M = 50;

/** Same place cannot be checked in again by same user within this window */
export const CHECKIN_COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3 hours

/** "Recent" check-in window for trusted (green) markers */
export const TRUST_RECENT_CHECKIN_MS = 24 * 60 * 60 * 1000; // 24 hours

/** Likes needed (with recent check-in) for green trust marker */
export const TRUST_MIN_LIKES = 1;

/** Haversine distance in meters */
export function distanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export type MarkerTone = "green" | "yellow" | "slate";

export function placeMarkerColor(opts: {
  closed: boolean;
  likeCount: number;
  lastCheckInAt: Date | null;
  now?: Date;
}): MarkerTone {
  if (opts.closed) return "yellow";
  const now = opts.now ?? new Date();
  const recent =
    opts.lastCheckInAt != null &&
    now.getTime() - opts.lastCheckInAt.getTime() <= TRUST_RECENT_CHECKIN_MS;
  if (opts.likeCount >= TRUST_MIN_LIKES && recent) return "green";
  return "slate";
}

export function markerHex(color: MarkerTone): string {
  switch (color) {
    case "green":
      return "#1faa5c";
    case "yellow":
      return "#e6b800";
    default:
      return "#5b6570";
  }
}

/** e.g. "たった今" / "12分前" / "3時間前" / "2日前" */
export function formatTimeAgo(at: Date | string | null | undefined, now = new Date()): string {
  if (!at) return "まだなし";
  const t = typeof at === "string" ? new Date(at) : at;
  const sec = Math.max(0, Math.floor((now.getTime() - t.getTime()) / 1000));
  if (sec < 60) return "たった今";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}分前`;
  const hour = Math.floor(min / 60);
  if (hour < 48) return `${hour}時間前`;
  const day = Math.floor(hour / 24);
  return `${day}日前`;
}

export function formatCooldownLeft(untilMs: number, now = Date.now()): string {
  const left = Math.max(0, untilMs - now);
  const min = Math.ceil(left / 60000);
  if (min <= 1) return "約1分後";
  if (min < 60) return `約${min}分後`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `約${h}時間${m}分後` : `約${h}時間後`;
}
