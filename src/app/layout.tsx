import type { Metadata, Viewport } from "next";
import { Lato, Playfair_Display } from "next/font/google";
import { CommandMenu } from "@/components/ui/command-menu";
import { MotionProvider } from "@/components/ui/motion-provider";
import "./globals.css";
import "./auth.css";
import "./auth-overrides.css";
import "./site.css";
import "./experience.css";
import "lenis/dist/lenis.css";
import CookieConsent from "@/components/privacy/cookie-consent";
import SiteOpeningAnimation from "@/components/ui/site-opening-animation";
import { siteUrl } from "@/lib/site";

const lato = Lato({
  variable: "--font-lato",
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  display: "swap",
});

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "PocketMart | Scan. Select. Collect.",
    template: "%s | PocketMart",
  },
  description:
    "Scan products, select your order, and collect it during your in-store visit with PocketMart.",
  openGraph: {
    type: "website",
    siteName: "PocketMart",
    title: "PocketMart | Scan. Select. Collect.",
    description:
      "A simpler supermarket visit: scan products in-store, build your order, and collect it when ready.",
    url: siteUrl,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "PocketMart — Scan. Select. Collect.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "PocketMart | Scan. Select. Collect.",
    description:
      "Scan products in-store, build your order, and collect it when ready.",
    images: ["/opengraph-image"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={[
        lato.variable,
        playfairDisplay.variable,
        "h-full",
        "antialiased",
      ].join(" ")}
    >
      <body className="min-h-full flex flex-col">
        <MotionProvider />
        <SiteOpeningAnimation />
        {children}
        <CookieConsent />
        <CommandMenu />
      </body>
    </html>
  );
}
