import { db } from "@/lib/db/prisma";

export function findDuplicateProductTitle({
  sellerId,
  title,
  excludeProductId,
}: {
  sellerId: string;
  title: string;
  excludeProductId?: string;
}) {
  return db.product.findFirst({
    where: {
      sellerId,
      title: { equals: title, mode: "insensitive" },
      status: { not: "ARCHIVED" },
      ...(excludeProductId ? { id: { not: excludeProductId } } : {}),
    },
    select: { id: true, title: true },
  });
}
