import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["soft-gifts-lead.loca.lt"],

  // Keep Next.js Cache Components and partial prefetching disabled on
  // Cloudflare Workers until the runtime supports their timer behavior reliably.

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
