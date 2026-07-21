import { MapApp } from "@/components/MapApp";
import { prisma } from "@/lib/prisma";
import { toPlaceDto, type PlaceDto } from "@/lib/places";

export const dynamic = "force-dynamic";

async function loadPlaces(): Promise<PlaceDto[]> {
  try {
    const places = await prisma.smokingPlace.findMany({
      include: {
        author: { select: { id: true, name: true } },
        reviews: { select: { rating: true, userId: true, comment: true } },
        likes: { select: { userId: true } },
        _count: { select: { likes: true, reviews: true, scans: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return places.map((p) => toPlaceDto(p, null));
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const initialPlaces = await loadPlaces();
  return <MapApp initialPlaces={initialPlaces} />;
}
