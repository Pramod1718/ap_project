type PocketMartEvent =
  | "account_login"
  | "account_signup"
  | "contact_email_draft";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackPocketMartEvent(eventName: PocketMartEvent) {
  if (typeof window === "undefined" || !window.gtag) return;

  window.gtag("event", eventName, { transport_type: "beacon" });
}
