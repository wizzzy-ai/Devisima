import { createHmac, timingSafeEqual } from "node:crypto";

export function validTwelveAIWebhookSignature(rawBody: string, signature: string | null, secret: string) {
  if (!signature || !/^[a-f\d]{128}$/i.test(signature)) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest();
  const received = Buffer.from(signature, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function isFreshTwelveAITimestamp(timestamp: string | null, nowMilliseconds = Date.now()) {
  if (!timestamp || !/^\d{10,13}$/.test(timestamp)) return false;
  const value = Number(timestamp);
  const timestampSeconds = timestamp.length === 13 ? value / 1000 : value;
  return Number.isSafeInteger(value) && Math.abs(nowMilliseconds / 1000 - timestampSeconds) <= 300;
}
