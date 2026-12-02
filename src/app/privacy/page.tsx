import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Learn how PocketMart uses account, shopping and optional analytics information.",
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
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#A68A45]">
          PocketMart · Your information
        </p>
        <h1>Privacy Policy</h1>
        <p className="mt-4">
          Last updated: December 2, 2026. This policy summarises the information
          PocketMart uses to provide its in-store shopping and collection
          service. The final policy should be reviewed against the store
          operator&apos;s actual practices and applicable privacy requirements
          before public launch.
        </p>

        <h2>Information used to provide the service</h2>
        <p>
          When you create an account or shop with PocketMart, the service may
          use your name, email address, phone number, account identifier,
          shopping session, selected products, order status and collection
          updates. This information supports account access, order preparation,
          customer support and the in-store collection workflow.
        </p>

        <h2>Payment at the store</h2>
        <p>
          PocketMart&apos;s current checkout flow is designed for payment at
          the store counter after the store team has prepared and verified the
          order. PocketMart may record order totals and payment status to
          complete the collection process. Do not enter or send card details,
          UPI PINs, passwords or other payment credentials into PocketMart
          forms or messages. Online payment processing is not currently
          offered as part of this customer flow.
        </p>

        <h2>Essential storage and optional analytics</h2>
        <p>
          Essential browser storage supports sign-in and remembers your cookie
          preferences. Optional Google Analytics is not loaded unless an
          analytics measurement ID is configured and you choose to allow
          analytics. If enabled, it may use analytics cookies and receive page
          views and configured, non-sensitive event names. It is not intended
          to receive passwords, payment credentials or contact form contents.
          You can reject analytics or change your choice using the Cookie
          preferences control on any page.
        </p>

        <h2>Service providers and security</h2>
        <p>
          PocketMart relies on Supabase for authentication and database
          services. Information is shared with this provider as needed to
          operate the service. Access controls and security measures are used,
          but no internet service can promise absolute security.
        </p>

        <h2>Retention and your requests</h2>
        <p>
          Account and order information is retained as needed to operate the
          service and meet applicable business requirements. Contact
          PocketMart to ask about access, correction or deletion of your
          information; some records may need to be retained for operational or
          legal reasons.
        </p>

        <h2>Contact</h2>
        <p>
          For contact options, visit the{" "}
          <Link href="/contact">PocketMart contact page</Link>. Business
          contact details shown there are supplied by the site owner.
        </p>

        <Link className="pm-public-primary mt-8" href="/">
          Back to PocketMart
        </Link>
      </article>
    </main>
  );
}
