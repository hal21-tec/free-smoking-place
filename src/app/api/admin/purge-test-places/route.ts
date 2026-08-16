import { del } from "@vercel/blob";
import { NextResponse } from "next/server";
import { ensureSchema, prisma } from "@/lib/prisma";

/** One-shot purge. Exact titles only — remove this route after use. */
const PURGE_TOKEN = "purge-test-80-90-once-20260816";
const ALLOWED_TITLES = ["Test 80", "Test 90"] as const;

export async function POST(req: Request) {
  if (req.headers.get("x-admin-purge") !== PURGE_TOKEN) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  await ensureSchema();

  // Hard allow-list: never match prefixes / partial titles.
  const places = await prisma.smokingPlace.findMany({
    where: { title: { in: [...ALLOWED_TITLES] } },
    include: { memory: true },
  });

  // Safety: refuse if somehow more than the two expected rows match.
  if (places.length > ALLOWED_TITLES.length) {
    return NextResponse.json(
      {
        error: "safety abort: unexpected match count",
        count: places.length,
        titles: places.map((p) => p.title),
      },
      { status: 409 },
    );
  }

  const deleted: { id: string; title: string }[] = [];
  for (const p of places) {
    if (!ALLOWED_TITLES.includes(p.title as (typeof ALLOWED_TITLES)[number])) {
      continue;
    }
    if (p.memory && process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        await del(p.memory.pathname || p.memory.imageUrl, {
          token: process.env.BLOB_READ_WRITE_TOKEN,
        });
      } catch {
        /* ignore missing blob */
      }
    }
    await prisma.smokingPlace.delete({ where: { id: p.id } });
    deleted.push({ id: p.id, title: p.title });
  }

  return NextResponse.json({ deleted });
}
