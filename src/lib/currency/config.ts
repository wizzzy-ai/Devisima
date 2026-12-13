export type SupportedCountry = {
  code: string;
  name: string;
  currency: string;
  locale: string;
};

const euroCountries = [
  ["AT", "Austria"], ["BE", "Belgium"], ["CY", "Cyprus"], ["EE", "Estonia"],
  ["FI", "Finland"], ["FR", "France"], ["DE", "Germany"], ["GR", "Greece"],
  ["IE", "Ireland"], ["IT", "Italy"], ["LV", "Latvia"], ["LT", "Lithuania"],
  ["LU", "Luxembourg"], ["MT", "Malta"], ["NL", "Netherlands"], ["PT", "Portugal"],
  ["SK", "Slovakia"], ["SI", "Slovenia"], ["ES", "Spain"], ["BG", "Bulgaria"],
] as const;

export const SUPPORTED_COUNTRIES: SupportedCountry[] = [
  { code: "NG", name: "Nigeria", currency: "NGN", locale: "en-NG" },
  { code: "US", name: "United States", currency: "USD", locale: "en-US" },
  { code: "GB", name: "United Kingdom", currency: "GBP", locale: "en-GB" },
  { code: "QA", name: "Qatar", currency: "QAR", locale: "ar-QA-u-nu-latn" },
  { code: "GH", name: "Ghana", currency: "GHS", locale: "en-GH" },
  { code: "CA", name: "Canada", currency: "CAD", locale: "en-CA" },
  { code: "ZA", name: "South Africa", currency: "ZAR", locale: "en-ZA" },
  { code: "AE", name: "United Arab Emirates", currency: "AED", locale: "ar-AE-u-nu-latn" },
  ...euroCountries.map(([code, name]) => ({ code, name, currency: "EUR", locale: `en-${code}` })),
  { code: "AD", name: "Andorra", currency: "EUR", locale: "en-AD" },
  { code: "MC", name: "Monaco", currency: "EUR", locale: "en-MC" },
  { code: "ME", name: "Montenegro", currency: "EUR", locale: "en-ME" },
  { code: "SM", name: "San Marino", currency: "EUR", locale: "en-SM" },
  { code: "VA", name: "Vatican City", currency: "EUR", locale: "en-VA" },
  { code: "XK", name: "Kosovo", currency: "EUR", locale: "en-XK" },
  { code: "AU", name: "Australia", currency: "AUD", locale: "en-AU" },
  { code: "NZ", name: "New Zealand", currency: "NZD", locale: "en-NZ" },
  { code: "IN", name: "India", currency: "INR", locale: "en-IN" },
  { code: "SG", name: "Singapore", currency: "SGD", locale: "en-SG" },
  { code: "JP", name: "Japan", currency: "JPY", locale: "ja-JP" },
  { code: "KR", name: "South Korea", currency: "KRW", locale: "ko-KR" },
  { code: "CN", name: "China", currency: "CNY", locale: "zh-CN" },
  { code: "HK", name: "Hong Kong", currency: "HKD", locale: "zh-HK" },
  { code: "CH", name: "Switzerland", currency: "CHF", locale: "de-CH" },
  { code: "SE", name: "Sweden", currency: "SEK", locale: "sv-SE" },
  { code: "NO", name: "Norway", currency: "NOK", locale: "nb-NO" },
  { code: "DK", name: "Denmark", currency: "DKK", locale: "da-DK" },
  { code: "PL", name: "Poland", currency: "PLN", locale: "pl-PL" },
  { code: "CZ", name: "Czechia", currency: "CZK", locale: "cs-CZ" },
  { code: "HU", name: "Hungary", currency: "HUF", locale: "hu-HU" },
  { code: "RO", name: "Romania", currency: "RON", locale: "ro-RO" },
  { code: "TR", name: "Türkiye", currency: "TRY", locale: "tr-TR" },
  { code: "SA", name: "Saudi Arabia", currency: "SAR", locale: "en-SA" },
  { code: "KE", name: "Kenya", currency: "KES", locale: "en-KE" },
  { code: "UG", name: "Uganda", currency: "UGX", locale: "en-UG" },
  { code: "TZ", name: "Tanzania", currency: "TZS", locale: "en-TZ" },
  { code: "RW", name: "Rwanda", currency: "RWF", locale: "en-RW" },
  { code: "EG", name: "Egypt", currency: "EGP", locale: "en-EG" },
  { code: "MA", name: "Morocco", currency: "MAD", locale: "fr-MA" },
  { code: "BR", name: "Brazil", currency: "BRL", locale: "pt-BR" },
  { code: "MX", name: "Mexico", currency: "MXN", locale: "es-MX" },
  { code: "IL", name: "Israel", currency: "ILS", locale: "he-IL" },
  { code: "TH", name: "Thailand", currency: "THB", locale: "th-TH" },
  { code: "PH", name: "Philippines", currency: "PHP", locale: "en-PH" },
  { code: "ID", name: "Indonesia", currency: "IDR", locale: "id-ID" },
  { code: "MY", name: "Malaysia", currency: "MYR", locale: "ms-MY" },
  { code: "PK", name: "Pakistan", currency: "PKR", locale: "en-PK" },
  { code: "BD", name: "Bangladesh", currency: "BDT", locale: "en-BD" },
  { code: "VN", name: "Vietnam", currency: "VND", locale: "vi-VN" },
  { code: "AR", name: "Argentina", currency: "ARS", locale: "es-AR" },
  { code: "CO", name: "Colombia", currency: "COP", locale: "es-CO" },
  { code: "CL", name: "Chile", currency: "CLP", locale: "es-CL" },
];

export const DEFAULT_COUNTRY = SUPPORTED_COUNTRIES[0];
export const CURRENCY_PREFERENCE_COOKIE = "devisima-country";
const supportedCurrencies = new Set(SUPPORTED_COUNTRIES.map(({ currency }) => currency));

export function getCountry(code: string | null | undefined) {
  return SUPPORTED_COUNTRIES.find((country) => country.code === code?.toUpperCase()) ?? null;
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
