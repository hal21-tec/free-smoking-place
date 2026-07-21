import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { distanceMeters, POINTS, SCAN_RADIUS_M } from "@/lib/points";

const schema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "位置情報が必要です" }, { status: 400 });
  }

  const { latitude, longitude } = parsed.data;
  const places = await prisma.smokingPlace.findMany({
    include: {
      author: { select: { id: true, name: true } },
      reviews: true,
      likes: true,
      checkIns: true,
      _count: { select: { likes: true, reviews: true, scans: true, checkIns: true } },
    },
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
          scannerId: session.user.id,
          placeId: place.id,
        },
      },
    });

    let pointsAwarded = 0;

    if (!existing) {
      await prisma.$transaction(async (tx) => {
        await tx.scan.create({
          data: {
            scannerId: session.user.id,
            placeId: place.id,
            latitude,
            longitude,
            distanceM: d,
          },
        });

        // Poster gets points when someone else scans their place
        if (place.authorId !== session.user.id) {
          pointsAwarded = POINTS.SCAN_HIT_AUTHOR;
          await tx.user.update({
            where: { id: place.authorId },
            data: { points: { increment: pointsAwarded } },
          });
          await tx.pointEvent.create({
            data: {
              userId: place.authorId,
              amount: pointsAwarded,
              reason: "scan_hit",
            },
          });

          const author = await tx.user.findUnique({
            where: { id: place.authorId },
          });
          if (
            author &&
            author.points >= POINTS.FREE_SUB_THRESHOLD &&
            !author.isSubscribed
          ) {
            const expires = new Date();
            expires.setMonth(expires.getMonth() + 1);
            await tx.user.update({
              where: { id: place.authorId },
              data: { isSubscribed: true, subExpiresAt: expires },
            });
          }
        }
      });
    }

    hits.push({
      place: toPlaceDto(place, session.user.id),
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
