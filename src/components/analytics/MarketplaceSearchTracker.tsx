"use client";

import { useEffect, useRef } from "react";
import { hasAnalyticsConsent } from "@/components/cookies/cookie-consent";

export function MarketplaceSearchTracker({ filters }: {
  filters: { search?: string; category?: string; productType?: string; minPrice?: number; maxPrice?: number; minRating?: number };
}) {
  const { search, category, productType, minPrice, maxPrice, minRating } = filters;
  const payload = JSON.stringify({ search, category, productType, minPrice, maxPrice, minRating });
  const sent = useRef("");
  useEffect(() => {
    if (sent.current === payload || !hasAnalyticsConsent()) return;
    sent.current = payload;
    void fetch("/api/analytics/marketplace-search", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true,
    }).catch(() => {});
  }, [payload]);
  return null;
}
