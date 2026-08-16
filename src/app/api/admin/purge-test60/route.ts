import { del } from "@vercel/blob";
import { NextResponse } from "next/server";
import { ensureSchema, prisma } from "@/lib/prisma";

/** One-shot purge for test place. Remove this route after use. */
const PURGE_TOKEN = "test60-purge-once-20260816";

export async function POST(req: Request) {
  if (req.headers.get("x-admin-purge") !== PURGE_TOKEN) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  await ensureSchema();

  const places = await prisma.smokingPlace.findMany({
    where: { title: "Test60" },
    include: { memory: true },
  });

  const deleted: string[] = [];
  for (const p of places) {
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
    deleted.push(p.id);
  }

  return NextResponse.json({ deleted });
}
