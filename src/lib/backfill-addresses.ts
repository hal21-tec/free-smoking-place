import { prisma } from "@/lib/prisma";
import { reverseGeocodeAddress } from "@/lib/geocode";

/**
 * Fill SmokingPlace.address when missing (older posts failed Google server geocode).
 * Returns number of rows updated.
 */
export async function backfillMissingPlaceAddresses(opts?: {
  limit?: number;
  /** Only these place ids (e.g. memories currently shown). */
  placeIds?: string[];
}): Promise<number> {
  const limit = opts?.limit ?? 20;
  const places = await prisma.smokingPlace.findMany({
    where: {
      address: null,
      ...(opts?.placeIds?.length ? { id: { in: opts.placeIds } } : {}),
    },
    select: { id: true, latitude: true, longitude: true },
    take: limit,
    orderBy: { createdAt: "desc" },
  });

  let updated = 0;
  for (const p of places) {
    const address = await reverseGeocodeAddress(p.latitude, p.longitude);
    if (!address) continue;
    await prisma.smokingPlace.update({
      where: { id: p.id },
      data: { address },
    });
    updated += 1;
  }
  return updated;
}
