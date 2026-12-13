import "server-only";

import { headers } from "next/headers";
import { getVisitorCountry, type SupportedCountry } from "@/lib/currency/config";

const EXCHANGE_RATES_URL = "https://open.er-api.com/v6/latest/NGN";

export type CurrencyContextData = {
  country: SupportedCountry;
  ratesFromNgn: Record<string, string>;
};

export async function resolveCurrencyContext(): Promise<CurrencyContextData> {
  const country = getVisitorCountry(await headers());
  return { country, ratesFromNgn: await getExchangeRates() };
}

async function getExchangeRates() {
  try {
    const response = await fetch(EXCHANGE_RATES_URL, {
      next: { revalidate: 21_600 },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Exchange-rate service returned HTTP ${response.status}`);
    const payload = await response.json() as {
      result?: string;
      base_code?: string;
      time_last_update_unix?: number;
      rates?: Record<string, number>;
    };
    const ageSeconds = Math.floor(Date.now() / 1000) - (payload.time_last_update_unix ?? 0);
    if (payload.result !== "success" || payload.base_code !== "NGN" || ageSeconds > 172_800 || !payload.rates) {
      throw new Error("Exchange-rate service returned invalid or stale data");
    }

    return Object.fromEntries(
      Object.entries(payload.rates)
        .filter(([, rate]) => Number.isFinite(rate) && rate > 0)
        .map(([currency, rate]) => [currency, String(rate)]),
    );
  } catch (error) {
    console.error("Could not load current currency exchange rates", error);
    return { NGN: "1" };
  }
}
