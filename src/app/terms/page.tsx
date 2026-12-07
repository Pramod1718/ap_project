import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "Read the terms for using PocketMart&apos;s in-store scanning, shopping and collection service.",
  alternates: { canonical: "/terms" },
  openGraph: {
    type: "website",
    siteName: "PocketMart",
    title: "Terms and Conditions",
    description: "Terms for using PocketMart&apos;s in-store shopping service.",
    url: "/terms",
    images: [{ url: "/opengraph-image", alt: "PocketMart" }],
  },
};

export default function TermsPage() {
  return (
    <main className="pm-public-page">
      <article className="pm-public-content">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#765F2D]">
          PocketMart · Service information
        </p>
        <h1>Terms and Conditions</h1>
        <p className="mt-4">
          Last updated: December 2026. These terms describe the intended use of
          PocketMart for in-store product selection, payment and collection.
          They are a general service draft and should be reviewed by the
          business owner before being treated as final legal terms.
        </p>

        <h2>1. Using PocketMart</h2>
        <p>
          PocketMart helps customers scan products while visiting a
          participating store, build a shopping request and collect the prepared
          order at the store. PocketMart is an in-store shopping service, not a
          home-delivery service. You must provide accurate account information
          and keep your sign-in details private.
        </p>

        <h2>2. Product information and availability</h2>
        <p>
          Product names, descriptions, images, prices and stock information are
          provided to help you make a selection. Information may change or may
          not reflect the shelf at the exact moment you scan. The store team may
          need to confirm availability, quantity or price before completing an
          order.
        </p>

        <h2>3. Shopping requests and collection</h2>
        <p>
          Adding an item to your cart records your selection. Submitting your
          cart sends a request to the store team for preparation. A request is
          not a confirmation that every item is available. Follow the status
          shown in your account and collect your prepared order from the
          designated store counter.
        </p>

        <h2>4. Payments and refunds</h2>
        <p>
          Where online payment is available, payment is processed through the
          payment provider shown at checkout. Do not share passwords, one-time
          codes or payment credentials with store staff or through support
          messages. Questions about a charge, cancellation or refund should be
          raised through the store&apos;s verified contact channel.
        </p>

        <h2>5. Acceptable use</h2>
        <p>
          Use PocketMart only for genuine shopping activity. Do not attempt to
          access another person&apos;s account, interfere with barcode or order
          records, submit misleading information or disrupt the service.
        </p>

        <h2>6. Service availability</h2>
        <p>
          PocketMart may be updated or temporarily unavailable for maintenance,
          connectivity problems or other operational reasons. The service is
          provided to support the store&apos;s process and does not replace
          confirmation from store staff where a product or order needs review.
        </p>

        <h2>7. Changes and contact</h2>
        <p>
          These terms may be updated as PocketMart&apos;s features and store
          procedures change. For questions about an order or these terms, use
          the <Link href="/contact">contact page</Link>. For information about
          personal data, read the <Link href="/privacy">Privacy Policy</Link>.
        </p>

        <Link className="pm-public-primary mt-8" href="/">
          Back to PocketMart
        </Link>
      </article>
    </main>
  );
}
