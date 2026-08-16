import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toPlaceDto } from "@/lib/places";
import { placeDetailInclude } from "@/lib/place-query";
import { CLOSURE_CONFIRM_REPORTS } from "@/lib/points";
import {
  clearModerationEventsForPlace,
  recordModerationEvent,
} from "@/lib/moderation-events";
import { requireActiveUser } from "@/lib/api-guard";
import { clientIp, rateLimitAllow } from "@/lib/rate-limit";

type Params = { params: Promise<{ id: string }> };

/** File or withdraw a closure report (remote allowed for now). */
export async function POST(req: Request, { params }: Params) {
  const gate = await requireActiveUser();
  if (gate.error) return gate.error;

  if (!rateLimitAllow(`closure:${gate.user.id}:${clientIp(req)}`, 20, 60_000)) {
    return NextResponse.json({ error: "リクエストが多すぎます。少し待ってください" }, { status: 429 });
  }

  const { id: placeId } = await params;
  // Body optional (older clients may still send coords); distance is not enforced.
  await req.json().catch(() => null);

  const place = await prisma.smokingPlace.findUnique({ where: { id: placeId } });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  const existing = await prisma.closureReport.findUnique({
    where: {
      userId_placeId: { userId: gate.user.id, placeId },
    },
  });

  if (existing) {
    await prisma.$transaction(async (tx) => {
      await tx.closureReport.delete({ where: { id: existing.id } });
      await clearModerationEventsForPlace(tx, gate.user.id, placeId);
    });
  } else {
    const count = await prisma.closureReport.count({ where: { placeId } });
    if (count >= CLOSURE_CONFIRM_REPORTS) {
      return NextResponse.json(
        {
          error:
            "すでに閉鎖確定です。報告していない別ユーザーは「削除」できます。",
        },
        { status: 400 },
      );
    }
    const kind = count === 0 ? "yellow_card" : "red_card";
    await prisma.$transaction(async (tx) => {
      await tx.closureReport.create({
        data: { userId: gate.user.id, placeId },
      });
      await recordModerationEvent(tx, gate.user.id, kind, placeId);
    });
  }

  const updated = await prisma.smokingPlace.findUniqueOrThrow({
    where: { id: placeId },
    include: placeDetailInclude,
  });

  return NextResponse.json({
    place: toPlaceDto(updated, gate.user.id),
    reported: !existing,
  });
}

/**
 * 3rd distinct user can delete a red (confirmed closed) place.
 * Must NOT be one of the two reporters. Remote allowed for now.
 */
export async function DELETE(req: Request, { params }: Params) {
  const gate = await requireActiveUser();
  if (gate.error) return gate.error;

  if (!rateLimitAllow(`closure-del:${gate.user.id}:${clientIp(req)}`, 10, 60_000)) {
    return NextResponse.json({ error: "リクエストが多すぎます。少し待ってください" }, { status: 429 });
  }

  const { id: placeId } = await params;
  await req.json().catch(() => null);

  const place = await prisma.smokingPlace.findUnique({
    where: { id: placeId },
    include: {
      closureReports: { select: { userId: true } },
    },
  });
  if (!place) {
    return NextResponse.json({ error: "喫煙所が見つかりません" }, { status: 404 });
  }

  if (place.closureReports.length < CLOSURE_CONFIRM_REPORTS) {
    return NextResponse.json(
      { error: "閉鎖確定（赤）になるまで削除できません" },
      { status: 400 },
    );
  }

  const reporterIds = new Set(place.closureReports.map((r) => r.userId));
  if (reporterIds.has(gate.user.id)) {
    return NextResponse.json(
      {
        error:
          "黄・赤の報告をしたユーザーは削除できません。別のユーザーが削除できます。",
      },
      { status: 400 },
    );
  }

  await prisma.$transaction(async (tx) => {
    await recordModerationEvent(tx, gate.user.id, "ash_sweep", placeId);
    await tx.smokingPlace.delete({ where: { id: placeId } });
  });

  return NextResponse.json({ ok: true, deletedId: placeId });
}
