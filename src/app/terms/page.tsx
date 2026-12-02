import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "Read the terms for using PocketMart's in-store scan, select and collect service.",
  alternates: { canonical: "/terms" },
  openGraph: {
    type: "website",
    siteName: "PocketMart",
    title: "Terms and Conditions",
    description: "Terms for using PocketMart.",
    url: "/terms",
    images: [{ url: "/opengraph-image", alt: "PocketMart" }],
  },
};

const sections = [
  ["about-pocketmart", "About PocketMart"],
  ["account-and-security", "Your account"],
  ["shopping-and-prices", "Shopping, prices and availability"],
  ["collection-and-payment", "Collection and payment"],
  ["acceptable-use", "Acceptable use"],
  ["service-availability", "Service availability"],
  ["liability-and-updates", "Liability and updates"],
  ["contact", "Contact"],
];

export default function TermsPage() {
  return (
    <main className="pm-public-page">
      <article className="pm-public-content">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold no-underline">
          <span aria-hidden="true">←</span> PocketMart home
        </Link>
        <header className="mt-10 rounded-[1.5rem] bg-[#173B2F] px-6 py-8 text-[#F7F5EE] sm:px-9 sm:py-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#D7C28B]">
            PocketMart · Using the service
          </p>
          <h1 className="mt-3 !text-[#F7F5EE]">Terms and Conditions</h1>
          <p className="mt-4 !text-white/75">
            Please read these terms before creating an account or using
            PocketMart to shop during an in-store visit.
          </p>
          <p className="mt-5 text-xs !text-white/60">Last updated: 2 December 2026</p>
        </header>

        <nav aria-label="Terms sections" className="mt-7 rounded-2xl border border-[#B6A58A]/60 bg-white p-5">
          <h2 className="!mt-0 !text-base">On this page</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {sections.map(([id, label]) => (
              <li key={id}><a href={`#${id}`}>{label}</a></li>
            ))}
          </ul>
        </nav>

        <section id="about-pocketmart" className="scroll-mt-8">
          <h2>1. About PocketMart</h2>
          <p>
            PocketMart is an in-store shopping tool. It lets customers scan
            product barcodes, select items and submit a shopping list for store
            staff to prepare and verify for collection. PocketMart is not a
            home-delivery service.
          </p>
        </section>

        <section id="account-and-security" className="scroll-mt-8">
          <h2>2. Your account</h2>
          <p>
            You must provide accurate registration details and keep your
            sign-in credentials and one-time verification codes private. You
            are responsible for activity carried out through your account.
            Notify PocketMart through the contact page if you believe your
            account is being used without permission. Account creation is
            subject to successful email verification.
          </p>
        </section>

        <section id="shopping-and-prices" className="scroll-mt-8">
          <h2>3. Shopping, prices and availability</h2>
          <p>
            Product details, prices and availability shown in the service may
            change and should be checked in-store. Adding an item to a shopping
            list is a request to include it, not a guarantee that the item is
            available. The store team may need to confirm the product and
            quantity before collection.
          </p>
        </section>

        <section id="collection-and-payment" className="scroll-mt-8">
          <h2>4. Collection and payment</h2>
          <p>
            After you submit your list, store staff prepare and verify the
            requested products. Please review the final items and bill at the
            store counter. Payment is made at the counter using the payment
            methods the store makes available. Submitting a shopping list does
            not mean that payment has been completed or that collection is
            ready. Any return, exchange or refund is subject to the store's
            applicable policy and law.
          </p>
        </section>

        <section id="acceptable-use" className="scroll-mt-8">
          <h2>5. Acceptable use</h2>
          <p>
            Use PocketMart lawfully and only for its intended shopping
            functions. Do not attempt to disrupt the service, access another
            person's account, submit misleading product requests, interfere
            with barcode verification or misuse staff and customer features.
          </p>
        </section>

        <section id="service-availability" className="scroll-mt-8">
          <h2>6. Service availability</h2>
          <p>
            We may update, suspend or temporarily limit parts of PocketMart for
            maintenance, security, technical issues or store operations. We
            will make reasonable efforts to keep the service useful, but
            uninterrupted availability cannot be guaranteed.
          </p>
        </section>

        <section id="liability-and-updates" className="scroll-mt-8">
          <h2>7. Liability and updates</h2>
          <p>
            To the extent permitted by applicable law, PocketMart is provided
            on an available basis and we are not responsible for losses caused
            by events outside our reasonable control, inaccurate information
            supplied by users or temporary service interruptions. Nothing in
            these terms limits rights that cannot legally be limited. We may
            revise these terms as the service changes; the updated date above
            shows when this page was last revised.
          </p>
        </section>

        <section id="contact" className="scroll-mt-8">
          <h2>8. Contact</h2>
          <p>
            If you have a question about these terms, use the{" "}
            <Link href="/contact">PocketMart contact page</Link>.
          </p>
        </section>

        <div className="mt-10 flex flex-wrap gap-3 border-t border-[#B6A58A]/50 pt-6">
          <Link className="pm-public-primary" href="/signup">Create an account</Link>
          <Link className="pm-public-primary !bg-[#F1EFE6] !text-[#173B2F]" href="/privacy">Read Privacy Policy</Link>
        </div>
      </article>
    </main>
  );
}
