import { countryCurrencies } from "./country-currencies";

export type SupportedCountry = {
  code: string;
  currency: string;
  locale: string;
};

const formattedLocales: Record<string, string> = {
  AE: "ar-AE-u-nu-latn",
  AR: "es-AR",
  BR: "pt-BR",
  CH: "de-CH",
  CL: "es-CL",
  CN: "zh-CN",
  CO: "es-CO",
  CZ: "cs-CZ",
  DK: "da-DK",
  HK: "zh-HK",
  HU: "hu-HU",
  ID: "id-ID",
  JP: "ja-JP",
  KR: "ko-KR",
  MA: "fr-MA",
  MX: "es-MX",
  NO: "nb-NO",
  PL: "pl-PL",
  QA: "ar-QA-u-nu-latn",
  RO: "ro-RO",
  SE: "sv-SE",
};

const defaultCountry: SupportedCountry = { code: "NG", currency: "NGN", locale: "en-NG" };
const supportedCurrencies = new Set(Object.values(countryCurrencies));

export function getCountry(code: string | null | undefined): SupportedCountry | null {
  const region = code?.trim().toUpperCase();
  if (!region || !/^[A-Z]{2}$/.test(region)) return null;

  const currency = countryCurrencies[region];
  return currency ? { code: region, currency, locale: formattedLocales[region] ?? `en-${region}` } : null;
}

export function getVisitorCountry(requestHeaders: Pick<Headers, "get">): SupportedCountry {
  return getCountry(requestHeaders.get("x-vercel-ip-country"))
    ?? getCountry(requestHeaders.get("cf-ipcountry"))
    ?? defaultCountry;
}

export function formatCurrencyAmount(amount: number, currency: string, locale = "en-NG") {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);
}

export function isSupportedCurrency(currency: string) {
  return supportedCurrencies.has(currency);
}

function decimalRatio(value: string) {
  const match = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(value);
  if (!match) return null;
  const fraction = match[2] ?? "";
  const exponent = Number(match[3] ?? 0) - fraction.length;
  const numerator = BigInt(`${match[1]}${fraction}`);
  return exponent >= 0
    ? { numerator: numerator * 10n ** BigInt(exponent), denominator: 1n }
    : { numerator, denominator: 10n ** BigInt(-exponent) };
}

export function convertCurrencyAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  ratesFromNgn: Record<string, string>,
) {
  if (!Number.isSafeInteger(amount) || amount < 0) return null;
  if (!isSupportedCurrency(fromCurrency) || !isSupportedCurrency(toCurrency)) return null;
  if (fromCurrency === toCurrency) return amount;
  const fromRate = decimalRatio(ratesFromNgn[fromCurrency] ?? "");
  const toRate = decimalRatio(ratesFromNgn[toCurrency] ?? "");
  if (!fromRate || !toRate || fromRate.numerator <= 0n || toRate.numerator <= 0n) return null;

  const fractionDigits = new Intl.NumberFormat("en", { style: "currency", currency: toCurrency })
    .resolvedOptions().maximumFractionDigits ?? 2;
  const scale = 10n ** BigInt(fractionDigits);
  const numerator = BigInt(amount) * toRate.numerator * fromRate.denominator * scale;
  const denominator = toRate.denominator * fromRate.numerator;
  const roundedMinorUnits = (numerator * 2n + denominator) / (denominator * 2n);
  return Number(roundedMinorUnits) / Number(scale);
}
