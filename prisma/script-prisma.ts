/**
 * Shared Prisma client for CLI scripts (seed / init).
 * Supports local file: SQLite and Turso (libsql:// + DATABASE_AUTH_TOKEN).
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import path from "path";

export function createScriptPrisma() {
  const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
  const authToken = process.env.DATABASE_AUTH_TOKEN;

  if (url.startsWith("file:")) {
    const resolved =
      url.startsWith("file:./") || url.startsWith("file:../")
        ? `file:${path.resolve(process.cwd(), url.replace(/^file:/, ""))}`
        : url;
    return new PrismaClient({
      adapter: new PrismaLibSql({ url: resolved }),
    });
  }

  return new PrismaClient({
    adapter: new PrismaLibSql({
      url,
      ...(authToken ? { authToken } : {}),
    }),
  });
}
