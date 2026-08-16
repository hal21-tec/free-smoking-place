import { prisma } from "@/lib/prisma";

export type PlaceRankRow = {
  id: string;
  title: string;
  address: string | null;
  placeType: string;
  score: number;
  checkIns: number;
  likes: number;
  authorName: string;
};

export type UserRankRow = {
  id: string;
  name: string;
  points: number;
  placesPosted: number;
  weeklyUses: number;
};

/** Place ranking by recent activity (7d check-ins + likes from others). */
export async function loadPlaceRanking(limit = 20): Promise<PlaceRankRow[]> {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const places = await prisma.smokingPlace.findMany({
    select: {
      id: true,
      title: true,
      address: true,
      placeType: true,
      authorId: true,
      author: { select: { name: true } },
      checkIns: {
        where: { createdAt: { gte: weekAgo } },
        select: { userId: true },
      },
      likes: {
        where: { createdAt: { gte: weekAgo } },
        select: { userId: true },
      },
    },
    take: 200,
    orderBy: { createdAt: "desc" },
  });

  const rows: PlaceRankRow[] = places.map((p) => {
    const checkIns = p.checkIns.filter((c) => c.userId !== p.authorId).length;
    const likes = p.likes.filter((l) => l.userId !== p.authorId).length;
    const score = checkIns * 3 + likes;
    return {
      id: p.id,
      title: p.title,
      address: p.address,
      placeType: p.placeType,
      score,
      checkIns,
      likes,
      authorName: p.author.name,
    };
  });

  return rows
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || b.checkIns - a.checkIns)
    .slice(0, limit);
}

/** Owner ranking by points (demo-friendly). */
export async function loadUserRanking(limit = 20): Promise<UserRankRow[]> {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      points: true,
      _count: { select: { places: true } },
      places: {
        select: {
          checkIns: {
            where: { createdAt: { gte: weekAgo } },
            select: { userId: true },
          },
          likes: {
            where: { createdAt: { gte: weekAgo } },
            select: { userId: true },
          },
        },
      },
    },
    orderBy: [{ points: "desc" }, { createdAt: "asc" }],
    take: Math.max(limit, 30),
  });

  const rows = users.map((u) => {
    let weeklyUses = 0;
    for (const place of u.places) {
      weeklyUses += place.checkIns.filter((c) => c.userId !== u.id).length;
      weeklyUses += place.likes.filter((l) => l.userId !== u.id).length;
    }
    return {
      id: u.id,
      name: u.name,
      points: u.points,
      placesPosted: u._count.places,
      weeklyUses,
    };
  });

  return rows.slice(0, limit);
}
