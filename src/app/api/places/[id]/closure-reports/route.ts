import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { placeDetailInclude } from "@/lib/place-query";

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

  const existing = await prisma.closureReport.findUnique({
    where: {
      userId_placeId: { userId: session.user.id, placeId },
    },
  });

  if (existing) {
    await prisma.closureReport.delete({ where: { id: existing.id } });
  } else {
    await prisma.closureReport.create({
      data: { userId: session.user.id, placeId },
    });
  }

  const updated = await prisma.smokingPlace.findUniqueOrThrow({
    where: { id: placeId },
    include: placeDetailInclude,
  });

  return NextResponse.json({
    place: toPlaceDto(updated, session.user.id),
    reported: !existing,
  });
}
