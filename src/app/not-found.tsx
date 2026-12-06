import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
  description: "That PocketMart page could not be found.",
};

export default function NotFound() {
  return (
    <main className="pm-public-page">
      <section className="pm-public-content" aria-labelledby="not-found-title">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#765F2D]">
          PocketMart · 404
        </p>
        <h1 id="not-found-title">Looks like this aisle is empty.</h1>
        <p className="mt-4">
          We couldn&apos;t find that page. It may have moved, or the address
          may be incorrect.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link className="pm-public-primary" href="/">
            Back to home
          </Link>
          <Link className="pm-cookie-button" href="/contact">
            Contact PocketMart
          </Link>
        </div>
      </section>
    </main>
  );
}
