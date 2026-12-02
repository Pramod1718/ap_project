import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PocketMart | In-store shopping, made simple",
  description:
    "Scan products as you shop in-store, pay in one tap, and collect your order with PocketMart.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "PocketMart",
    title: "PocketMart | In-store shopping, made simple",
    description:
      "Scan products as you shop in-store, pay in one tap, and collect your order with PocketMart.",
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

const steps = [
  {
    number: "01",
    title: "Scan products",
    description:
      "Scan a barcode to see the product, price and availability as you shop.",
  },
  {
    number: "02",
    title: "Select items",
    description:
      "Add what you need to your order and review everything in one place.",
  },
  {
    number: "03",
    title: "Collect at counter",
    description:
      "Pay securely and let the store team prepare your order for collection.",
  },
];

export default function Home() {
  return (
    <main className="pm-home min-h-screen bg-[#F7F5EE] text-[#173B2F]">
      <header className="pm-home-header">
        <nav
          aria-label="Main navigation"
          className="pm-home-nav mx-auto flex max-w-[1440px] items-center justify-between gap-6 px-5 py-4 sm:px-8 lg:px-12"
        >
          <Link
            href="/"
            className="pm-home-wordmark shrink-0 text-[1.35rem] font-semibold tracking-[-0.055em] text-[#F7F5EE]"
          >
            PocketMart
            <span className="ml-1 text-[0.55rem] font-medium tracking-[0.2em] text-[#B6A58A]">
              MARKET
            </span>
          </Link>

          <div className="pm-home-links hidden items-center gap-7 text-[0.83rem] text-white/75 lg:flex">
            <Link aria-current="page" className="pm-home-active" href="/">
              Home
            </Link>
            <Link href="/signup">Scan</Link>
            <Link href="/login">My Orders</Link>
            <a href="#about">About</a>
            <Link href="/contact">Contact</Link>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="rounded-full px-3 py-2 text-sm font-medium text-white/85 transition-colors hover:text-white sm:px-4"
            >
              Login
            </Link>
            <Link
              href="/signup"
              className="rounded-full border border-white/35 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10 sm:px-5"
            >
              Sign Up
            </Link>
          </div>
        </nav>

        <div className="pm-home-mobile-links flex items-center gap-5 overflow-x-auto border-t border-white/10 px-5 py-3 text-xs text-white/75 lg:hidden">
          <Link aria-current="page" className="pm-home-active" href="/">
            Home
          </Link>
          <Link href="/signup">Scan</Link>
          <Link href="/login">My Orders</Link>
          <a href="#about">About</a>
          <Link href="/contact">Contact</Link>
        </div>
      </header>

      <section className="pm-home-hero mx-auto grid max-w-[1440px] items-center gap-10 px-5 py-12 sm:px-8 sm:py-16 md:grid-cols-[0.92fr_1.08fr] md:gap-12 md:py-20 lg:px-12 lg:py-24">
        <div className="pm-home-copy">
          <p
            data-gsap-intro
            className="mb-5 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[#7C704F]"
          >
            A more considered way to shop
          </p>
          <h1 className="max-w-[660px] text-[clamp(2.8rem,6.1vw,5.55rem)] font-medium leading-[0.99] tracking-[-0.065em] text-[#173B2F]">
            <span data-gsap-intro className="pm-home-brandline block">
              Pocket<span className="text-[#FF6847]">Mart</span>
            </span>
            <span data-gsap-intro className="mt-2 block">
              Skip the checkout line.
            </span>
          </h1>
          <p
            data-gsap-intro
            className="mt-6 max-w-[440px] text-[1rem] leading-7 text-[#59675B] sm:text-[1.05rem]"
          >
            Scan barcodes as you shop and pay in one tap. Your store team will
            prepare your order for collection.
          </p>
          <div data-gsap-intro className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="pm-home-primary inline-flex min-h-12 items-center justify-center rounded-full bg-[#FF6847] px-7 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#ef593b] active:translate-y-0"
            >
              Start Scanning
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#B6A58A] px-6 text-sm font-medium text-[#355E3B] transition-colors hover:bg-white"
            >
              Watch Demo
            </a>
          </div>
          <p className="mt-6 text-xs leading-5 text-[#6B756D]">
            Built for your visit to the store. Not home delivery.
          </p>
        </div>

        <div
          data-gsap-intro
          className="pm-home-photo relative min-h-[300px] overflow-hidden rounded-[1.5rem] bg-[#E8E4D8] sm:min-h-[390px] lg:min-h-[490px]"
        >
          <Image
            src="/pocketmart-market.jpg"
            alt="A shopper choosing fresh produce with a shopping cart in a well-stocked supermarket."
            fill
            fetchPriority="high"
            sizes="(max-width: 767px) 100vw, 55vw"
            className="object-cover object-center"
            data-gsap-image
          />
          <span className="sr-only">
            A real supermarket with fresh produce, shelves and a shopping cart.
          </span>
        </div>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="how-it-works-title"
        className="pm-home-steps border-y border-[#B6A58A]/45 bg-[#F1EFE6]"
      >
        <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 sm:py-14 lg:px-12">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.19em] text-[#8A7545]">
                Scan. Select. Collect.
              </p>
              <h2
                id="how-it-works-title"
                className="mt-2 text-2xl font-medium tracking-[-0.04em] text-[#173B2F] sm:text-[2rem]"
              >
                Three simple steps.
              </h2>
            </div>
            <p
              id="about"
              className="max-w-[350px] text-sm leading-6 text-[#687368]"
            >
              A calmer checkout, while you shop in person.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {steps.map((step) => (
              <article
                key={step.number}
                data-gsap-reveal
                className="pm-home-step rounded-[10px] border border-[#B6A58A]/55 bg-white px-5 py-5 sm:px-6 sm:py-6"
              >
                <p className="text-xs font-semibold tracking-[0.14em] text-[#8A7545]">
                  {step.number}
                </p>
                <h3 className="mt-6 text-lg font-semibold tracking-[-0.025em] text-[#173B2F]">
                  {step.title}
                </h3>
                <p className="mt-2 max-w-[340px] text-sm leading-6 text-[#687368]">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-label="Store information"
        className="mx-auto grid max-w-[1440px] gap-5 px-5 py-8 sm:grid-cols-3 sm:px-8 sm:py-9 lg:px-12"
      >
        <div data-gsap-reveal className="border-l border-[#A68A45] pl-4">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[#7B796F]">
            Store
          </p>
          <p className="mt-1 text-sm font-medium text-[#173B2F]">PocketMart</p>
        </div>
        <div data-gsap-reveal className="border-l border-[#A68A45] pl-4">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[#7B796F]">
            Opening hours
          </p>
          <p className="mt-1 text-sm font-medium text-[#173B2F]">
            Vary by store location
          </p>
        </div>
        <div data-gsap-reveal className="border-l border-[#A68A45] pl-4">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-[#7B796F]">
            System availability
          </p>
          <p className="mt-1 text-sm font-medium text-[#173B2F]">
            Customer portal available
          </p>
        </div>
      </section>

      <footer className="border-t border-[#B6A58A]/45 px-5 py-6 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 text-xs text-[#687368] sm:flex-row">
          <p className="font-semibold tracking-[-0.02em] text-[#173B2F]">
            PocketMart
          </p>
          <p>Scan. Select. Collect. © 2026 PocketMart.</p>
          <div className="flex items-center gap-5">
            <Link href="/terms" className="hover:text-[#173B2F]">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-[#173B2F]">
              Privacy
            </Link>
            <Link href="/contact" className="hover:text-[#173B2F]">
              Contact
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
