import "server-only";

import { getAppUrl, getOptionalAppBaseUrl } from "@/lib/app-url";
import { resolveTwelveAIMode, type TwelveAIMode } from "@/lib/payments/twelveai-config";

export type { TwelveAIMode } from "@/lib/payments/twelveai-config";

const TWELVEAI_API = "https://api.twelveai.app/api/business/v1";

export function getTwelveAIMode(): TwelveAIMode | null {
  return resolveTwelveAIMode({
    mode: process.env.TWELVEAI_MODE?.trim(),
    secretKey: process.env.TWELVEAI_SECRET_KEY?.trim(),
    publicKey: process.env.TWELVEAI_PUBLIC_KEY?.trim(),
    webhookSecret: process.env.TWELVEAI_WEBHOOK_SECRET,
    nodeEnv: process.env.NODE_ENV,
    appUrl: getOptionalAppBaseUrl(),
  });
}

function secretKey() {
  const key = process.env.TWELVEAI_SECRET_KEY?.trim();
  if (!getTwelveAIMode() || !key) throw new Error("TwelveAI is not configured for this environment.");
  return key;
}

export function isTwelveAIConfigured() {
  return getTwelveAIMode() !== null;
}

async function twelveAIRequest<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${TWELVEAI_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await response.json().catch(() => null) as { success?: boolean; data?: T; message?: unknown } | null;
  if (!response.ok || payload?.success !== true || payload.data === undefined) {
    const message = typeof payload?.message === "string"
      ? payload.message
        .replace(/[\r\n\t]/g, " ")
        .replace(/\b[\w.+-]+@[\w.-]+\.[A-Z]{2,}\b/gi, "[redacted email]")
        .replace(/\btw_(?:test|live|pub_test|pub_live)_[^\s"'<>]+/gi, "[redacted key]")
        .slice(0, 200)
      : "No provider error message";
    console.error("TwelveAI API request rejected", {
      endpoint: path.startsWith("/payments/verify/") ? "payments/verify/:reference" : path,
      status: response.status,
      message,
    });
    throw new Error("TwelveAI could not complete the payment request.");
  }
  return payload.data;
}

export async function initializeTwelveAIPayment(input: {
  email: string;
  amountMinor: bigint;
  reference: string;
  orderId: string;
  orderReference: string;
}) {
  const amount = Number(input.amountMinor);
  if (!Number.isSafeInteger(amount) || amount < 100) {
    throw new Error("The checkout amount is outside TwelveAI's supported range.");
  }

  const callbackUrl = getAppUrl("/checkout/callback").toString();
  const data = await twelveAIRequest<{
    checkout_url: string;
    reference: string;
  }>("/payments/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount,
      currency: "NGN",
      reference: input.reference,
      callback_url: callbackUrl,
      metadata: { order_id: input.orderId, order_reference: input.orderReference },
    }),
  });

  let checkoutUrl: URL;
  try {
    checkoutUrl = new URL(data.checkout_url);
  } catch {
    throw new Error("TwelveAI returned an invalid checkout link.");
  }
  if (
    checkoutUrl.protocol !== "https:" ||
    checkoutUrl.hostname !== "checkout.twelveai.app" ||
    data.reference !== input.reference
  ) {
    throw new Error("TwelveAI returned an invalid checkout response.");
  }
  return { authorizationUrl: checkoutUrl.toString() };
}

export type VerifiedTwelveAIPayment = {
  reference: string;
  status: string;
  amount: number;
  currency: string;
  fee?: number;
  net?: number;
  paid_at?: string;
  transaction_id?: string | number;
  id?: string | number;
};

export function normalizeTwelveAIPaymentStatus(status: string): "success" | "failed" | "pending" {
  if (status === "successful") return "success";
  if (["failed", "cancelled", "abandoned"].includes(status)) return "failed";
  return "pending";
}

export function verifyTwelveAIPayment(reference: string) {
  return twelveAIRequest<VerifiedTwelveAIPayment>(
    `/payments/verify/${encodeURIComponent(reference)}`,
    { method: "GET" },
  );
}
