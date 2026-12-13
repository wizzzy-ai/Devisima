import { z } from "zod";
import { ProductType } from "@prisma/client";
import { recordMarketplaceSearch } from "@/lib/assistant/search-signals";
import { readAssistantJson } from "@/lib/assistant/request-body";
import { getCurrentUser } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { getMarketplaceProducts } from "@/lib/marketplace/queries";
import { checkRateLimit } from "@/lib/security/rate-limit";

const input = z.object({
  search: z.string().trim().min(1).max(160),
  category: z.string().max(100).optional(),
  productType: z.enum(ProductType).optional(),
  minPrice: z.number().int().nonnegative().max(100_000_000).optional(),
  maxPrice: z.number().int().nonnegative().max(100_000_000).optional(),
  minRating: z.number().int().min(0).max(5).optional(),
});

export async function POST(request: Request) {
  const parsed = input.safeParse(await readAssistantJson(request, 2048));
  if (!parsed.success) return Response.json({ tracked: false }, { status: 400 });
  try {
    const user = await getCurrentUser();
    if (user && (user.role !== "USER" || user.status !== "ACTIVE" || user.isSellerSuspended)) return new Response(null, { status: 204 });
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!(await checkRateLimit("marketplaceSearch", user?.id ?? ip)).allowed) return new Response(null, { status: 429 });
    const [category, results] = await Promise.all([
      parsed.data.category ? db.category.findFirst({ where: { slug: parsed.data.category, isActive: true }, select: { slug: true } }) : null,
      getMarketplaceProducts({ ...parsed.data, limit: 1 }),
    ]);
    await recordMarketplaceSearch({ source: "marketplace", query: parsed.data.search, category: category?.slug, noResults: results.total === 0 });
    return new Response(null, { status: 204 });
  } catch {
    console.error("Marketplace search telemetry failed");
    return new Response(null, { status: 503 });
  }
}
