import type { MetadataRoute } from "next";

function siteOrigin(): string {
  return (
    process.env.AUTH_URL?.replace(/\/$/, "") ||
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://free-smoking-place.vercel.app"
  );
}

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: ["/places/", "/ranking", "/login"],
      disallow: ["/api/", "/me", "/register", "/set-password"],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
