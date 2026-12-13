import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ConsentAwareGoogleTagManager } from "@/components/analytics/ConsentAwareGoogleTagManager";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { AuthSessionProvider } from "@/components/auth/SessionProvider";
import { DevisimaAssistant } from "@/components/assistant/DevisimaAssistant";
import { CookieConsent } from "@/components/cookies/cookie-consent";
import { HomeIntroductionVideoPopup } from "@/components/home/HomeIntroductionVideo";
import { getOptionalAppBaseUrl } from "@/lib/app-url";
import { CurrencyProvider } from "@/components/currency/CurrencyProvider";
import { resolveCurrencyContext } from "@/lib/currency/server";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  metadataBase: getOptionalAppBaseUrl() ?? undefined,
  title: "Devisima — Digital Products & Software Solutions",
  description: "Discover ready-made software, templates, SaaS products, business systems, developer tools, and digital products from independent creators.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const currencyContext = await resolveCurrencyContext();
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><AuthSessionProvider><CurrencyProvider initialCountryCode={currencyContext.countryCode} ratesFromNgn={currencyContext.ratesFromNgn}>{children}<DevisimaAssistant /><CookieConsent /><HomeIntroductionVideoPopup /></CurrencyProvider></AuthSessionProvider><Analytics /><ConsentAwareGoogleTagManager /></body>
    </html>
  );
}
