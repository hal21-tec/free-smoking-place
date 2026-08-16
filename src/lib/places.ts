import type { SmokingPlace, Review, Like, CheckIn, User } from "@/generated/prisma/client";
import { displayUserName } from "./guest";
import {
  CHECKIN_COOLDOWN_MS,
  CLOSURE_CONFIRM_REPORTS,
  formatTimeAgo,
  placeMarkerColor,
  type MarkerTone,
} from "./points";

export type PlaceReviewDto = {
  userId: string;
  userName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
};

export type PlaceMemoryDto = {
  id: string;
  imageUrl: string;
  userId: string;
  userName: string;
  createdAt: string;
};

export type PlaceWithStats = SmokingPlace & {
  reviews: (Pick<Review, "rating" | "userId" | "comment" | "createdAt"> & {
    user?: Pick<User, "name"> | null;
  })[];
  likes: Pick<Like, "userId">[];
  checkIns?: Pick<CheckIn, "userId" | "createdAt">[];
  closureReports?: { userId: string }[];
  author: Pick<User, "id" | "name">;
  memory?: {
    id: string;
    imageUrl: string;
    createdAt: Date | string;
    userId: string;
    user?: Pick<User, "name"> | null;
  } | null;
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
  ecigOnly: boolean;
  createdAt: string;
  author: { id: string; name: string };
  avgRating: number | null;
  reviewCount: number;
  likeCount: number;
  checkInCount: number;
  scanCount: number;
  color: MarkerTone;
  closedReported: boolean;
  closedConfirmed: boolean;
  closureReportCount: number;
  lastCheckInAt: string | null;
  lastCheckInLabel: string;
  likedByMe: boolean;
  checkInCooldownActive: boolean;
  checkInCooldownUntil: string | null;
  myReview: { rating: number; comment: string | null } | null;
  reviews: PlaceReviewDto[];
  reportedClosedByMe: boolean;
  canDeleteClosed: boolean;
  memory: PlaceMemoryDto | null;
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

  const closureReportCount =
    place._count?.closureReports ?? place.closureReports?.length ?? 0;
  const likeCount = place._count?.likes ?? place.likes.length;
  const closedConfirmed = closureReportCount >= CLOSURE_CONFIRM_REPORTS;
  const closedReported = closureReportCount >= 1;

  const reviews: PlaceReviewDto[] = place.reviews.map((r) => ({
    userId: r.userId,
    userName: displayUserName(r.user?.name ?? "ユーザー"),
    rating: r.rating,
    comment: r.comment,
    createdAt:
      r.createdAt instanceof Date
        ? r.createdAt.toISOString()
        : String(r.createdAt ?? ""),
  }));

  return {
    id: place.id,
    title: place.title,
    description: place.description,
    latitude: place.latitude,
    longitude: place.longitude,
    address: place.address,
    placeType: place.placeType,
    ecigOnly: Boolean(place.ecigOnly),
    createdAt: place.createdAt.toISOString(),
    author: { id: place.author.id, name: place.author.name },
    avgRating,
    reviewCount: place._count?.reviews ?? place.reviews.length,
    likeCount,
    checkInCount: place._count?.checkIns ?? checkIns.length,
    scanCount: place._count?.scans ?? 0,
    color: placeMarkerColor({
      closureReportCount,
      likeCount,
      lastCheckInAt: lastCheckIn,
      now,
    }),
    closedReported,
    closedConfirmed,
    closureReportCount,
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
    reviews,
    reportedClosedByMe: currentUserId
      ? (place.closureReports ?? []).some((r) => r.userId === currentUserId)
      : false,
    canDeleteClosed:
      closedConfirmed &&
      !!currentUserId &&
      !(place.closureReports ?? []).some((r) => r.userId === currentUserId),
    memory: place.memory
      ? {
          id: place.memory.id,
          imageUrl: place.memory.imageUrl,
          userId: place.memory.userId,
          userName: displayUserName(place.memory.user?.name ?? "ユーザー"),
          createdAt:
            place.memory.createdAt instanceof Date
              ? place.memory.createdAt.toISOString()
              : String(place.memory.createdAt),
        }
      : null,
  };
}
