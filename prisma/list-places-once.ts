import "dotenv/config";
import { createClient } from "@libsql/client";
import fs from "fs";

function loadTurso() {
  const raw = fs.readFileSync(".env.turso", "utf8");
  const url = raw.match(/DATABASE_URL="?([^"\n]+)"?/)?.[1];
  const token = raw.match(/DATABASE_AUTH_TOKEN="?([^"\n]+)"?/)?.[1];
  if (!url || !token) throw new Error("missing turso env");
  return createClient({ url, authToken: token });
}

async function main() {
  const client = loadTurso();
  const rs = await client.execute(
    "SELECT id, title, description FROM SmokingPlace ORDER BY createdAt DESC",
  );
  console.log(JSON.stringify(rs.rows, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
