import { MapApp } from "@/components/MapApp";
import { auth } from "@/lib/auth";
import { isPendingUsername } from "@/lib/auth-users";
import { ensureSchema, prisma } from "@/lib/prisma";
import { toPlaceDto, type PlaceDto } from "@/lib/places";
import { placeDetailInclude } from "@/lib/place-query";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

async function loadPlaces(userId: string | null): Promise<{ places: PlaceDto[]; total: number }> {
  try {
    await ensureSchema();
    const [places, total] = await Promise.all([
      prisma.smokingPlace.findMany({
        include: placeDetailInclude,
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.smokingPlace.count(),
    ]);
    return { places: places.map((p) => toPlaceDto(p, userId)), total };
  } catch {
    return { places: [], total: 0 };
  }
}

export default async function HomePage() {
  const session = await auth();
  if (
    session?.user?.id &&
    (session.user.profileCompleted === false || isPendingUsername(session.user.name))
  ) {
    redirect("/onboarding");
  }
  const userId = session?.user?.id ?? null;
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
  const { places: initialPlaces, total: initialTotalPlaces } = await loadPlaces(userId);
  return (
    <MapApp
      apiKey={apiKey}
      initialPlaces={initialPlaces}
      initialTotalPlaces={initialTotalPlaces}
    />
  );
}
