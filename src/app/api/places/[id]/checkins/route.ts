import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { distanceMeters, POINTS, SCAN_RADIUS_M } from "@/lib/points";
import { grantPoints } from "@/lib/grant-points";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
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

  if (place.authorId === session.user.id) {
    return NextResponse.json({ error: "自分の投稿にはチェックインできません" }, { status: 400 });
  }

  const existing = await prisma.checkIn.findUnique({
    where: {
      userId_placeId: { userId: session.user.id, placeId },
    },
  });
  if (existing) {
    return NextResponse.json({ error: "すでにチェックイン済みです" }, { status: 400 });
  }

  const distanceM = distanceMeters(
    body.latitude,
    body.longitude,
    place.latitude,
    place.longitude,
  );
  if (distanceM > SCAN_RADIUS_M) {
    return NextResponse.json(
      {
        error: `チェックインは半径 ${SCAN_RADIUS_M}m 以内です（現在 約${Math.round(distanceM)}m）`,
      },
      { status: 400 },
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.checkIn.create({
      data: {
        userId: session.user.id,
        placeId,
        latitude: body.latitude!,
        longitude: body.longitude!,
        distanceM,
      },
    });

    await grantPoints(tx, session.user.id, POINTS.CHECKIN_SELF, "checkin_self");
    await grantPoints(
      tx,
      place.authorId,
      POINTS.CHECKIN_RECEIVED,
      "checkin_received",
    );
  });

  const updated = await prisma.smokingPlace.findUniqueOrThrow({
    where: { id: placeId },
    include: {
      author: { select: { id: true, name: true } },
      reviews: true,
      likes: true,
      checkIns: true,
      _count: { select: { likes: true, reviews: true, scans: true, checkIns: true } },
    },
  });

  return NextResponse.json({
    place: toPlaceDto(updated, session.user.id),
    pointsGained: POINTS.CHECKIN_SELF,
    authorPointsGained: POINTS.CHECKIN_RECEIVED,
  });
}
