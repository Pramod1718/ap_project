"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";

type AuthPageShellProps = {
  audience: string;
  pageTitle: ReactNode;
  welcomeTitle: ReactNode;
  welcomeText: string;
  footerText: string;
  signupMode?: boolean;
  customerMode?: boolean;
  modeSwitch?: {
    label: string;
    disabled: boolean;
    onClick: () => void;
  };
  children: ReactNode;
};

function BasketIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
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

export function AuthPanelBrand() {
  return (
    <div className="pm-auth-formBrand">
      <span className="pm-auth-formBrandIcon">
        <BasketIcon className="pm-auth-formBasket" />
      </span>
      <span className="pm-auth-formBrandText">PocketMart</span>
    </div>
  );
}

export default function AuthPageShell({
  audience,
  pageTitle,
  welcomeTitle,
  welcomeText,
  footerText,
  signupMode = false,
  customerMode = false,
  modeSwitch,
  children,
}: AuthPageShellProps) {
  const pageRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const media = gsap.matchMedia();

    media.add("(min-width: 701px) and (prefers-reduced-motion: no-preference)", () => {
      const intro = root.querySelector(".pm-auth-intro");
      const card = root.querySelector(".pm-auth-authCard");
      const blade = root.querySelector(".pm-auth-blade");
      const welcome = root.querySelector(".pm-auth-welcomeContent");
      const form = root.querySelector(".pm-auth-formPanel:not([aria-hidden='true'])");
      const footer = root.querySelector(".pm-auth-footer");
      const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });

      if (intro) timeline.fromTo(intro, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 0);
      if (card) timeline.fromTo(card, { autoAlpha: 0, y: 104, scale: 0.965, rotateX: 3 }, { autoAlpha: 1, y: 0, scale: 1, rotateX: 0, duration: 1.05, clearProps: "transform" }, 0.08);
      if (blade) timeline.fromTo(blade, { scaleX: 0, transformOrigin: "left center" }, { scaleX: 1, duration: 0.9, ease: "power2.inOut", clearProps: "transform" }, 0.48);
      if (welcome) timeline.fromTo(welcome, { autoAlpha: 0, y: 34 }, { autoAlpha: 1, y: 0, duration: 0.72 }, 0.58);
      if (form) timeline.fromTo(form, { autoAlpha: 0, y: 42 }, { autoAlpha: 1, y: 0, duration: 0.72 }, 0.68);
      if (footer) timeline.fromTo(footer, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.42 }, 0.9);
      return () => timeline.kill();
    });

    media.add("(max-width: 700px) and (prefers-reduced-motion: no-preference)", () => {
      const intro = root.querySelector(".pm-auth-intro");
      const card = root.querySelector(".pm-auth-authCard");
      const blade = root.querySelector(".pm-auth-blade");
      const welcome = root.querySelector(".pm-auth-welcomeContent");
      const form = root.querySelector(".pm-auth-formPanel:not([aria-hidden='true'])");
      const footer = root.querySelector(".pm-auth-footer");
      const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });

      if (intro) timeline.fromTo(intro, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.36 }, 0);
      if (card) timeline.fromTo(card, { autoAlpha: 0, y: 58, scale: 0.98 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.68, clearProps: "transform" }, 0.04);
      if (blade) timeline.fromTo(blade, { clipPath: "polygon(0 0, 100% 0, 100% 0, 0 0)" }, { clipPath: "polygon(0 0, 100% 0, 100% 83%, 0 100%)", duration: 0.62, ease: "power2.inOut", clearProps: "clipPath" }, 0.24);
      if (welcome) timeline.fromTo(welcome, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.48 }, 0.34);
      if (form) timeline.fromTo(form, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.42);
      if (footer) timeline.fromTo(footer, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 0.62);
      return () => timeline.kill();
    });

    return () => media.revert();
  }, []);

  return (
    <main
      className={`pm-auth-page ${customerMode ? "pm-auth-customerShell" : ""}`}
    >
      <header className="pm-auth-topbar">
        <Link href="/" aria-label="PocketMart home" className="pm-auth-brand">
          <span className="pm-auth-brandMark">
            <BasketIcon className="pm-auth-brandIcon" />
          </span>
          <span>
            <span className="pm-auth-brandName">
              PocketMart<span className="pm-auth-brandDot">.</span>
            </span>
            <span className="pm-auth-brandTagline">SCAN. SELECT. COLLECT.</span>
          </span>
        </Link>

        <Link href="/" className="pm-auth-homeLink">
          Back to home
        </Link>
      </header>

      <section className="pm-auth-stage" aria-labelledby="auth-page-title">
        <div className="pm-auth-intro">
          <p className="pm-auth-eyebrow">{audience}</p>
          <h1 id="auth-page-title" className="pm-auth-pageTitle">
            {pageTitle}
          </h1>
        </div>

        <div
          className={[
            "pm-auth-authCard",
            signupMode ? "pm-auth-authCardSignup" : "",
            customerMode ? "pm-auth-customerCard" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div className="pm-auth-blade" aria-hidden="true" />
          <div
            className={`pm-auth-welcomeContent ${signupMode ? "pm-auth-welcomeSignup" : "pm-auth-welcomeLogin"}`}
          >
            <span className="pm-auth-welcomeBrand">
              <span className="pm-auth-welcomeMark">
                <BasketIcon className="pm-auth-welcomeIcon" />
              </span>
              <span className="pm-auth-welcomeBrandName">PocketMart</span>
            </span>
            <span className="pm-auth-welcomeKicker">
              SCAN · SELECT · COLLECT
            </span>
            <h2 className="pm-auth-welcomeTitle">{welcomeTitle}</h2>
            <p className="pm-auth-welcomeText">{welcomeText}</p>
            <span className="pm-auth-welcomeAccent" />
          </div>

          {modeSwitch && (
            <>

            </>
          )}

          {children}
        </div>

        <p className="pm-auth-footer">{footerText}</p>
      </section>
    </main>
  );
}
