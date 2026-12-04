"use client";

import Script from "next/script";
import { useSyncExternalStore } from "react";
import { hasMarketingConsent, subscribeToConsent } from "@/components/cookies/cookie-consent";

export function ConsentAwareMonetag() {
  const consentGranted = useSyncExternalStore(subscribeToConsent, hasMarketingConsent, () => false);

  return consentGranted ? (
    <Script
      id="monetag-vignette"
      src="https://n6wxm.com/vignette.min.js"
      data-zone="12420765"
      strategy="afterInteractive"
      onError={(error) => console.error("Monetag ad script failed to load", error)}
    />
  ) : null;
}
