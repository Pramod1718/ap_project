import Link from "next/link";
import type { ReactNode } from "react";

type AuthPageShellProps = {
  audience: string;
  pageTitle: ReactNode;
  welcomeTitle: ReactNode;
  welcomeText: string;
  footerText: string;
  signupMode?: boolean;
  customerMode?: boolean;
  staffMode?: boolean;
  adminMode?: boolean;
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

export function AuthSuccessOverlay({
  visible,
  kicker = "ACCESS VERIFIED",
  title = "Welcome to PocketMart",
  description = "Preparing your workspace",
}: {
  visible: boolean;
  kicker?: string;
  title?: string;
  description?: string;
}) {
  return (
    <div
      className={`pm-staff-login-success pm-auth-success-overlay ${visible ? "is-visible" : ""}`}
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
    >
      <span className="pm-staff-success-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="m5 12.5 4.2 4.2L19 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <p className="pm-staff-success-kicker">{kicker}</p>
      <h3>{title}</h3>
      <p>{description}</p>
      <span className="pm-staff-success-progress" aria-hidden="true"><span /></span>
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
  staffMode = false,
  adminMode = false,
  modeSwitch,
  children,
}: AuthPageShellProps) {
  return (
    <main
      className={`pm-auth-page ${customerMode ? "pm-auth-customerShell" : ""} ${staffMode ? "pm-auth-staffShell" : ""} ${adminMode ? "pm-auth-adminShell" : ""}`}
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
            staffMode ? "pm-auth-staffCard" : "",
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
