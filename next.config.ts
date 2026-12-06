import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["soft-gifts-lead.loca.lt"],
  poweredByHeader: false,
  compress: true,

  // Serve modern formats where the browser supports them. Next Image keeps
  // the original source as a fallback and negotiates the output format.
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },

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
