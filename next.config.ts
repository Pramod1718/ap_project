import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["soft-gifts-lead.loca.lt"],

  // Cache Components are disabled for the OpenNext Cloudflare runtime.

  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
      { key: "X-DNS-Prefetch-Control", value: "off" },
      // Report-only first: observe Next.js, Supabase and Razorpay requirements
      // before enforcing a policy that could block checkout or authentication.
      {
        key: "Content-Security-Policy-Report-Only",
        value: [
          "default-src 'self'",
          "base-uri 'self'",
          "object-src 'none'",
          "frame-ancestors 'none'",
          "form-action 'self'",
          "img-src 'self' data: blob: https:",
          "font-src 'self' data: https:",
          "style-src 'self' 'unsafe-inline'",
          "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com",
          "connect-src 'self' https: wss:",
          "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
          "worker-src 'self' blob:",
          "report-uri /api/security/csp-report",
        ].join("; "),
      },
    ];

    if (process.env.NODE_ENV === "production") {
      securityHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }

    return [{ source: "/:path*", headers: securityHeaders }];
  },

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
