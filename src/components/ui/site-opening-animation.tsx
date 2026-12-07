"use client";

import { useEffect, useState } from "react";

export default function SiteOpeningAnimation() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    try {
      if (window.sessionStorage.getItem("pocketmart-opening-seen") === "1") {
        return;
      }
      window.sessionStorage.setItem("pocketmart-opening-seen", "1");
    } catch {
      // If storage is unavailable, show the intro for this page load anyway.
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect -- the animation is shown only after checking session storage and reduced-motion preferences.
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 2100);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="pm-opening-screen" role="status" aria-label="Welcome to PocketMart">
      <div className="pm-opening-content">
        <svg className="pm-opening-cart" viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <path d="M12 20h12l8 43h43l11-31H28" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M36 72h39" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <circle cx="39" cy="82" r="5" fill="#E6D4A6" />
          <circle cx="72" cy="82" r="5" fill="#E6D4A6" />
          <rect className="pm-opening-item" x="39" y="17" width="13" height="17" rx="3" fill="#E9A66F" />
          <rect className="pm-opening-item" x="55" y="10" width="13" height="24" rx="3" fill="#D9C58F" />
          <circle className="pm-opening-item" cx="76" cy="24" r="7" fill="#8DB18A" />
        </svg>
        <p className="pm-opening-wordmark">PocketMart</p>
        <p className="pm-opening-tagline">SCAN. SELECT. COLLECT.</p>
      </div>
    </div>
  );
}
