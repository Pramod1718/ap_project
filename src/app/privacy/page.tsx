import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Read how PocketMart handles account details, shopping activity and optional analytics.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    siteName: "PocketMart",
    title: "Privacy Policy",
    description: "How PocketMart handles your information.",
    url: "/privacy",
    images: [{ url: "/opengraph-image", alt: "PocketMart" }],
  },
};

const sections = [
  ["information-we-use", "Information we use"],
  ["how-we-use-it", "How we use information"],
  ["cookies-and-analytics", "Cookies and analytics"],
  ["service-providers", "Service providers"],
  ["retention-and-your-choices", "Retention and your choices"],
  ["contact", "Contact PocketMart"],
];

export default function PrivacyPage() {
  return (
    <main className="pm-public-page">
      <article className="pm-public-content">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold no-underline">
          <span aria-hidden="true">←</span> PocketMart home
        </Link>
        <header className="mt-10 rounded-[1.5rem] bg-[#173B2F] px-6 py-8 text-[#F7F5EE] sm:px-9 sm:py-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#D7C28B]">
            PocketMart · Your information
          </p>
          <h1 className="mt-3 !text-[#F7F5EE]">Privacy Policy</h1>
          <p className="mt-4 !text-white/75">
            A clear explanation of what information is used when you create an
            account and shop in-store with PocketMart.
          </p>
          <p className="mt-5 text-xs !text-white/60">Last updated: 2 December 2026</p>
        </header>

        <nav aria-label="Privacy policy sections" className="mt-7 rounded-2xl border border-[#B6A58A]/60 bg-white p-5">
          <h2 className="!mt-0 !text-base">On this page</h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {sections.map(([id, label]) => (
              <li key={id}><a href={`#${id}`}>{label}</a></li>
            ))}
          </ul>
        </nav>

        <section id="information-we-use" className="scroll-mt-8">
          <h2>1. Information we use</h2>
          <p>
            When you register, PocketMart may process your name, email address,
            phone number and account identifier. When you use the in-store
            shopping service, it may also process your shopping session,
            selected products, quantities, order status and collection updates.
          </p>
        </section>

        <section id="how-we-use-it" className="scroll-mt-8">
          <h2>2. How we use information</h2>
          <p>
            We use this information to create and secure accounts, show your
            shopping list, send verification messages, coordinate product
            collection with store staff, provide support and maintain the
            service. We do not use your account password as analytics data.
          </p>
        </section>

        <section id="cookies-and-analytics" className="scroll-mt-8">
          <h2>3. Cookies and analytics</h2>
          <p>
            Essential browser storage supports the operation of the website and
            remembers your cookie choice. Optional analytics remains off unless
            you choose to accept it. If analytics is enabled and configured,
            limited usage information such as page views may be sent to the
            analytics provider. Rejecting optional analytics does not prevent
            you from using the core shopping service.
          </p>
        </section>

        <section id="service-providers" className="scroll-mt-8">
          <h2>4. Service providers and sharing</h2>
          <p>
            PocketMart uses Supabase for account authentication and database
            hosting, and may use other providers to operate website functions.
            Information is shared with a provider only as needed for the
            relevant service. Store staff may see the order and product details
            needed to prepare and verify your collection. We do not publish your
            personal account details.
          </p>
        </section>

        <section id="retention-and-your-choices" className="scroll-mt-8">
          <h2>5. Retention and your choices</h2>
          <p>
            Information is kept for as long as it is needed to operate your
            account, complete shopping activity, resolve support issues and
            meet applicable record-keeping requirements. You may contact
            PocketMart to ask about access, correction or deletion. Some
            information may need to be retained where there is a valid
            operational or legal reason.
          </p>
        </section>

        <section id="contact" className="scroll-mt-8">
          <h2>6. Contact PocketMart</h2>
          <p>
            For a privacy question or request, use the{" "}
            <Link href="/contact">PocketMart contact page</Link>. Please do not
            include passwords, one-time codes or payment credentials in a
            message.
          </p>
        </section>

        <div className="mt-10 flex flex-wrap gap-3 border-t border-[#B6A58A]/50 pt-6">
          <Link className="pm-public-primary" href="/signup">Create an account</Link>
          <Link className="pm-public-primary !bg-[#F1EFE6] !text-[#173B2F]" href="/terms">Read Terms and Conditions</Link>
        </div>
      </article>
    </main>
  );
}
