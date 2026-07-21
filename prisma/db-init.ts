import "dotenv/config";
import { createClient } from "@libsql/client";
import fs from "fs";
import path from "path";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is required");
  }

  const authToken = process.env.DATABASE_AUTH_TOKEN;
  const isRemote = url.startsWith("libsql://") || url.startsWith("https://");

  let client;
  if (isRemote) {
    if (!authToken) {
      throw new Error("DATABASE_AUTH_TOKEN is required for Turso");
    }
    client = createClient({ url, authToken });
    console.log("Connected to Turso:", url);
  } else {
    const filePath = url.startsWith("file:")
      ? path.resolve(process.cwd(), url.replace(/^file:/, ""))
      : url;
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    client = createClient({ url: `file:${filePath}` });
    console.log("Connected to local DB:", filePath);
  }

  const sql = fs.readFileSync(path.join(process.cwd(), "prisma", "init.sql"), "utf8");
  const statements = sql
    .split(";")
    .map((s) =>
      s
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith("--"))
        .join("\n")
        .trim(),
    )
    .filter((s) => s.length > 0);

  for (const statement of statements) {
    await client.execute(statement);
  }

  const tables = await client.execute(
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
  );
  console.log(
    "Tables:",
    tables.rows.map((r) => r.name).join(", "),
  );
  console.log("Schema OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
