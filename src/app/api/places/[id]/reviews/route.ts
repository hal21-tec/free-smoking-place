import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { POINTS } from "@/lib/points";
import { grantPointsOnce } from "@/lib/grant-points";
import { placeDetailInclude } from "@/lib/place-query";
import { requireActor } from "@/lib/api-guard";
import { clientIp, rateLimitAllow } from "@/lib/rate-limit";

const schema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional().nullable(),
});

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const gate = await requireActor(req);
  if (gate.error) return gate.error;

  const rateKey = gate.user.isGuest
    ? `review:guest:${gate.user.id}:${clientIp(req)}`
    : `review:${gate.user.id}:${clientIp(req)}`;
  if (!rateLimitAllow(rateKey, 30, 60_000)) {
    return NextResponse.json({ error: "リクエストが多すぎます。少し待ってください" }, { status: 429 });
  }

  const { id: placeId } = await params;
  const place = await prisma.smokingPlace.findUnique({ where: { id: placeId } });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "評価は1〜5で入力してください" }, { status: 400 });
  }

  const existing = await prisma.review.findUnique({
    where: {
      userId_placeId: { userId: gate.user.id, placeId },
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.review.upsert({
      where: { userId_placeId: { userId: gate.user.id, placeId } },
      create: {
        userId: gate.user.id,
        placeId,
        rating: parsed.data.rating,
        comment: parsed.data.comment ?? null,
      },
      update: {
        rating: parsed.data.rating,
        comment: parsed.data.comment ?? null,
      },
    });

    if (!existing && place.authorId !== gate.user.id) {
      await grantPointsOnce(
        tx,
        place.authorId,
        POINTS.REVIEW_RECEIVED,
        `review_from:${gate.user.id}:${placeId}`,
      );
    }
  });

  const updated = await prisma.smokingPlace.findUniqueOrThrow({
    where: { id: placeId },
    include: placeDetailInclude,
  });

  return NextResponse.json({ place: toPlaceDto(updated, gate.user.id) });
}
