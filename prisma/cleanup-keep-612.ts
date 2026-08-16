/**
 * Keep only the four demo users and their places.
 * Resets their password to the temporary 612 and requires password change.
 *
 * Usage:
 *   npx tsx prisma/cleanup-keep-612.ts
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { createScriptPrisma } from "./script-prisma";
import { DEMO_TEMP_PASSWORD } from "../src/lib/auth-users";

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
    throw new Error("No demo users found. Run npm run db:seed:users first.");
  }

  const deletedUsers = await prisma.user.deleteMany({
    where: { id: { notIn: keepIds } },
  });
  console.log("Deleted other users:", deletedUsers.count);

  const deletedPlaces = await prisma.smokingPlace.deleteMany({
    where: { authorId: { notIn: keepIds } },
  });
  console.log("Deleted other places:", deletedPlaces.count);

  await prisma.pointEvent.deleteMany();
  await prisma.scan.deleteMany();
  await prisma.checkIn.deleteMany();
  await prisma.like.deleteMany();
  await prisma.review.deleteMany();
  await prisma.closureReport.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_TEMP_PASSWORD, 10);
  await prisma.user.updateMany({
    where: { id: { in: keepIds } },
    data: {
      points: 0,
      isSubscribed: false,
      subExpiresAt: null,
      passwordHash,
      mustChangePassword: true,
    },
  });
  console.log(
    `Reset points + temp password ${DEMO_TEMP_PASSWORD} (mustChangePassword=true)`,
  );

  const placeCount = await prisma.smokingPlace.count();
  const userCount = await prisma.user.count();
  console.log(`OK: users=${userCount} places=${placeCount}`);

  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
