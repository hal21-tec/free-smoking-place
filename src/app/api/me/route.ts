import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { POINTS } from "@/lib/points";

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

  const likesAgg = await prisma.like.count({
    where: {
      place: { authorId: user.id },
      NOT: { userId: user.id },
    },
  });

  const checkInsReceived = await prisma.checkIn.count({
    where: {
      place: { authorId: user.id },
      NOT: { userId: user.id },
    },
  });

  const subscribed =
    user.isSubscribed && (!user.subExpiresAt || user.subExpiresAt > new Date());

  return NextResponse.json({
    user: {
      ...user,
      isSubscribed: subscribed,
      likesReceived: likesAgg,
      checkInsReceived,
      pointsForFreeSub: POINTS.FREE_SUB_THRESHOLD,
      progress: Math.min(100, Math.round((user.points / POINTS.FREE_SUB_THRESHOLD) * 100)),
    },
  });
}
