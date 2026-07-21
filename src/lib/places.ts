import type { SmokingPlace, Review, Like, CheckIn, User } from "@/generated/prisma/client";
import { ratingColor } from "./points";

export type PlaceWithStats = SmokingPlace & {
  reviews: Pick<Review, "rating" | "userId" | "comment">[];
  likes: Pick<Like, "userId">[];
  checkIns?: Pick<CheckIn, "userId">[];
  author: Pick<User, "id" | "name">;
  _count?: { likes: number; reviews: number; scans: number; checkIns?: number };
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
  color: "green" | "amber" | "slate";
  likedByMe: boolean;
  checkedInByMe: boolean;
  myReview: { rating: number; comment: string | null } | null;
};

export function toPlaceDto(
  place: PlaceWithStats,
  currentUserId?: string | null,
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
    likeCount: place._count?.likes ?? place.likes.length,
    checkInCount: place._count?.checkIns ?? checkIns.length,
    scanCount: place._count?.scans ?? 0,
    color: ratingColor(avgRating),
    likedByMe: currentUserId
      ? place.likes.some((l) => l.userId === currentUserId)
      : false,
    checkedInByMe: currentUserId
      ? checkIns.some((c) => c.userId === currentUserId)
      : false,
    myReview: myReview
      ? { rating: myReview.rating, comment: myReview.comment }
      : null,
  };
}
