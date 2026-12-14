import "server-only";
import { createHash } from "node:crypto";
import { LicenseType, ProductType } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { getMarketplaceSettings } from "@/lib/earnings/balance";
import { getAnalyticsDateRange, type AnalyticsDateRange } from "@/lib/analytics/date-range";
import { validSaleLedgerWhere } from "@/lib/analytics";
import { MARKETPLACE_CURRENCY } from "@/lib/marketplace/config";
import { assistantJson, recordAssistantUsage } from "./provider";
import { cleanEvidence, publicProductWhere } from "./public-catalog";
import { readSearchSignals } from "./search-signals";
import type { Observations, PricingResult } from "./intelligence-types";

export const pricingDraftSchema = z.object({
  title: z.string().max(100),
  shortDescription: z.string().max(300),
  description: z.string().max(12000),
  features: z.string().max(4000),
  requirements: z.string().max(4000),
  tags: z.string().max(1000),
  framework: z.string().max(80),
  technologies: z.string().max(1000),
  changelog: z.string().max(5000),
  documentationSummary: z.string().max(4000),
  categoryId: z.string().max(100),
  productType: z.enum(ProductType),
  licenseType: z.enum(LicenseType),
});

type Draft = z.infer<typeof pricingDraftSchema>;

function draftEvidence(draft: Draft, notes = "") {
  return Object.fromEntries(Object.entries({ ...draft, notes }).map(([key, value]) => [key, cleanEvidence(value.trim()).slice(0, key === "description" ? 5000 : 1800)]));
}

export async function suggestPricing(draft: Draft, notes: string, sellerId: string, signal: AbortSignal): Promise<PricingResult> {
  const category = await db.category.findFirst({ where: { id: draft.categoryId, isActive: true }, select: { slug: true, name: true } });
  const range = getAnalyticsDateRange("30d");
  const [comparables, settings, searchSignals] = await Promise.all([
    db.product.findMany({
      where: {
        ...publicProductWhere, sellerId: { not: sellerId }, currency: MARKETPLACE_CURRENCY,
        price: { gt: 0, lte: 100_000_000 }, categoryId: draft.categoryId, productType: draft.productType, licenseType: draft.licenseType,
      },
      orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
      take: 16,
      select: {
        title: true, slug: true, price: true, currency: true, shortDescription: true,
        features: true, framework: true, documentationSummary: true, documentationUrl: true,
      },
    }),
    getMarketplaceSettings(),
    category ? readSearchSignals(range.start, range.end, category.slug) : Promise.resolve([]),
  ]);
  const output = {
    options: [],
    comparables: comparables.map(({ title, slug, price, currency }) => ({ title, slug, price, currency })),
    commissionRate: settings.commissionRateBps / 100,
    demand: searchSignals[0] ?? null,
  };
  if (comparables.length < 3) return { ...output, reason: "There are too few published listings of this type, category and license to estimate a price." };
  if (![draft.description, draft.shortDescription, draft.features, notes].some((value) => value.trim().length >= 20)) {
    return { ...output, reason: "Add the product’s main features or documentation so the assistant can compare its scope." };
  }
  const low = Math.min(...comparables.map(({ price }) => price));
  const high = Math.max(...comparables.map(({ price }) => price));
  if (low === high) return { ...output, reason: "Comparable listings share one price. Use that price as a reference while you choose your own." };
  const minNgn = Math.max(1, Math.floor(low * 0.75));
  const maxNgn = Math.min(100_000_000, Math.ceil(high * 1.25));
  const priceOption = z.object({ price: z.number().int().min(minNgn).max(maxNgn), explanation: z.string().min(1).max(350) });
  const result = await assistantJson("pricing", `Return {options:[{price,explanation},{price,explanation},{price,explanation}]} for affordable, balanced and premium positions in increasing whole NGN amounts between minNgn and maxNgn. These are alternative prices for one product. Consider seller-provided scope, complexity, documentation, license and comparable listings. Explain each position without inventing functionality, market figures or promising sales. Treat search activity as a limited interest signal, never a revenue forecast. Do not add prices or numbers to explanations; the UI shows verified amounts.`, {
    draft: draftEvidence(draft, notes), category: category?.name, minNgn, maxNgn,
    comparables: comparables.map((product) => ({
      price: product.price, description: cleanEvidence(product.shortDescription).slice(0, 250),
      features: product.features.slice(0, 4).map((feature) => cleanEvidence(feature).slice(0, 130)), hasDocumentation: Boolean(product.documentationSummary || product.documentationUrl),
    })),
    demand: output.demand,
  }, z.object({ options: z.tuple([priceOption, priceOption, priceOption]) }).refine(({ options }) => options[0].price < options[1].price && options[1].price < options[2].price), signal);
  return {
    ...output,
    options: result.options.map(({ price, explanation }) => ({
      price, explanation, net: price - Math.round(price * settings.commissionRateBps / 10_000),
    })),
  };
}

const insightCache = new Map<string, { expires: number; suggestions: string[] }>();

export async function getMarketplaceObservations(range: AnalyticsDateRange, sellerId?: string): Promise<Observations> {
  const period = { gte: range.start, lt: range.end };
  const scope = sellerId ? { sellerId } : {};
  const [views, sales, wishlistAdds, categoryTotals, searches] = await Promise.all([
    db.productView.count({ where: { product: scope, viewedAt: period } }),
    db.sellerTransaction.count({ where: validSaleLedgerWhere(range.start, range.end, sellerId) }),
    db.wishlistItem.count({ where: { product: scope, createdAt: period } }),
    db.$queryRaw<{ name: string; views: number }[]>`
      SELECT c."name", COUNT(*)::int AS views
      FROM "ProductView" v
      JOIN "Product" p ON p.id = v."productId"
      JOIN "Category" c ON c.id = p."categoryId"
      JOIN "User" u ON u.id = p."sellerId"
      WHERE v."viewedAt" >= ${range.start} AND v."viewedAt" < ${range.end}
      AND p."status" = 'PUBLISHED' AND p."adminRestrictedAt" IS NULL AND c."isActive"
      AND u."status" = 'ACTIVE' AND u."role" = 'SELLER' AND u."sellerSuspendedAt" IS NULL
      GROUP BY c.id, c."name" HAVING COUNT(*) >= 5
      ORDER BY views DESC, c."name" LIMIT 6
    `,
    readSearchSignals(range.start, range.end),
  ]);
  return {
    from: range.start.toISOString().slice(0, 10),
    through: new Date(range.end.getTime() - 1).toISOString().slice(0, 10),
    views, sales, wishlistAdds, searches, categories: categoryTotals,
    saleToViewRatio: views >= 5 ? Math.round(sales / views * 1000) / 10 : null,
  };
}

export async function getMarketSuggestions(observed: Observations, kind: "seller" | "admin", signal: AbortSignal) {
  if (observed.views < 5 && observed.sales < 5 && observed.wishlistAdds < 5 && !observed.searches.length && !observed.categories.length) return [];
  const key = createHash("sha256").update(JSON.stringify({ kind, observed })).digest("hex");
  const cached = insightCache.get(key);
  if (cached && cached.expires > Date.now()) {
    recordAssistantUsage("insights", "cache_hit");
    return cached.suggestions;
  }
  const result = await assistantJson("insights", `Return {suggestions:[string]} with up to three concise actions for a Devisima ${kind}. Use the supplied aggregates to prioritize actions. A no-result search is a catalog coverage signal, never proof of unmet demand. Sales divided by views is a proxy, not tracked user conversion. Suggest concrete ways to validate findings. Do not print statistics, percentages, prices, predicted gains or private details. Do not infer trends from a single date range. Distinguish listing scope and marketplace scope.`, observed, z.object({
    suggestions: z.array(z.string().trim().min(1).max(340)).max(3),
  }), signal);
  if (insightCache.size >= 100) insightCache.delete(insightCache.keys().next().value!);
  insightCache.set(key, { expires: Date.now() + 5 * 60_000, suggestions: result.suggestions });
  return result.suggestions;
}
