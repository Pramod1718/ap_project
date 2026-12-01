
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "PocketMart | In-store shopping, made simple",
  description:
    "Scan products as you shop in-store, choose what you want, and have your order prepared for collection with PocketMart.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "PocketMart",
    title: "PocketMart | In-store shopping, made simple",
    description:
      "Scan products as you shop in-store, choose what you want, and have your order prepared for collection with PocketMart.",
    url: "/",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "PocketMart — Scan. Select. Collect.",
      },
    ],
  },
};

const features = [
  {
    number: "01",
    title: "Scan products",
    description:
      "Scan a product barcode and instantly view its details, price and availability.",
    icon: "⌗",
  },
  {
    number: "02",
    title: "Build your order",
    description:
      "Choose the products you want. Your selections are organised into one order.",
    icon: "▤",
  },
  {
    number: "03",
    title: "Collect with ease",
    description:
      "Our store team prepares your selected products for convenient collection.",
    icon: "✓",
  },
];

function BasketIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className="h-8 w-8"
      aria-hidden="true"
    >
      <path
        d="M9 19h30l-3 22H12L9 19Z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="m17 19 7-12m7 12L24 7M17 26v9m7-9v9m7-9v9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen bg-[#F7F5EE] text-[#24352B]">
      {/* Navigation */}
      <nav className="flex items-center justify-between border-b border-[#B6A58A]/30 px-6 py-5 md:px-14">
        <Link href="/" className="flex items-center gap-2 text-[#173B2F]">
          <BasketIcon />
          <span className="text-2xl font-bold tracking-tight">
            PocketMart<span className="text-[#A68A45]">.</span>
          </span>
        </Link>

        <div className="hidden items-center gap-9 text-sm font-medium text-[#59675B] md:flex">
          <a href="#how-it-works" className="hover:text-[#355E3B]">
            How it works
          </a>
          <a href="#benefits" className="hover:text-[#355E3B]">
            Benefits
          </a>
          <Link href="/contact" className="hover:text-[#355E3B]">
            Contact
          </Link>
        </div>

        <Link
          href="/login"
          className="rounded-full bg-[#355E3B] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#173B2F]"
        >
          Sign in
        </Link>
      </nav>

      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-6 py-20 md:grid-cols-2 md:px-14 md:py-28">
        <div data-gsap-intro suppressHydrationWarning>
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#B6A58A]/50 bg-[#B6A58A]/15 px-4 py-2 text-xs font-semibold uppercase tracking-widest text-[#6F603F]">
            A better in-store shop
          </div>

          <h1 className="max-w-xl text-5xl font-semibold leading-[1.12] tracking-tight text-[#173B2F] md:text-7xl">
            Your shop,
            <br />
            <span className="text-[#A68A45]">on your terms.</span>
          </h1>

          <p className="mt-7 max-w-lg text-base leading-8 text-[#687368] md:text-lg">
            Scan products as you walk the aisles, choose what you need, and let
            the store team prepare your order for collection during your visit.
          </p>

          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              href="/signup"
              className="rounded-full bg-[#355E3B] px-8 py-4 text-sm font-semibold text-white shadow-lg shadow-[#173B2F]/15 transition hover:-translate-y-1 hover:bg-[#173B2F]"
            >
              Get started →
            </Link>

            <a
              href="#how-it-works"
              className="rounded-full border border-[#B6A58A] px-8 py-4 text-sm font-semibold text-[#355E3B] transition hover:bg-white"
            >
              Discover how
            </a>
          </div>

          <div className="mt-12 flex items-center gap-3 text-sm text-[#687368]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#A68A45]" />
            Designed for a better in-store shopping experience
          </div>
        </div>

        {/* Hero visual */}
        <div className="relative" data-gsap-intro suppressHydrationWarning>
          <div className="absolute -right-5 -top-5 h-32 w-32 rounded-full bg-[#A68A45]/15 blur-2xl" />

          <div className="relative overflow-hidden rounded-[2rem] bg-[#173B2F] p-8 text-[#F7F5EE] shadow-2xl md:p-12">
            <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/10" />
            <div className="absolute -right-8 -top-8 h-48 w-48 rounded-full border border-white/10" />

            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#C7B88D]">
                The PocketMart experience
              </p>

              <div className="my-12 flex justify-center">
                <div className="flex h-48 w-48 items-center justify-center rounded-full border border-[#C7B88D]/40 bg-[#355E3B] shadow-[0_0_70px_rgba(166,138,69,0.15)]">
                  <div className="text-[#F7F5EE]">
                    <svg viewBox="0 0 100 100" className="h-28 w-28" fill="none">
                      <path
                        d="M17 38h66l-7 48H24l-7-48Z"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                      />
                      <path
                        d="m34 38 16-23 16 23M34 51v22m16-22v22m16-22v22"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <circle cx="76" cy="22" r="9" fill="#A68A45" />
                    </svg>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#D8D8C9]">
                    Your shopping journey
                  </span>
                  <span className="rounded-full bg-[#A68A45]/25 px-3 py-1 text-xs text-[#E8D8A8]">
                    Simple
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                  {["Scan", "Select", "Collect"].map((step, index) => (
                    <div key={step}>
                      <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#C7B88D] text-sm font-bold text-[#173B2F]">
                        {index + 1}
                      </div>
                      <p className="text-xs font-medium">{step}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="absolute -bottom-5 -left-5 rounded-2xl border border-[#B6A58A]/40 bg-white p-4 shadow-xl">
            <p className="text-xs text-[#687368]">Your store visit</p>
            <p className="mt-1 text-sm font-semibold text-[#173B2F]">
              Made simpler.
            </p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section
        id="how-it-works"
        className="bg-[#EFEEE5] px-6 py-20 md:px-14 md:py-24"
      >
        <div className="mx-auto max-w-7xl">
          <div className="max-w-xl" data-gsap-reveal suppressHydrationWarning>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#A68A45]">
              How PocketMart works
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-[#173B2F] md:text-5xl">
              Three steps. A better shopping experience.
            </h2>
          </div>

          <div className="mt-12 grid divide-y divide-[#B6A58A]/50 md:grid-cols-3 md:divide-x md:divide-y-0">
            {features.map((feature) => (
              <article
                key={feature.number}
                data-gsap-reveal
                suppressHydrationWarning
                className="py-7 first:pt-0 last:pb-0 md:px-8 md:py-5 md:first:pl-0 md:last:pr-0"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#A68A45]">
                    {feature.number}
                  </span>
                  <span className="text-3xl text-[#355E3B]">
                    {feature.icon}
                  </span>
                </div>

                <h3 className="mt-7 text-xl font-semibold text-[#173B2F] md:mt-10">
                  {feature.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-[#687368]">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section id="benefits" className="px-6 py-20 md:px-14 md:py-24">
        <div
          data-gsap-reveal
          suppressHydrationWarning
          className="mx-auto max-w-7xl rounded-[2rem] bg-[#A68A45] px-8 py-14 text-center text-white md:px-20"
        >
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/75">
            A new way to experience your supermarket
          </p>

          <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-semibold md:text-5xl">
            Less carrying. More convenience.
          </h2>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-white/85">
            Select products as you shop in-store and have the store team
            prepare them for collection.
          </p>

          <Link
            href="/signup"
            className="mt-8 inline-flex rounded-full bg-[#173B2F] px-8 py-4 text-sm font-semibold text-white transition hover:bg-[#355E3B]"
          >
            Start with PocketMart →
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#B6A58A]/40 px-6 py-8 md:px-14">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex items-center gap-2 font-bold text-[#173B2F]">
            <BasketIcon />
            PocketMart.
          </div>
          <p className="text-center text-xs text-[#687368]">
            Scan. Select. Collect. © 2026 PocketMart.
          </p>
          <nav aria-label="Footer" className="flex items-center gap-5 text-sm">
            <Link href="/privacy" className="text-[#59675B] hover:text-[#173B2F]">
              Privacy
            </Link>
            <Link href="/contact" className="text-[#59675B] hover:text-[#173B2F]">
              Contact
            </Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
