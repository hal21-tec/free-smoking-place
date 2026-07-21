import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { POINTS } from "@/lib/points";
import { grantPoints } from "@/lib/grant-points";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const { id: placeId } = await params;
  const place = await prisma.smokingPlace.findUnique({ where: { id: placeId } });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  const existing = await prisma.like.findUnique({
    where: {
      userId_placeId: { userId: session.user.id, placeId },
    },
  });

  if (!existing && place.authorId === session.user.id) {
    return NextResponse.json({ error: "自分の投稿にはいいねできません" }, { status: 400 });
  }

  await prisma.$transaction(async (tx) => {
    if (existing) {
      await tx.like.delete({ where: { id: existing.id } });
      return;
    }

    await tx.like.create({
      data: { userId: session.user.id, placeId },
    });

    if (place.authorId !== session.user.id) {
      await grantPoints(
        tx,
        place.authorId,
        POINTS.LIKE_RECEIVED,
        "like_received",
      );
    }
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

  return NextResponse.json({ place: toPlaceDto(updated, session.user.id) });
}
