import { NextResponse } from "next/server";
import { displayUserName } from "@/lib/guest";
import { ensureSchema, prisma } from "@/lib/prisma";

/** Public list of current place memories (one photo per place). */
export async function GET() {
  await ensureSchema();

  const rows = await prisma.placeMemory.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      place: {
        select: {
          id: true,
          title: true,
          address: true,
          ecigOnly: true,
        },
      },
      user: { select: { name: true } },
    },
  });

  return NextResponse.json({
    memories: rows.map((m) => ({
      id: m.id,
      imageUrl: m.imageUrl,
      createdAt: m.createdAt.toISOString(),
      userName: displayUserName(m.user.name),
      place: {
        id: m.place.id,
        title: m.place.title,
        address: m.place.address,
        ecigOnly: Boolean(m.place.ecigOnly),
      },
    })),
  });
}
