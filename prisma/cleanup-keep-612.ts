/**
 * Keep only the password-612 demo users and their places.
 * Deletes other users (cascades their places / likes / etc.).
 *
 * Usage:
 *   # with Turso vars in env, or temporarily in .env
 *   npx tsx prisma/cleanup-keep-612.ts
 */
import "dotenv/config";
import { createScriptPrisma } from "./script-prisma";

const KEEP_NAMES = ["maki", "ariyoshi", "jodai", "okawara"] as const;

async function main() {
  const prisma = createScriptPrisma();

  const keep = await prisma.user.findMany({
    where: { name: { in: [...KEEP_NAMES] } },
    select: { id: true, name: true },
  });
  const keepIds = keep.map((u) => u.id);
  console.log(
    "Keep users:",
    keep.map((u) => u.name).join(", ") || "(none found)",
  );

  if (keepIds.length === 0) {
    throw new Error("No 612 demo users found. Run npm run db:seed:users first.");
  }

  const deletedUsers = await prisma.user.deleteMany({
    where: { id: { notIn: keepIds } },
  });
  console.log("Deleted other users:", deletedUsers.count);

  // Orphan safety: places not by keep users (should already cascade)
  const deletedPlaces = await prisma.smokingPlace.deleteMany({
    where: { authorId: { notIn: keepIds } },
  });
  console.log("Deleted other places:", deletedPlaces.count);

  // Reset engagement noise for a clean demo (optional but clearer)
  await prisma.pointEvent.deleteMany();
  await prisma.scan.deleteMany();
  await prisma.checkIn.deleteMany();
  await prisma.like.deleteMany();
  await prisma.review.deleteMany();
  await prisma.user.updateMany({
    where: { id: { in: keepIds } },
    data: { points: 0, isSubscribed: false, subExpiresAt: null },
  });
  console.log("Cleared likes/checkins/scans/reviews/points for demo users");

  const placeCount = await prisma.smokingPlace.count();
  const userCount = await prisma.user.count();
  console.log(`OK: users=${userCount} places=${placeCount}`);

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
