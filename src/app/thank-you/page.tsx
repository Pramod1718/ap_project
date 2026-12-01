import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Thank you",
  description: "Thank you for getting in touch with PocketMart.",
  robots: { index: false, follow: false },
};

export default function ThankYouPage() {
  return (
    <main className="pm-public-page">
      <section className="pm-public-content" aria-labelledby="thank-you-title">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#A68A45]">
          PocketMart · Scan. Select. Collect.
        </p>
        <h1 id="thank-you-title">Thanks for reaching out.</h1>
        <p className="mt-4">
          Your message is important to us. If you prepared a message through
          the contact form, please send it from your email app.
        </p>
        <Link className="pm-public-primary mt-8" href="/">
          Return to PocketMart
        </Link>
      </section>
    </main>
  );
}
