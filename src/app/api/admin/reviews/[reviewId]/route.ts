import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { refreshProductRatingSummary } from "@/lib/reviews/ratings";

// GET - Single review details
export async function GET(request: Request, { params }: { params: Promise<{ reviewId: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ message: "Admin access required." }, { status: 403 });

  const { reviewId } = await params;

  try {
    const review = await db.review.findUnique({
      where: { id: reviewId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        product: {
          select: {
            id: true,
            title: true,
            slug: true,
            seller: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!review) {
      return NextResponse.json({ message: "Review not found." }, { status: 404 });
    }

    return NextResponse.json({ review });
  } catch (error) {
    console.error("Failed to fetch review:", error);
    return NextResponse.json({ message: "Failed to fetch review." }, { status: 500 });
  }
}

// PUT - Update review status (verify/unverify, delete/restore)
export async function PUT(request: Request, { params }: { params: Promise<{ reviewId: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ message: "Admin access required." }, { status: 403 });

  const { reviewId } = await params;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ message: "A valid review update is required." }, { status: 400 });
    }
    const { isVerified, isDeleted } = body;

    const review = await db.$transaction(async (transaction) => {
      const current = await transaction.review.findUnique({ where: { id: reviewId }, select: { productId: true } });
      if (!current) return null;
      await transaction.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${current.productId} FOR UPDATE`;
      const updated = await transaction.review.update({
        where: { id: reviewId },
        data: {
          ...(isVerified !== undefined && { isVerified }),
          ...(isDeleted !== undefined && { isDeleted }),
        },
      });
      if (isDeleted !== undefined) await refreshProductRatingSummary(transaction, current.productId);
      return updated;
    });

    if (!review) return NextResponse.json({ message: "Review not found." }, { status: 404 });
    return NextResponse.json({ review, message: "Review updated successfully." });
  } catch (error) {
    console.error("Failed to update review:", error);
    return NextResponse.json({ message: "Failed to update review." }, { status: 500 });
  }
}

// DELETE - Permanently delete review
export async function DELETE(request: Request, { params }: { params: Promise<{ reviewId: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ message: "Admin access required." }, { status: 403 });

  const { reviewId } = await params;

  try {
    const deleted = await db.$transaction(async (transaction) => {
      const current = await transaction.review.findUnique({ where: { id: reviewId }, select: { productId: true } });
      if (!current) return false;
      await transaction.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${current.productId} FOR UPDATE`;
      await transaction.review.delete({ where: { id: reviewId } });
      await refreshProductRatingSummary(transaction, current.productId);
      return true;
    });

    if (!deleted) return NextResponse.json({ message: "Review not found." }, { status: 404 });
    return NextResponse.json({ message: "Review deleted permanently." });
  } catch (error) {
    console.error("Failed to delete review:", error);
    return NextResponse.json({ message: "Failed to delete review." }, { status: 500 });
  }
}
