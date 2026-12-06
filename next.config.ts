import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["soft-gifts-lead.loca.lt"],

  // Cache Components are disabled for the OpenNext Cloudflare runtime.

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
