import "server-only";

import type { Prisma } from "@prisma/client";

export function sellerOrderSelect(sellerId: string) {
  return {
    id: true,
    reference: true,
    status: true,
    total: true,
    currency: true,
    createdAt: true,
    user: { select: { name: true } },
    payments: {
      where: { provider: "TWELVEAI" },
      orderBy: { createdAt: "desc" },
      take: 1,
      select: { providerReference: true, status: true, paidAt: true },
    },
    items: {
      where: { sellerId },
      select: {
        id: true,
        productName: true,
        priceAtPurchase: true,
        quantity: true,
        commissionRateBps: true,
        commissionAmount: true,
        sellerEarnings: true,
        product: { select: { images: true } },
        purchase: { select: { _count: { select: { downloads: true } } } },
      },
    },
  } satisfies Prisma.OrderSelect;
}

export type SellerOrder = Prisma.OrderGetPayload<{ select: ReturnType<typeof sellerOrderSelect> }>;

export function sellerOrderScope(sellerId: string): Prisma.OrderWhereInput {
  return { items: { some: { sellerId } } };
}

export function sellerOrderFilter(status: string): Prisma.OrderWhereInput {
  const verified = { provider: "TWELVEAI" as const, status: "SUCCESS" as const };
  const failedPayment = { provider: "TWELVEAI" as const, status: "FAILED" as const };
  switch (status) {
    case "completed":
      return { status: "PAID", payments: { some: verified } };
    case "processing":
      return { AND: [{ OR: [{ status: "PAYMENT_PROCESSING" }, { status: "PAID", payments: { none: verified } }] }, { payments: { none: failedPayment } }] };
    case "pending":
      return { status: "PENDING", payments: { none: failedPayment } };
    case "failed":
      return { OR: [{ status: { in: ["FAILED", "CANCELLED"] } }, { payments: { some: failedPayment } }] };
    default:
      return {};
  }
}

export type SellerOrderState = "completed" | "processing" | "pending" | "failed";

export function getSellerOrderState(order: Pick<SellerOrder, "status" | "payments">): SellerOrderState {
  const payment = order.payments[0];
  if (order.status === "PAID" && payment?.status === "SUCCESS") return "completed";
  if (order.status === "FAILED" || order.status === "CANCELLED" || payment?.status === "FAILED") return "failed";
  if (order.status === "PAYMENT_PROCESSING" || order.status === "PAID") return "processing";
  return "pending";
}

export function getSellerOrderItemAmounts(
  item: Pick<SellerOrder["items"][number], "priceAtPurchase" | "quantity" | "commissionRateBps" | "commissionAmount" | "sellerEarnings">,
  defaultRateBps: number,
) {
  const gross = item.priceAtPurchase * item.quantity;
  const commission = item.commissionAmount ?? Math.round(gross * (item.commissionRateBps ?? defaultRateBps) / 10_000);
  return { gross, commission, earnings: item.sellerEarnings ?? gross - commission };
}
