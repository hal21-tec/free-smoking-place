import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, ensureSchema } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { placeDetailInclude } from "@/lib/place-query";
import { optionalActorId, requireActiveUser } from "@/lib/api-guard";
import { grantPointsOnce } from "@/lib/grant-points";
import { POINTS } from "@/lib/points";
import { reverseGeocodeAddress } from "@/lib/geocode";

const createSchema = z.object({
  title: z.string().min(1).max(80),
  description: z.string().max(500).optional().nullable(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z.string().max(200).optional().nullable(),
  placeType: z
    .enum(["outdoor", "indoor", "roof", "station", "other"])
    .default("outdoor"),
  ecigOnly: z.boolean().optional().default(false),
});

export async function GET(req: Request) {
  await ensureSchema();
  const actorId = await optionalActorId(req);

  const [places, total] = await Promise.all([
    prisma.smokingPlace.findMany({
      include: placeDetailInclude,
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.smokingPlace.count(),
  ]);

  return NextResponse.json({
    total,
    places: places.map((p) => toPlaceDto(p, actorId)),
  });
}

export async function POST(req: Request) {
  await ensureSchema();
  const gate = await requireActiveUser();
  if (gate.error) return gate.error;

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "入力内容を確認してください" }, { status: 400 });
  }

  const clientAddress = parsed.data.address?.trim() || null;
  const geocoded = await reverseGeocodeAddress(
    parsed.data.latitude,
    parsed.data.longitude,
  );
  const address = geocoded || clientAddress;

  const place = await prisma.$transaction(async (tx) => {
    const created = await tx.smokingPlace.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description ?? null,
        latitude: parsed.data.latitude,
        longitude: parsed.data.longitude,
        address,
        placeType: parsed.data.placeType,
        ecigOnly: parsed.data.ecigOnly ?? false,
        authorId: gate.user.id,
      },
      include: placeDetailInclude,
    });
    await grantPointsOnce(
      tx,
      gate.user.id,
      POINTS.PLACE_POSTED,
      `place_post:${created.id}`,
    );
    return created;
  });

  return NextResponse.json({ place: toPlaceDto(place, gate.user.id) }, { status: 201 });
}
