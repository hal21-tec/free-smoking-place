import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { POINTS } from "@/lib/points";
import { computeBadges } from "@/lib/badges";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      points: true,
      isSubscribed: true,
      subExpiresAt: true,
      pointEvents: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "ユーザーが見つかりません" }, { status: 404 });
  }

  const [
    likesReceived,
    checkInsReceived,
    placesPosted,
    checkInsDone,
    closureReportsFiled,
    likesGiven,
    reviewsWritten,
    scansDone,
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
  ]);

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
  });

  const subscribed =
    user.isSubscribed && (!user.subExpiresAt || user.subExpiresAt > new Date());

  return NextResponse.json({
    user: {
      ...user,
      isSubscribed: subscribed,
      likesReceived,
      checkInsReceived,
      placesPosted,
      checkInsDone,
      closureReportsFiled,
      likesGiven,
      reviewsWritten,
      scansDone,
      badges,
      pointsForFreeSub: POINTS.FREE_SUB_THRESHOLD,
      progress: Math.min(100, Math.round((user.points / POINTS.FREE_SUB_THRESHOLD) * 100)),
    },
  });
}
