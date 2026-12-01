"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error("PocketMart page error:", error);
  }, [error]);

  return (
    <main className="pm-public-page">
      <section className="pm-public-content" aria-labelledby="error-title">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#A68A45]">
          PocketMart · Something went wrong
        </p>
        <h1 id="error-title">We couldn&apos;t load this page.</h1>
        <p className="mt-4">
          Please try again. Your account and order details are not shown here.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="pm-public-primary" onClick={retry} type="button">
            Try again
          </button>
          <Link className="pm-cookie-button" href="/">
            Back to home
          </Link>
        </div>
      </section>
    </main>
  );
}
