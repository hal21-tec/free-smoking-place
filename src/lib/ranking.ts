import { prisma } from "@/lib/prisma";
import { displayUserName } from "@/lib/guest";

export type UserRankRow = {
  id: string;
  name: string;
  placesPosted: number;
};

/** Contribution ranking by places registered (投稿数). */
export async function loadUserRanking(limit = 20): Promise<UserRankRow[]> {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      _count: { select: { places: true } },
    },
    orderBy: [{ places: { _count: "desc" } }, { createdAt: "asc" }],
    take: limit,
  });

  return users
    .filter((u) => u._count.places > 0)
    .map((u) => ({
      id: u.id,
      name: displayUserName(u.name),
      placesPosted: u._count.places,
    }));
}
