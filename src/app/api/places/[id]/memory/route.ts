import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/api-guard";
import { ensureSchema, prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { placeDetailInclude } from "@/lib/place-query";
import { clearPlaceMemory } from "@/lib/place-memory";
import { clientIp, rateLimitAllow } from "@/lib/rate-limit";
import { CHECKIN_COOLDOWN_MS } from "@/lib/points";

type Params = { params: Promise<{ id: string }> };

const MAX_BYTES = 1_200_000; // ~1.2MB after client compress
const ALLOWED = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

/** Attach optional memory photo after a successful logged-in check-in. */
export async function POST(req: Request, { params }: Params) {
  await ensureSchema();
  const gate = await requireActiveUser();
  if (gate.error) return gate.error;

  if (!rateLimitAllow(`memory:${gate.user.id}:${clientIp(req)}`, 10, 60_000)) {
    return NextResponse.json({ error: "リクエストが多すぎます" }, { status: 429 });
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: "画像ストレージが未設定です（BLOB_READ_WRITE_TOKEN）" },
      { status: 503 },
    );
  }

  const { id: placeId } = await params;
  const place = await prisma.smokingPlace.findUnique({ where: { id: placeId } });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  const recent = await prisma.checkIn.findUnique({
    where: { userId_placeId: { userId: gate.user.id, placeId } },
  });
  if (!recent) {
    return NextResponse.json(
      { error: "先にチェックインしてください" },
      { status: 400 },
    );
  }
  const age = Date.now() - recent.createdAt.getTime();
  if (age > CHECKIN_COOLDOWN_MS) {
    return NextResponse.json(
      { error: "チェックイン直後のみ写真を残せます" },
      { status: 400 },
    );
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "画像ファイルが必要です" }, { status: 400 });
  }
  if (!ALLOWED.has(file.type)) {
    return NextResponse.json({ error: "JPEG / PNG / WebP のみ対応です" }, { status: 415 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "画像が大きすぎます" }, { status: 413 });
  }

  // Replace any residual memory (normally cleared on check-in already)
  await clearPlaceMemory(placeId);

  const blob = await put(`memories/${placeId}/${gate.user.id}-${Date.now()}.jpg`, file, {
    access: "public",
    addRandomSuffix: true,
    contentType: file.type || "image/jpeg",
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  await prisma.placeMemory.create({
    data: {
      placeId,
      userId: gate.user.id,
      imageUrl: blob.url,
      pathname: blob.pathname,
    },
  });

  const updated = await prisma.smokingPlace.findUniqueOrThrow({
    where: { id: placeId },
    include: placeDetailInclude,
  });

  return NextResponse.json({ place: toPlaceDto(updated, gate.user.id) });
}

/** Any logged-in user can remove an inappropriate memory photo. */
export async function DELETE(req: Request, { params }: Params) {
  await ensureSchema();
  const gate = await requireActiveUser();
  if (gate.error) return gate.error;

  if (!rateLimitAllow(`memory-del:${gate.user.id}:${clientIp(req)}`, 20, 60_000)) {
    return NextResponse.json({ error: "リクエストが多すぎます" }, { status: 429 });
  }

  const { id: placeId } = await params;
  const place = await prisma.smokingPlace.findUnique({ where: { id: placeId } });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  await clearPlaceMemory(placeId);

  const updated = await prisma.smokingPlace.findUniqueOrThrow({
    where: { id: placeId },
    include: placeDetailInclude,
  });

  return NextResponse.json({ place: toPlaceDto(updated, gate.user.id) });
}
