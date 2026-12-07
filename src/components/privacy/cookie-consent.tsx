"use client";

import Script from "next/script";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const CONSENT_KEY = "pocketmart-cookie-preferences";
const analyticsId = process.env.NEXT_PUBLIC_GA_ID;

type Consent = {
  analytics: boolean;
};

declare global {
  interface Window {
    dataLayer?: unknown[][];
    gtag?: (...args: unknown[]) => void;
  }
}

export default function CookieConsent() {
  const pathname = usePathname();
  const [consent, setConsent] = useState<Consent | null | undefined>(undefined);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [analyticsReady, setAnalyticsReady] = useState(false);
  const [storageMessage, setStorageMessage] = useState("");

  useEffect(() => {
    // Read consent before showing the banner so returning visitors do not see
    // it flash over the page while preferences are being restored.
    try {
      const saved = window.localStorage.getItem(CONSENT_KEY);

      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (
          parsed &&
          typeof parsed === "object" &&
          "analytics" in parsed &&
          typeof parsed.analytics === "boolean"
        ) {
          const restored = { analytics: parsed.analytics };
          // eslint-disable-next-line react-hooks/set-state-in-effect -- restore persisted preferences after hydration to avoid server/client markup mismatch.
          setConsent(restored);
          setAnalyticsEnabled(restored.analytics);
          return;
        }
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- show consent only after the browser storage check completes.
      setConsent(null);
    } catch (error) {
      console.error("Could not read PocketMart cookie preferences:", error);
      setStorageMessage(
        "Your browser could not read saved cookie preferences. Your choice will apply until you close this tab.",
      );
      setConsent(null);
    }
  }, []);

  useEffect(() => {
    if (!analyticsReady || !window.gtag) return;

    window.gtag("consent", "update", {
      analytics_storage: consent?.analytics ? "granted" : "denied",
    });

    if (consent?.analytics && pathname) {
      window.gtag("event", "page_view", { page_path: pathname });
    }
  }, [analyticsReady, consent, pathname]);

  function saveConsent(analytics: boolean) {
    const nextConsent = { analytics };
    setConsent(nextConsent);
    setAnalyticsEnabled(analytics);
    setPreferencesOpen(false);
    setStorageMessage("");

    try {
      window.localStorage.setItem(CONSENT_KEY, JSON.stringify(nextConsent));
    } catch (error) {
      console.error("Could not save PocketMart cookie preferences:", error);
      setStorageMessage(
        "Your browser could not save cookie preferences. Your choice will apply until you close this tab.",
      );
    }
  }

  function initialiseAnalytics() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = (...args: unknown[]) => {
      window.dataLayer?.push(args);
    };
    window.gtag("js", new Date());
    window.gtag("consent", "default", { analytics_storage: "denied" });
    window.gtag("config", analyticsId, { send_page_view: false });
    setAnalyticsReady(true);
  }

  return (
    <>
      {consent?.analytics && analyticsId && (
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analyticsId)}`}
          strategy="afterInteractive"
          onLoad={initialiseAnalytics}
          onError={() => {
            console.error("PocketMart analytics could not be loaded.");
          }}
        />
      )}

      {consent === undefined ? null : consent === null ? (
        <section
          className="pm-cookie-banner"
          role="region"
          aria-label="Cookie preferences"
        >
          <h2>Choose your cookie settings</h2>
          <p>
            Essential storage keeps sign-in and your preferences working.
            Optional analytics helps us understand site usage and stays off
            unless you allow it.{" "}
            <Link href="/privacy">Read our Privacy Policy</Link>.
          </p>
          {storageMessage && <p role="status">{storageMessage}</p>}
          {preferencesOpen && (
            <label className="pm-cookie-settings">
              <input
                type="checkbox"
                checked={analyticsEnabled}
                onChange={(event) => setAnalyticsEnabled(event.target.checked)}
              />
              Allow optional analytics
            </label>
          )}
          <div className="pm-cookie-actions">
            {preferencesOpen ? (
              <button
                type="button"
                className="pm-cookie-button pm-cookie-buttonPrimary"
                onClick={() => saveConsent(analyticsEnabled)}
              >
                Save preferences
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="pm-cookie-button pm-cookie-buttonPrimary"
                  onClick={() => saveConsent(true)}
                >
                  Accept all
                </button>
                <button
                  type="button"
                  className="pm-cookie-button"
                  onClick={() => saveConsent(false)}
                >
                  Reject optional
                </button>
                <button
                  type="button"
                  className="pm-cookie-button"
                  onClick={() => setPreferencesOpen(true)}
                >
                  Preferences
                </button>
              </>
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}
