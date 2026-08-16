import type { prisma } from "./prisma";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type Db = Tx | typeof prisma;

export type ModerationKind = "yellow_card" | "red_card" | "ash_sweep";

export function moderationReason(kind: ModerationKind, placeId: string) {
  return `${kind}:${placeId}`;
}

/** Persist badge progress (amount 0 — not shown as points). */
export async function recordModerationEvent(
  db: Db,
  userId: string,
  kind: ModerationKind,
  placeId: string,
) {
  const reason = moderationReason(kind, placeId);
  const existing = await db.pointEvent.findFirst({
    where: { userId, reason },
    select: { id: true },
  });
  if (existing) return;
  await db.pointEvent.create({
    data: { userId, amount: 0, reason },
  });
}

export async function clearModerationEventsForPlace(
  db: Db,
  userId: string,
  placeId: string,
) {
  await db.pointEvent.deleteMany({
    where: {
      userId,
      reason: {
        in: [
          moderationReason("yellow_card", placeId),
          moderationReason("red_card", placeId),
        ],
      },
    },
  });
}

export function countModerationEvents(
  reasons: string[],
  kind: ModerationKind,
): number {
  const prefix = `${kind}:`;
  return reasons.filter((r) => r.startsWith(prefix)).length;
}
