import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { POINTS } from "@/lib/points";
import { grantPointsOnce } from "@/lib/grant-points";
import { placeDetailInclude } from "@/lib/place-query";
import { requireActiveUser } from "@/lib/api-guard";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const gate = await requireActiveUser();
  if (gate.error) return gate.error;

  const { id: placeId } = await params;
  const place = await prisma.smokingPlace.findUnique({ where: { id: placeId } });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  const existing = await prisma.like.findUnique({
    where: {
      userId_placeId: { userId: gate.user.id, placeId },
    },
  });

  if (!existing && place.authorId === gate.user.id) {
    return NextResponse.json({ error: "自分の投稿はお気に入り登録できません" }, { status: 400 });
  }

  await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.like.delete({ where: { id: existing.id } });
      return;
    }

    await tx.like.create({
      data: { userId: gate.user.id, placeId },
    });

    if (place.authorId !== gate.user.id) {
      // One-time award per liker→place (re-like after unlike does not re-grant)
      await grantPointsOnce(
        tx,
        place.authorId,
        POINTS.LIKE_RECEIVED,
        `like_from:${gate.user.id}:${placeId}`,
      );
    }
  });

  const updated = await prisma.smokingPlace.findUniqueOrThrow({
    where: { id: placeId },
    include: placeDetailInclude,
  });

  return NextResponse.json({ place: toPlaceDto(updated, gate.user.id) });
}
