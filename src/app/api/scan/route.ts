import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { distanceMeters, POINTS, SCAN_RADIUS_M } from "@/lib/points";
import { grantPointsOnce } from "@/lib/grant-points";
import { placeDetailInclude } from "@/lib/place-query";
import { requireActiveUser } from "@/lib/api-guard";
import { clientIp, rateLimitAllow } from "@/lib/rate-limit";

const schema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

/** Rough degree pad (~2km) so we don't load the entire world on each scan. */
const SCAN_BBOX_DEG = 0.02;

export async function POST(req: Request) {
  const gate = await requireActiveUser();
  if (gate.error) return gate.error;

  if (!rateLimitAllow(`scan:${gate.user.id}:${clientIp(req)}`, 15, 60_000)) {
    return NextResponse.json({ error: "スキャンが多すぎます。少し待ってください" }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "位置情報が必要です" }, { status: 400 });
  }

  const { latitude, longitude } = parsed.data;
  const places = await prisma.smokingPlace.findMany({
    where: {
      latitude: {
        gte: latitude - SCAN_BBOX_DEG,
        lte: latitude + SCAN_BBOX_DEG,
      },
      longitude: {
        gte: longitude - SCAN_BBOX_DEG,
        lte: longitude + SCAN_BBOX_DEG,
      },
    },
    include: placeDetailInclude,
    take: 200,
  });

  const hits: {
    place: ReturnType<typeof toPlaceDto>;
    distanceM: number;
    pointsAwarded: number;
  }[] = [];

  for (const place of places) {
    const d = distanceMeters(latitude, longitude, place.latitude, place.longitude);
    if (d > SCAN_RADIUS_M) continue;

    const existing = await prisma.scan.findUnique({
      where: {
        scannerId_placeId: {
          scannerId: gate.user.id,
          placeId: place.id,
        },
      },
    });

    let pointsAwarded = 0;

    if (!existing) {
      await prisma.$transaction(async (tx) => {
        await tx.scan.create({
          data: {
            scannerId: gate.user.id,
            placeId: place.id,
            latitude,
            longitude,
            distanceM: d,
          },
        });

        if (place.authorId !== gate.user.id) {
          const granted = await grantPointsOnce(
            tx,
            place.authorId,
            POINTS.SCAN_HIT_AUTHOR,
            `scan_from:${gate.user.id}:${place.id}`,
          );
          if (granted) pointsAwarded = POINTS.SCAN_HIT_AUTHOR;
        }
      });
    }

    hits.push({
      place: toPlaceDto(place, gate.user.id),
      distanceM: Math.round(d),
      pointsAwarded,
    });
  }

  hits.sort((a, b) => a.distanceM - b.distanceM);

  return NextResponse.json({
    radiusM: SCAN_RADIUS_M,
    hitCount: hits.length,
    hits,
  });
}
