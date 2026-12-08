import { Prisma } from "@prisma/client";

export async function refreshProductRatingSummary(transaction: Prisma.TransactionClient, productId: string) {
  const aggregate = await transaction.review.aggregate({
    where: { productId, isDeleted: false },
    _avg: { rating: true },
    _count: { _all: true },
  });
  await transaction.product.update({
    where: { id: productId },
    data: {
      averageRating: aggregate._avg.rating ?? 0,
      reviewCount: aggregate._count._all,
    },
  });
}
