"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import {
  convertCurrencyAmount,
  formatCurrencyAmount,
  isSupportedCurrency,
  type SupportedCountry,
} from "@/lib/currency/config";

type CurrencyContextValue = {
  country: SupportedCountry;
  formatAmount: (amount: number, sourceCurrency?: string) => { text: string; estimated: boolean; available: boolean };
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({
  country,
  ratesFromNgn,
  children,
}: {
  country: SupportedCountry;
  ratesFromNgn: Record<string, string>;
  children: ReactNode;
}) {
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

  const value = useMemo(() => ({ country, formatAmount }), [country, formatAmount]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) throw new Error("Currency components must be rendered inside CurrencyProvider.");
  return context;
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
