import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PocketMart Demo | See how it works",
  description:
    "Watch how PocketMart makes in-store shopping simpler. Scan, select and collect.",
  alternates: { canonical: "/demo" },
};

const videoUrl =
  "https://raw.githubusercontent.com/Pramod1718/ap_project/main/videos/VN20261216_013630%20(1)%20(1).mp4";

export default function DemoPage() {
  return (
    <main className="min-h-screen bg-[#F7F5EE] text-[#173B2F]">
      <header className="border-b border-[#B6A58A]/45 bg-[#173B2F]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
          <Link
            href="/"
            className="text-xl font-semibold tracking-[-0.055em] text-[#F7F5EE]"
          >
            PocketMart
            <span className="ml-2 text-[0.58rem] font-medium tracking-[0.2em] text-[#B6A58A]">
              MARKET
            </span>
          </Link>
          <Link
            href="/"
            className="rounded-full border border-white/35 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10"
          >
            Back to Home
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[#8A7545]">
            Scan. Select. Collect.
          </p>
          <h1 className="mt-3 text-4xl font-medium tracking-[-0.055em] sm:text-5xl">
            See PocketMart in action.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-[#59675B]">
            A simpler way to shop in-store. Watch how you can scan products,
            select what you need, and collect your order at the counter.
          </p>
        </div>

        <div className="mx-auto mt-10 max-w-5xl overflow-hidden rounded-2xl border border-[#B6A58A]/55 bg-[#102B22] shadow-xl">
          <video
            className="aspect-video w-full bg-black object-contain"
            controls
            playsInline
            preload="metadata"
            aria-label="PocketMart product demonstration video"
          >
            <source src={videoUrl} type="video/mp4" />
            Your browser does not support HTML video playback.
          </video>
        </div>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/signup"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#FF6847] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#ef593b]"
          >
            Start Scanning
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#B6A58A] px-7 text-sm font-medium text-[#355E3B] transition-colors hover:bg-white"
          >
            Return to Homepage
          </Link>
        </div>
      </section>

      <footer className="border-t border-[#B6A58A]/45 px-5 py-6 text-center text-xs text-[#687368]">
        PocketMart. Scan. Select. Collect.
      </footer>
    </main>
  );
}
