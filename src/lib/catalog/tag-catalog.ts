import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db/prisma";
import type { MarketplaceTagRecord } from "./tag-suggestions";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
const DATABASE_READY = /^(?:postgres(?:ql)?|prisma(?:\+postgres)?):\/\//i.test(DATABASE_URL);

export async function getMarketplaceTagCatalog(options: {
  categoryId?: string;
  categorySlug?: string;
  productType?: string;
  subtypeKey?: string;
  limit?: number;
} = {}): Promise<MarketplaceTagRecord[]> {
  if (!DATABASE_READY) return [];
  const limit = Math.max(1, Math.min(options.limit ?? 1200, 5000));
  const conditions = [
    Prisma.sql`p."status" = 'PUBLISHED'`,
    Prisma.sql`p."adminRestrictedAt" IS NULL`,
    Prisma.sql`u."status" = 'ACTIVE'`,
    Prisma.sql`u."role" = 'SELLER'`,
    Prisma.sql`u."sellerSuspendedAt" IS NULL`,
  ];
  if (options.categoryId) conditions.push(Prisma.sql`p."categoryId" = ${options.categoryId}`);
  if (options.categorySlug) conditions.push(Prisma.sql`c."slug" = ${options.categorySlug}`);
  if (options.productType) conditions.push(Prisma.sql`p."productType"::text = ${options.productType}`);
  if (options.subtypeKey) {
    conditions.push(Prisma.sql`COALESCE(st."key", p."attributes"->>'mediaKind') = ${options.subtypeKey}`);
  }

  const rows = await db.$queryRaw<MarketplaceTagRecord[]>`
    SELECT
      ranked.tag,
      ranked."categoryId",
      ranked."categorySlug",
      ranked."productType",
      ranked."subtypeKey",
      ranked.count
    FROM (
      SELECT
        lower(trim(t.tag)) AS tag,
        p."categoryId",
        c."slug" AS "categorySlug",
        p."productType"::text AS "productType",
        COALESCE(st."key", p."attributes"->>'mediaKind') AS "subtypeKey",
        COUNT(*)::int AS count
      FROM "Product" p
      JOIN "User" u ON u."id" = p."sellerId"
      JOIN "Category" c ON c."id" = p."categoryId"
      LEFT JOIN "ProductSubtype" st ON st."id" = p."subtypeId"
      CROSS JOIN LATERAL unnest(p."tags") AS t(tag)
      WHERE ${Prisma.join(conditions, " AND ")}
      GROUP BY 1, 2, 3, 4, 5
    ) ranked
    WHERE ranked.tag <> ''
    ORDER BY ranked.count DESC, ranked.tag ASC
    LIMIT ${limit}
  `;
  return rows.map((row) => ({ ...row, count: Number(row.count) || 0 }));
}
