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
