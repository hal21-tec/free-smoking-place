import type { prisma } from "./prisma";
import { POINTS } from "./points";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Grant points and auto-subscribe when threshold reached. */
export async function grantPoints(
  tx: Tx,
  userId: string,
  amount: number,
  reason: string,
) {
  if (amount === 0) return;
  await tx.user.update({
    where: { id: userId },
    data: { points: { increment: amount } },
  });
  await tx.pointEvent.create({
    data: { userId, amount, reason },
  });

  const user = await tx.user.findUnique({ where: { id: userId } });
  if (
    user &&
    user.points >= POINTS.FREE_SUB_THRESHOLD &&
    !user.isSubscribed
  ) {
    const expires = new Date();
    expires.setMonth(expires.getMonth() + 1);
    await tx.user.update({
      where: { id: userId },
      data: { isSubscribed: true, subExpiresAt: expires },
    });
  }
}

/** Grant points once for a unique reason (idempotent). */
export async function grantPointsOnce(
  tx: Tx,
  userId: string,
  amount: number,
  reason: string,
): Promise<boolean> {
  if (amount === 0) return false;
  const existing = await tx.pointEvent.findFirst({
    where: { userId, reason },
    select: { id: true },
  });
  if (existing) return false;
  await grantPoints(tx, userId, amount, reason);
  return true;
}
