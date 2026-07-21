import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client", "@prisma/adapter-libsql"],
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000", "*.trycloudflare.com"],
    },
  },
};

export default nextConfig;
