import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/api-guard";
import { displayUserName } from "@/lib/guest";
import { ensureSchema, prisma } from "@/lib/prisma";
import { clearPlaceMemory } from "@/lib/place-memory";
import { clientIp, rateLimitAllow } from "@/lib/rate-limit";
import { CHECKIN_COOLDOWN_MS } from "@/lib/points";
import type { PlaceMemoryDto } from "@/lib/places";

type Params = { params: Promise<{ id: string }> };

const MAX_BYTES = 700_000; // ~0.7MB after client compress (square ~480px)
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
  const place = await prisma.smokingPlace.findUnique({
    where: { id: placeId },
    select: { id: true },
  });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  const recent = await prisma.checkIn.findUnique({
    where: { userId_placeId: { userId: gate.user.id, placeId } },
    select: { createdAt: true },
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

  // Usually already cleared on check-in; only wipe if something remains.
  const leftover = await prisma.placeMemory.findUnique({
    where: { placeId },
    select: { id: true },
  });
  if (leftover) await clearPlaceMemory(placeId);

  const blob = await put(`memories/${placeId}/${gate.user.id}-${Date.now()}.jpg`, file, {
    access: "public",
    addRandomSuffix: true,
    contentType: file.type || "image/jpeg",
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  const created = await prisma.placeMemory.create({
    data: {
      placeId,
      userId: gate.user.id,
      imageUrl: blob.url,
      pathname: blob.pathname,
    },
    select: {
      id: true,
      imageUrl: true,
      userId: true,
      createdAt: true,
    },
  });

  const memory: PlaceMemoryDto = {
    id: created.id,
    imageUrl: created.imageUrl,
    userId: created.userId,
    userName: displayUserName(gate.user.name),
    createdAt: created.createdAt.toISOString(),
  };

  // Light response — client merges into existing place (avoids heavy place refetch).
  return NextResponse.json({ memory });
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
  const place = await prisma.smokingPlace.findUnique({
    where: { id: placeId },
    select: { id: true },
  });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  await clearPlaceMemory(placeId);

  return NextResponse.json({ ok: true, placeId });
}
