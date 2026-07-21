import "dotenv/config";
import bcrypt from "bcryptjs";
import { createScriptPrisma } from "./script-prisma";

const prisma = createScriptPrisma();

const USERS = ["maki", "ariyoshi", "jodai", "okawara"] as const;
const PASSWORD = "612";

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  for (const name of USERS) {
    const email = `${name}@demo.local`;
    await prisma.user.upsert({
      where: { email },
      create: {
        name,
        email,
        passwordHash,
        points: 0,
      },
      update: {
        name,
        passwordHash,
      },
    });
    console.log(`OK: ${name} / ${PASSWORD}`);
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
