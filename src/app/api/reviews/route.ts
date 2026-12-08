import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { refreshProductRatingSummary } from "@/lib/reviews/ratings";

const reviewSchema = z.object({
  productId: z.string().min(1).max(64),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(3000),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Sign in to leave a review." }, { status: 401 });
  if (user.status !== "ACTIVE") return NextResponse.json({ message: "This account cannot leave reviews." }, { status: 403 });

  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose a rating and write a review of at least 10 characters." }, { status: 400 });
  }

  const limit = await checkRateLimit("productReview", user.id);
  if (!limit.allowed) {
    return NextResponse.json({ message: "You have submitted reviews too frequently. Please try again later." }, {
      status: 429,
      headers: { "Retry-After": String(limit.retryAfter) },
    });
  }

  try {
    const product = await db.product.findFirst({
      where: {
        id: parsed.data.productId,
        status: "PUBLISHED",
        adminRestrictedAt: null,
        seller: { status: "ACTIVE", role: "SELLER", sellerSuspendedAt: null },
      },
      select: { id: true, sellerId: true },
    });
    if (!product) return NextResponse.json({ message: "Product not found." }, { status: 404 });
    if (product.sellerId === user.id) {
      return NextResponse.json({ message: "You cannot review your own product." }, { status: 403 });
    }

    const purchase = await db.purchase.findFirst({
      where: {
        userId: user.id,
        productId: product.id,
        order: { status: "PAID", payments: { some: { status: "SUCCESS" } } },
      },
      select: { id: true },
    });
    if (!purchase) {
      return NextResponse.json({ message: "Only customers with a completed purchase can review this product." }, { status: 403 });
    }

    const result = await db.$transaction(async (transaction) => {
      const lockedProducts = await transaction.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "Product" WHERE "id" = ${product.id} FOR UPDATE
      `;
      if (!lockedProducts.length) return { kind: "missing" as const };

      const existing = await transaction.review.findFirst({
        where: { userId: user.id, productId: product.id },
        orderBy: { createdAt: "desc" },
        select: { id: true, isDeleted: true },
      });
      if (existing?.isDeleted) return { kind: "deleted" as const };

      const review = existing
        ? await transaction.review.update({
          where: { id: existing.id },
          data: { rating: parsed.data.rating, comment: parsed.data.comment, isVerified: true },
          select: { id: true, rating: true, comment: true, createdAt: true },
        })
        : await transaction.review.create({
          data: {
            productId: product.id,
            userId: user.id,
            rating: parsed.data.rating,
            comment: parsed.data.comment,
            isVerified: true,
          },
          select: { id: true, rating: true, comment: true, createdAt: true },
        });

      await refreshProductRatingSummary(transaction, product.id);
      return { kind: existing ? "updated" as const : "created" as const, review };
    });

    if (result.kind === "missing") return NextResponse.json({ message: "Product not found." }, { status: 404 });
    if (result.kind === "deleted") {
      return NextResponse.json({ message: "This review is unavailable and cannot be edited." }, { status: 409 });
    }

    return NextResponse.json(
      { review: result.review, message: result.kind === "created" ? "Your review has been published." : "Your review has been updated." },
      { status: result.kind === "created" ? 201 : 200 },
    );
  } catch (error) {
    console.error("Failed to save product review:", error);
    return NextResponse.json({ message: "Could not save your review. Please try again." }, { status: 500 });
  }
}
