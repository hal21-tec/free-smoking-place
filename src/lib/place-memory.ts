import { del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";

export async function clearPlaceMemory(placeId: string): Promise<void> {
  const existing = await prisma.placeMemory.findUnique({
    where: { placeId },
    select: { id: true, imageUrl: true, pathname: true },
  });
  if (!existing) return;

  await prisma.placeMemory.delete({ where: { id: existing.id } }).catch(() => null);

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      await del(existing.pathname || existing.imageUrl, {
        token: process.env.BLOB_READ_WRITE_TOKEN,
      });
    } catch {
      /* blob already gone */
    }
  }
}
