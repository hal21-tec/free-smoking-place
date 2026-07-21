import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { POINTS } from "@/lib/points";

const schema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional().nullable(),
});

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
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
      userId_placeId: { userId: session.user.id, placeId },
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.review.upsert({
      where: { userId_placeId: { userId: session.user.id, placeId } },
      create: {
        userId: session.user.id,
        placeId,
        rating: parsed.data.rating,
        comment: parsed.data.comment ?? null,
      },
      update: {
        rating: parsed.data.rating,
        comment: parsed.data.comment ?? null,
      },
    });

    // First review from someone else → author gets points
    if (!existing && place.authorId !== session.user.id) {
      const author = await tx.user.update({
        where: { id: place.authorId },
        data: { points: { increment: POINTS.REVIEW_RECEIVED } },
      });
      await tx.pointEvent.create({
        data: {
          userId: place.authorId,
          amount: POINTS.REVIEW_RECEIVED,
          reason: "review_received",
        },
      });
      if (author.points >= POINTS.FREE_SUB_THRESHOLD && !author.isSubscribed) {
        const expires = new Date();
        expires.setMonth(expires.getMonth() + 1);
        await tx.user.update({
          where: { id: place.authorId },
          data: { isSubscribed: true, subExpiresAt: expires },
        });
      }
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
