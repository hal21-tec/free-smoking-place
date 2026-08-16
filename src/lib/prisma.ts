import { PrismaClient } from "@/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import path from "path";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
  const authToken = process.env.DATABASE_AUTH_TOKEN;

  // Local SQLite file
  if (url.startsWith("file:")) {
    const resolved =
      url.startsWith("file:./") || url.startsWith("file:../")
        ? `file:${path.resolve(process.cwd(), url.replace(/^file:/, ""))}`
        : url;
    const adapter = new PrismaLibSql({ url: resolved });
    return new PrismaClient({ adapter });
  }

  // Turso / remote libsql
  const adapter = new PrismaLibSql({
    url,
    ...(authToken ? { authToken } : {}),
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

let schemaReady: Promise<void> | null = null;

/** Idempotent schema fixes for rolling deploys (Turso / SQLite). */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      try {
        await prisma.$executeRawUnsafe(
          "ALTER TABLE SmokingPlace ADD COLUMN ecigOnly INTEGER NOT NULL DEFAULT 0",
        );
      } catch {
        /* column already exists */
      }
      try {
        await prisma.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS PlaceMemory (
            id TEXT PRIMARY KEY NOT NULL,
            imageUrl TEXT NOT NULL,
            pathname TEXT,
            createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            placeId TEXT NOT NULL UNIQUE,
            userId TEXT NOT NULL,
            FOREIGN KEY (placeId) REFERENCES SmokingPlace(id) ON DELETE CASCADE,
            FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE
          )
        `);
      } catch {
        /* ignore */
      }
      try {
        await prisma.$executeRawUnsafe(
          "CREATE INDEX IF NOT EXISTS PlaceMemory_userId_idx ON PlaceMemory(userId)",
        );
      } catch {
        /* ignore */
      }
      try {
        await prisma.$executeRawUnsafe(
          "CREATE INDEX IF NOT EXISTS PlaceMemory_createdAt_idx ON PlaceMemory(createdAt)",
        );
      } catch {
        /* ignore */
      }
    })();
  }
  return schemaReady;
}
