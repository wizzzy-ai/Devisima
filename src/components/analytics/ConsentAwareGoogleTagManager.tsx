"use client";

import { GoogleTagManager } from "@next/third-parties/google";
import { useSyncExternalStore } from "react";
import { hasAnalyticsConsent, subscribeToConsent } from "@/components/cookies/cookie-consent";

export function ConsentAwareGoogleTagManager() {
  const consentGranted = useSyncExternalStore(subscribeToConsent, hasAnalyticsConsent, () => false);

  return consentGranted ? <GoogleTagManager gtmId="GTM-TKSQPWZH" /> : null;
}
