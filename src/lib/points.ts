export const POINTS = {
  /**
   * Reward for posting a new smoking place.
   * Registration is the hard work — bonus must beat “just checking in”.
   */
  PLACE_POSTED: 50,
  /** Ongoing owner value when others discover the spot via scan. */
  SCAN_HIT_AUTHOR: 10,
  REVIEW_RECEIVED: 12,
  /** お気に入り登録されたときのオーナー報酬 */
  LIKE_RECEIVED: 8,
  CHECKIN_SELF: 2,
  /** 他人がチェックインしたときのオーナー報酬（登録の付加価値） */
  CHECKIN_RECEIVED: 20,
  FREE_SUB_THRESHOLD: Number(process.env.POINTS_FOR_FREE_SUB ?? 100),
} as const;

export const SCAN_RADIUS_M = 150;
export const CHECKIN_RADIUS_M = 50;
/**
 * Legacy proximity for on-site actions. Closure reports are remote for now.
 * Kept for UI copy / future on-site-only delete if we re-tighten.
 */
export const CLOSURE_RADIUS_M = 100;
/**
 * “煙”カバー半径。未カバー＝未開拓。自分が登録したスポットは赤煙。
 */
export const CLAIM_RADIUS_M = 70000;
export const CHECKIN_COOLDOWN_MS = 3 * 60 * 60 * 1000;
/** Green marker if last check-in is within this window */
export const TRUST_RECENT_CHECKIN_MS = 7 * 24 * 60 * 60 * 1000; // 1 week
/** 2 distinct users → confirmed closed (red) */
export const CLOSURE_CONFIRM_REPORTS = 2;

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

/** green=recent CI; like1–3=popularity by likes; yellow/red=closure */
export type MarkerTone =
  | "green"
  | "like1"
  | "like2"
  | "like3"
  | "yellow"
  | "red"
  | "slate";

export function placeMarkerColor(opts: {
  closureReportCount: number;
  likeCount: number;
  lastCheckInAt: Date | null;
  now?: Date;
}): MarkerTone {
  if (opts.closureReportCount >= CLOSURE_CONFIRM_REPORTS) return "red";
  if (opts.closureReportCount >= 1) return "yellow";

  const now = opts.now ?? new Date();
  const recentCheckIn =
    opts.lastCheckInAt != null &&
    now.getTime() - opts.lastCheckInAt.getTime() <= TRUST_RECENT_CHECKIN_MS;
  if (recentCheckIn) return "green";

  const likes = opts.likeCount;
  if (likes >= 6) return "like3";
  if (likes >= 3) return "like2";
  if (likes >= 1) return "like1";
  return "slate";
}

export function markerHex(color: MarkerTone): string {
  switch (color) {
    case "green":
      return "#1faa5c";
    case "like3":
      return "#1d5fbf";
    case "like2":
      return "#4a8fd4";
    case "like1":
      return "#7aa8d4";
    case "yellow":
      return "#e6b800";
    case "red":
      return "#d64545";
    default:
      return "#5b6570";
  }
}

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
