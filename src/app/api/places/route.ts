import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";

const createSchema = z.object({
  title: z.string().min(1).max(80),
  description: z.string().max(500).optional().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z.string().max(200).optional().nullable(),
  placeType: z
    .enum(["outdoor", "indoor", "roof", "station", "other"])
    .default("outdoor"),
});

export async function GET() {
  const session = await auth();
  const [places, total] = await Promise.all([
    prisma.smokingPlace.findMany({
      include: {
        author: { select: { id: true, name: true } },
        reviews: { select: { rating: true, userId: true, comment: true } },
        likes: { select: { userId: true } },
        checkIns: { select: { userId: true } },
        _count: { select: { likes: true, reviews: true, scans: true, checkIns: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.smokingPlace.count(),
  ]);

  return NextResponse.json({
    total,
    places: places.map((p) => toPlaceDto(p, session?.user?.id ?? null)),
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "入力内容を確認してください" }, { status: 400 });
  }

  const place = await prisma.smokingPlace.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      address: parsed.data.address ?? null,
      placeType: parsed.data.placeType,
      authorId: session.user.id,
    },
    include: {
      author: { select: { id: true, name: true } },
      reviews: true,
      likes: true,
      checkIns: true,
      _count: { select: { likes: true, reviews: true, scans: true, checkIns: true } },
    },
  });

  return NextResponse.json({ place: toPlaceDto(place, session.user.id) }, { status: 201 });
}
