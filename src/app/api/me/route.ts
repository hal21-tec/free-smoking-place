import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { POINTS } from "@/lib/points";
import { computeBadges } from "@/lib/badges";
import { countModerationEvents } from "@/lib/moderation-events";
import { requireActiveUser } from "@/lib/api-guard";
import { usernameSchema, isPendingUsername } from "@/lib/auth-users";
import { brandLabel, isValidBrandId } from "@/lib/cigarette-brands";

const profilePatchSchema = z
  .object({
    name: usernameSchema.optional(),
    brand: z.string().min(1).optional(),
    completeProfile: z.boolean().optional(),
  })
  .refine((v) => v.name !== undefined || v.brand !== undefined, {
    message: "変更内容がありません",
  });

export async function GET() {
  const gate = await requireActiveUser({ allowIncompleteProfile: true });
  if (gate.error) return gate.error;

  const user = await prisma.user.findUnique({
    where: { id: gate.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      brand: true,
      profileCompleted: true,
      points: true,
      isSubscribed: true,
      subExpiresAt: true,
      pointEvents: {
        where: { amount: { not: 0 } },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "ユーザーが見つかりません" }, { status: 404 });
  }

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    likesReceived,
    checkInsReceived,
    placesPosted,
    checkInsDone,
    closureReportsFiled,
    likesGiven,
    reviewsWritten,
    scansDone,
    moderationReasons,
    weeklyPlaceUses,
  ] = await Promise.all([
    prisma.like.count({
      where: { place: { authorId: user.id }, NOT: { userId: user.id } },
    }),
    prisma.checkIn.count({
      where: { place: { authorId: user.id }, NOT: { userId: user.id } },
    }),
    prisma.smokingPlace.count({ where: { authorId: user.id } }),
    prisma.checkIn.count({ where: { userId: user.id } }),
    prisma.closureReport.count({ where: { userId: user.id } }),
    prisma.like.count({ where: { userId: user.id } }),
    prisma.review.count({ where: { userId: user.id } }),
    prisma.scan.count({ where: { scannerId: user.id } }),
    prisma.pointEvent.findMany({
      where: {
        userId: user.id,
        amount: 0,
        OR: [
          { reason: { startsWith: "yellow_card:" } },
          { reason: { startsWith: "red_card:" } },
          { reason: { startsWith: "ash_sweep:" } },
        ],
      },
      select: { reason: true },
    }),
    Promise.all([
      prisma.checkIn.count({
        where: {
          createdAt: { gte: weekAgo },
          place: { authorId: user.id },
          NOT: { userId: user.id },
        },
      }),
      prisma.like.count({
        where: {
          createdAt: { gte: weekAgo },
          place: { authorId: user.id },
          NOT: { userId: user.id },
        },
      }),
    ]).then(([ci, likes]) => ci + likes),
  ]);

  const reasons = moderationReasons.map((e) => e.reason);
  const yellowCards = countModerationEvents(reasons, "yellow_card");
  const redCards = countModerationEvents(reasons, "red_card");
  const ashSweeps = countModerationEvents(reasons, "ash_sweep");

  const badges = computeBadges({
    placesPosted,
    checkInsDone,
    closureReportsFiled,
    likesGiven,
    likesReceived,
    reviewsWritten,
    scansDone,
    points: user.points,
    placesTrustedGreen: 0,
    yellowCards,
    redCards,
    ashSweeps,
  });

  const subscribed =
    user.isSubscribed && (!user.subExpiresAt || user.subExpiresAt > new Date());

  return NextResponse.json({
    user: {
      ...user,
      brandLabel: brandLabel(user.brand),
      isSubscribed: subscribed,
      likesReceived,
      checkInsReceived,
      placesPosted,
      checkInsDone,
      closureReportsFiled,
      likesGiven,
      reviewsWritten,
      scansDone,
      weeklyPlaceUses,
      yellowCards,
      redCards,
      ashSweeps,
      badges,
      pointsForFreeSub: POINTS.FREE_SUB_THRESHOLD,
      progress: Math.min(100, Math.round((user.points / POINTS.FREE_SUB_THRESHOLD) * 100)),
    },
  });
}

export async function PATCH(req: Request) {
  const gate = await requireActiveUser({ allowIncompleteProfile: true });
  if (gate.error) return gate.error;

  const body = await req.json().catch(() => null);
  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    const msg =
      parsed.error.issues[0]?.message ?? "入力内容を確認してください";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const data: {
    name?: string;
    brand?: string;
    profileCompleted?: boolean;
  } = {};

  if (parsed.data.name !== undefined) {
    const name = parsed.data.name;
    if (name !== gate.user.name) {
      const taken = await prisma.user.findUnique({
        where: { name },
        select: { id: true },
      });
      if (taken && taken.id !== gate.user.id) {
        return NextResponse.json(
          { error: "このユーザー名はすでに使われています" },
          { status: 409 },
        );
      }
      data.name = name;
    }
  }

  if (parsed.data.brand !== undefined) {
    if (!isValidBrandId(parsed.data.brand)) {
      return NextResponse.json({ error: "銘柄の選択が不正です" }, { status: 400 });
    }
    data.brand = parsed.data.brand;
  }

  if (parsed.data.completeProfile) {
    const nextName = data.name ?? gate.user.name;
    const current = await prisma.user.findUnique({
      where: { id: gate.user.id },
      select: { brand: true },
    });
    const nextBrand = data.brand ?? current?.brand ?? null;
    if (!nextName || !nextBrand) {
      return NextResponse.json(
        { error: "ユーザー名と銘柄の両方を設定してください" },
        { status: 400 },
      );
    }
    if (isPendingUsername(nextName)) {
      return NextResponse.json(
        { error: "仮のユーザー名のままでは登録できません。別の名前を決めてください" },
        { status: 400 },
      );
    }
    data.profileCompleted = true;
    if (!data.brand && nextBrand) data.brand = nextBrand;
  }

  if (Object.keys(data).length === 0) {
    const u = await prisma.user.findUniqueOrThrow({
      where: { id: gate.user.id },
      select: {
        name: true,
        brand: true,
        profileCompleted: true,
      },
    });
    return NextResponse.json({
      user: { ...u, brandLabel: brandLabel(u.brand) },
    });
  }

  const updated = await prisma.user.update({
    where: { id: gate.user.id },
    data,
    select: {
      name: true,
      brand: true,
      profileCompleted: true,
    },
  });

  return NextResponse.json({
    user: {
      ...updated,
      brandLabel: brandLabel(updated.brand),
    },
  });
}
