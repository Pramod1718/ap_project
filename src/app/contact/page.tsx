import type { Metadata } from "next";
import Link from "next/link";
import ContactForm from "@/components/contact/contact-form";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Get in touch with the PocketMart team about in-store shopping and order collection.",
  alternates: { canonical: "/contact" },
  openGraph: {
    type: "website",
    siteName: "PocketMart",
    title: "Contact PocketMart",
    description: "Contact the PocketMart team.",
    url: "/contact",
    images: [{ url: "/opengraph-image", alt: "PocketMart" }],
  },
};

const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;
const contactPhone = process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim() || null;
const contactAddress = process.env.NEXT_PUBLIC_CONTACT_ADDRESS?.trim() || null;

export default function ContactPage() {
  return (
    <main className="pm-public-page">
      <article className="pm-public-content">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#765F2D]">
          PocketMart · We&apos;re here to help
        </p>
        <h1>Contact us</h1>
        <p className="mt-4">
          Have a question about scanning products, your order or collection?
          Send a note to the PocketMart team.
        </p>

        <section aria-labelledby="contact-details">
          <h2 id="contact-details">Business contact details</h2>
          <dl className="grid gap-3 sm:grid-cols-3">
            <div>
              <dt className="font-semibold text-[#173B2F]">Email</dt>
              <dd>
                {contactEmail ? (
                  <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
                ) : (
                  <span>Not provided yet</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#173B2F]">Phone</dt>
              <dd>
                {contactPhone ? (
                  <a href={`tel:${contactPhone}`}>{contactPhone}</a>
                ) : (
                  <span>Not provided yet</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#173B2F]">Address</dt>
              <dd>{contactAddress ?? "Not provided yet"}</dd>
            </div>
          </dl>
          {(!contactEmail || !contactPhone || !contactAddress) && (
            <p className="pm-contact-note mt-5">
              Any business contact details marked as not provided are
              placeholders until PocketMart&apos;s owner supplies verified
              information.
            </p>
          )}
        </section>

        <section aria-labelledby="contact-form-heading">
          <h2 id="contact-form-heading">Send a message</h2>
          <p>
            The form prepares a message in your email app; it does not send or
            store your message on this website.
          </p>
          <ContactForm contactEmail={contactEmail} />
        </section>

        <p className="mt-8">
          See how we handle account and shopping information in the{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </article>
    </main>
  );
}
