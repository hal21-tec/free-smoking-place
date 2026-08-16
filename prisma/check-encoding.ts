import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import path from "path";
import fs from "fs";

const url = process.env.DATABASE_URL!;
const resolved = url.startsWith("file:")
  ? `file:${path.resolve(process.cwd(), url.replace(/^file:/, ""))}`
  : url;
const p = new PrismaClient({ adapter: new PrismaLibSql({ url: resolved }) });

async function main() {
  const places = await p.smokingPlace.findMany({
    select: { title: true, author: { select: { name: true } } },
  });
  fs.writeFileSync("tmp-check.json", JSON.stringify(places, null, 2), "utf8");
  console.log("wrote tmp-check.json");
}

main()
  .finally(() => p.$disconnect());
