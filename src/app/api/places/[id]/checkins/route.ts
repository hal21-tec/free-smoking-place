import { NextResponse } from "next/server";
import { ensureSchema, prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import {
  CHECKIN_COOLDOWN_MS,
  CHECKIN_RADIUS_M,
  distanceMeters,
  formatCooldownLeft,
  POINTS,
} from "@/lib/points";
import { grantPoints, grantPointsOnce } from "@/lib/grant-points";
import { placeDetailInclude } from "@/lib/place-query";
import { requireActor } from "@/lib/api-guard";
import { clientIp, rateLimitAllow } from "@/lib/rate-limit";
import { clearPlaceMemory } from "@/lib/place-memory";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  await ensureSchema();
  const gate = await requireActor(req);
  if (gate.error) return gate.error;

  const rateKey = gate.user.isGuest
    ? `checkin:guest:${gate.user.id}:${clientIp(req)}`
    : `checkin:${gate.user.id}:${clientIp(req)}`;
  if (!rateLimitAllow(rateKey, 20, 60_000)) {
    return NextResponse.json({ error: "リクエストが多すぎます。少し待ってください" }, { status: 429 });
  }

  const { id: placeId } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    latitude?: number;
    longitude?: number;
  };

  if (
    typeof body.latitude !== "number" ||
    typeof body.longitude !== "number" ||
    !Number.isFinite(body.latitude) ||
    !Number.isFinite(body.longitude)
  ) {
    return NextResponse.json({ error: "位置情報が必要です" }, { status: 400 });
  }

  const place = await prisma.smokingPlace.findUnique({ where: { id: placeId } });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  const distanceM = distanceMeters(
    body.latitude,
    body.longitude,
    place.latitude,
    place.longitude,
  );
  if (distanceM > CHECKIN_RADIUS_M) {
    return NextResponse.json(
      {
        error: `チェックインは半径 ${CHECKIN_RADIUS_M}m 以内です（現在 約${Math.round(distanceM)}m）`,
      },
      { status: 400 },
    );
  }

  const existing = await prisma.checkIn.findUnique({
    where: {
      userId_placeId: { userId: gate.user.id, placeId },
    },
  });

  if (existing) {
    const elapsed = Date.now() - existing.createdAt.getTime();
    if (elapsed < CHECKIN_COOLDOWN_MS) {
      const until = existing.createdAt.getTime() + CHECKIN_COOLDOWN_MS;
      return NextResponse.json(
        {
          error: `同じ場所への再チェックインは3時間後です（${formatCooldownLeft(until)}）`,
        },
        { status: 400 },
      );
    }
  }

  const isOwnPlace = place.authorId === gate.user.id;
  const dayKey = new Date().toISOString().slice(0, 10);
  const pointsGained = gate.user.isGuest ? 0 : POINTS.CHECKIN_SELF;

  await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.checkIn.update({
        where: { id: existing.id },
        data: {
          createdAt: new Date(),
          latitude: body.latitude!,
          longitude: body.longitude!,
          distanceM,
        },
      });
    } else {
      await tx.checkIn.create({
        data: {
          userId: gate.user.id,
          placeId,
          latitude: body.latitude!,
          longitude: body.longitude!,
          distanceM,
        },
      });
    }

    if (!gate.user.isGuest) {
      await grantPoints(tx, gate.user.id, POINTS.CHECKIN_SELF, "checkin_self");
    }
    if (!isOwnPlace) {
      await grantPointsOnce(
        tx,
        place.authorId,
        POINTS.CHECKIN_RECEIVED,
        `checkin_from:${gate.user.id}:${placeId}:${dayKey}`,
      );
    }
  });

  // Next check-in clears the previous memory photo (tagging style).
  await clearPlaceMemory(placeId);

  const updated = await prisma.smokingPlace.findUniqueOrThrow({
    where: { id: placeId },
    include: placeDetailInclude,
  });

  return NextResponse.json({
    place: toPlaceDto(updated, gate.user.id),
    pointsGained,
    authorPointsGained: isOwnPlace ? 0 : POINTS.CHECKIN_RECEIVED,
    canAddMemory: !gate.user.isGuest,
  });
}
