import "dotenv/config";
import bcrypt from "bcryptjs";
import { createScriptPrisma } from "./script-prisma";
import {
  DEMO_TEMP_PASSWORD,
  demoEmailForUsername,
} from "../src/lib/auth-users";

const prisma = createScriptPrisma();

const USERS = ["maki", "ariyoshi", "jodai", "okawara"] as const;

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_TEMP_PASSWORD, 10);

  for (const name of USERS) {
    const email = demoEmailForUsername(name);
    await prisma.user.upsert({
      where: { email },
      create: {
        name,
        email,
        passwordHash,
        points: 0,
        mustChangePassword: true,
      },
      update: {
        name,
        passwordHash,
        mustChangePassword: true,
      },
    });
    console.log(`OK: ${name} / temp ${DEMO_TEMP_PASSWORD} (must set own password)`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
