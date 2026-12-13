"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  CURRENCY_PREFERENCE_COOKIE,
  DEFAULT_COUNTRY,
  SUPPORTED_COUNTRIES,
  convertCurrencyAmount,
  formatCurrencyAmount,
  getCountry,
  isSupportedCurrency,
  type SupportedCountry,
} from "@/lib/currency/config";

type CurrencyContextValue = {
  country: SupportedCountry;
  ratesFromNgn: Record<string, string>;
  selectCountry: (countryCode: string) => void;
  formatAmount: (amount: number, sourceCurrency?: string) => { text: string; estimated: boolean; available: boolean };
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({
  initialCountryCode,
  ratesFromNgn,
  children,
}: {
  initialCountryCode: string;
  ratesFromNgn: Record<string, string>;
  children: ReactNode;
}) {
  const [countryCode, setCountryCode] = useState(initialCountryCode);
  const country = getCountry(countryCode) ?? DEFAULT_COUNTRY;

  const selectCountry = useCallback((code: string) => {
    const selected = getCountry(code);
    if (!selected) return;
    setCountryCode(selected.code);
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${CURRENCY_PREFERENCE_COOKIE}=${selected.code}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }, []);

  const formatAmount = useCallback((amount: number, sourceCurrency = "NGN") => {
    if (!isSupportedCurrency(sourceCurrency)) {
      return {
        text: `${new Intl.NumberFormat(country.locale).format(amount)} ${sourceCurrency}`,
        estimated: false,
        available: false,
      };
    }
    const converted = convertCurrencyAmount(amount, sourceCurrency, country.currency, ratesFromNgn);
    if (converted === null) {
      return {
        text: formatCurrencyAmount(amount, sourceCurrency, country.locale),
        estimated: false,
        available: false,
      };
    }
    return {
      text: formatCurrencyAmount(converted, country.currency, country.locale),
      estimated: sourceCurrency !== country.currency,
      available: true,
    };
  }, [country, ratesFromNgn]);

  const value = useMemo(() => ({ country, ratesFromNgn, selectCountry, formatAmount }), [
    country,
    ratesFromNgn,
    selectCountry,
    formatAmount,
  ]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error("Currency components must be rendered inside CurrencyProvider.");
  return context;
}

export function CurrencySelector({ className = "" }: { className?: string }) {
  const { country, selectCountry } = useCurrency();
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Prices in</span>
      <select
        aria-label="Country and currency"
        value={country.code}
        onChange={(event) => selectCountry(event.target.value)}
        className="min-h-10 max-w-full rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {SUPPORTED_COUNTRIES.map((option) => (
          <option key={option.code} value={option.code}>
            {option.name} ({option.currency})
          </option>
        ))}
      </select>
      <span className="sr-only" aria-live="polite">
        Selected {country.name}, currency {country.currency}
      </span>
    </label>
  );
}

export function LocalizedPrice({
  amount,
  currency = "NGN",
  className = "",
}: {
  amount: number;
  currency?: string;
  className?: string;
}) {
  const { formatAmount } = useCurrency();
  const result = formatAmount(amount, currency);
  return (
    <span
      className={className}
      title={!result.available ? `Exchange rates unavailable; price shown in ${currency}` : result.estimated ? "Estimated local-currency display price" : undefined}
      aria-label={`${result.estimated ? "Estimated " : ""}${result.text}${!result.available ? `; original price in ${currency}, exchange rate unavailable` : ""}`}
    >
      {result.estimated ? "≈ " : ""}{result.text}
    </span>
  );
}
