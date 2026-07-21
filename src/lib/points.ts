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

/** Nearby radius for scan / check-in (meters) */
export const SCAN_RADIUS_M = 150;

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

export function ratingColor(avg: number | null): "green" | "amber" | "slate" {
  if (avg == null) return "slate";
  if (avg >= 4) return "green";
  if (avg >= 2.5) return "amber";
  return "slate";
}

export function markerHex(color: "green" | "amber" | "slate"): string {
  switch (color) {
    case "green":
      return "#2f9e6b";
    case "amber":
      return "#c9892d";
    default:
      return "#6b7280";
  }
}
