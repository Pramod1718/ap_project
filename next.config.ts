import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["soft-gifts-lead.loca.lt"],

  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;