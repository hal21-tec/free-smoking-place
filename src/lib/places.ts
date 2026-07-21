import type { SmokingPlace, Review, Like, CheckIn, User } from "@/generated/prisma/client";
import {
  CHECKIN_COOLDOWN_MS,
  formatTimeAgo,
  placeMarkerColor,
  type MarkerTone,
} from "./points";

export type PlaceWithStats = SmokingPlace & {
  reviews: Pick<Review, "rating" | "userId" | "comment">[];
  likes: Pick<Like, "userId">[];
  checkIns?: Pick<CheckIn, "userId" | "createdAt">[];
  closureReports?: { userId: string }[];
  author: Pick<User, "id" | "name">;
  _count?: {
    likes: number;
    reviews: number;
    scans: number;
    checkIns?: number;
    closureReports?: number;
  };
};

export type PlaceDto = {
  id: string;
  title: string;
  description: string | null;
  latitude: number;
  longitude: number;
  address: string | null;
  placeType: string;
  createdAt: string;
  author: { id: string; name: string };
  avgRating: number | null;
  reviewCount: number;
  likeCount: number;
  checkInCount: number;
  scanCount: number;
  color: MarkerTone;
  closed: boolean;
  lastCheckInAt: string | null;
  lastCheckInLabel: string;
  likedByMe: boolean;
  /** True while this user is within the 3h cooldown for this place */
  checkInCooldownActive: boolean;
  checkInCooldownUntil: string | null;
  myReview: { rating: number; comment: string | null } | null;
  reportedClosedByMe: boolean;
};

export function toPlaceDto(
  place: PlaceWithStats,
  currentUserId?: string | null,
  now = new Date(),
): PlaceDto {
  const ratings = place.reviews.map((r) => r.rating);
  const avgRating =
    ratings.length > 0
      ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
      : null;

  const myReview = currentUserId
    ? place.reviews.find((r) => r.userId === currentUserId)
    : undefined;

  const checkIns = place.checkIns ?? [];
  const lastCheckIn = checkIns.reduce<Date | null>((best, c) => {
    const t = new Date(c.createdAt);
    if (!best || t > best) return t;
    return best;
  }, null);

  const myLast = currentUserId
    ? checkIns
        .filter((c) => c.userId === currentUserId)
        .reduce<Date | null>((best, c) => {
          const t = new Date(c.createdAt);
          if (!best || t > best) return t;
          return best;
        }, null)
    : null;

  const cooldownActive =
    myLast != null && now.getTime() - myLast.getTime() < CHECKIN_COOLDOWN_MS;
  const cooldownUntil =
    cooldownActive && myLast
      ? new Date(myLast.getTime() + CHECKIN_COOLDOWN_MS).toISOString()
      : null;

  const closed =
    (place._count?.closureReports ?? place.closureReports?.length ?? 0) > 0;
  const likeCount = place._count?.likes ?? place.likes.length;

  return {
    id: place.id,
    title: place.title,
    description: place.description,
    latitude: place.latitude,
    longitude: place.longitude,
    address: place.address,
    placeType: place.placeType,
    createdAt: place.createdAt.toISOString(),
    author: { id: place.author.id, name: place.author.name },
    avgRating,
    reviewCount: place._count?.reviews ?? place.reviews.length,
    likeCount,
    checkInCount: place._count?.checkIns ?? checkIns.length,
    scanCount: place._count?.scans ?? 0,
    color: placeMarkerColor({
      closed,
      likeCount,
      lastCheckInAt: lastCheckIn,
      now,
    }),
    closed,
    lastCheckInAt: lastCheckIn?.toISOString() ?? null,
    lastCheckInLabel: formatTimeAgo(lastCheckIn, now),
    likedByMe: currentUserId
      ? place.likes.some((l) => l.userId === currentUserId)
      : false,
    checkInCooldownActive: cooldownActive,
    checkInCooldownUntil: cooldownUntil,
    myReview: myReview
      ? { rating: myReview.rating, comment: myReview.comment }
      : null,
    reportedClosedByMe: currentUserId
      ? (place.closureReports ?? []).some((r) => r.userId === currentUserId)
      : false,
  };
}
