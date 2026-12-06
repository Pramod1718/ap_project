import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Learn how PocketMart uses account, shopping, payment and optional analytics information.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    siteName: "PocketMart",
    title: "Privacy Policy",
    description: "How PocketMart handles account and shopping information.",
    url: "/privacy",
    images: [{ url: "/opengraph-image", alt: "PocketMart" }],
  },
};

export default function PrivacyPage() {
  return (
    <main className="pm-public-page">
      <article className="pm-public-content">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#765F2D]">
          PocketMart · Your information
        </p>
        <h1>Privacy Policy</h1>
        <p className="mt-4">
          Last updated: December 2026. This page explains the information
          PocketMart uses to provide in-store shopping and collection. It is
          informational and does not claim legal or regulatory compliance.
        </p>

        <h2>Information used to provide the service</h2>
        <p>
          When you create an account or shop with PocketMart, the service may
          use your name, email address, phone number, account identifier,
          shopping session, selected products, order status and collection
          updates. This information supports account access, order preparation,
          customer support and the in-store collection workflow.
        </p>

        <h2>Payments</h2>
        <p>
          PocketMart uses Razorpay for online checkout and payment verification.
          Payment details are handled through the payment provider&apos;s
          checkout flow. PocketMart receives payment and order-status
          information needed to confirm your purchase. Do not send payment
          credentials through the contact form.
        </p>

        <h2>Essential storage and optional analytics</h2>
        <p>
          Essential browser storage supports sign-in and remembers your cookie
          preferences. Optional Google Analytics is not loaded unless an
          analytics measurement ID is configured and you choose to allow
          analytics. If enabled, it may use analytics cookies and receives
          page views plus non-sensitive event names for successful account
          sign-in, account creation and opening a contact email draft. It does
          not receive passwords, payment credentials or contact form contents.
          You can reject analytics or change your choice using the Cookie
          preferences control on any page.
        </p>

        <h2>Service providers and security</h2>
        <p>
          PocketMart relies on Supabase for authentication and database
          services, and Razorpay for online payments. Information is shared with
          these providers as needed to operate the service. Access controls and
          security measures are used, but no internet service can promise
          absolute security.
        </p>

        <h2>Retention and your requests</h2>
        <p>
          Account and order information is retained as needed to operate the
          service and meet applicable business requirements. Contact PocketMart
          to ask about access, correction or deletion of your information; some
          records may need to be retained for operational or legal reasons.
        </p>

        <h2>Contact</h2>
        <p>
          PocketMart&apos;s business contact details have not yet been supplied.
          Use the <Link href="/contact">contact page</Link> for current contact
          options and setup status.
        </p>

        <Link className="pm-public-primary mt-8" href="/">
          Back to PocketMart
        </Link>
      </article>
    </main>
  );
}
