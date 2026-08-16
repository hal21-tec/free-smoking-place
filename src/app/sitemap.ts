import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

function siteOrigin(): string {
  return (
    process.env.AUTH_URL?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://free-smoking-place.vercel.app"
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const places = await prisma.smokingPlace.findMany({
    select: { id: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
    take: 5000,
  });

  return [
    {
      url: `${origin}/ranking`,
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...places.map((p) => ({
      url: `${origin}/places/${p.id}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
