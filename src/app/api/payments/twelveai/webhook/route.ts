import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmTwelveAIPayment } from "@/lib/payments/fulfill-order";
import { isFreshTwelveAITimestamp, validTwelveAIWebhookSignature } from "@/lib/payments/twelveai-webhook";

const eventSchema = z.object({ event: z.string(), data: z.unknown() });
const paymentEventDataSchema = z.object({ reference: z.string().min(8).max(100) });

export async function POST(request: Request) {
  const webhookSecret = process.env.TWELVEAI_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) return NextResponse.json({ message: "TwelveAI webhook is not configured." }, { status: 503 });

  const rawBody = await request.text();
  if (rawBody.length > 1_000_000) return NextResponse.json({ message: "Webhook payload is too large." }, { status: 413 });
  if (!validTwelveAIWebhookSignature(rawBody, request.headers.get("x-twelveai-signature"), webhookSecret)) {
    return NextResponse.json({ message: "Invalid webhook signature." }, { status: 401 });
  }
  const eventId = request.headers.get("x-twelveai-event-id");
  if (!isFreshTwelveAITimestamp(request.headers.get("x-twelveai-timestamp")) || !eventId || eventId.length > 256) {
    return NextResponse.json({ message: "Invalid or expired webhook headers." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ message: "Invalid webhook body." }, { status: 400 });
  }
  const event = eventSchema.safeParse(body);
  if (!event.success) return NextResponse.json({ message: "Invalid webhook event." }, { status: 400 });
  if (event.data.event !== "charge.success" && event.data.event !== "charge.failed") {
    return NextResponse.json({ received: true });
  }
  const data = paymentEventDataSchema.safeParse(event.data.data);
  if (!data.success) return NextResponse.json({ message: "Invalid payment webhook event." }, { status: 400 });

  try {
    const result = await confirmTwelveAIPayment(data.data.reference);
    if (result.status === "invalid" || result.status === "not_found") {
      return NextResponse.json({ message: "The payment could not be matched to a valid TwelveAI transaction." }, { status: 400 });
    }
    if (result.status === "pending") return NextResponse.json({ message: "TwelveAI has not confirmed the payment yet." }, { status: 503 });
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("TwelveAI webhook payment confirmation failed", error);
    return NextResponse.json({ message: "Payment confirmation is temporarily unavailable." }, { status: 503 });
  }
}
