import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { getAnalyticsDateRange } from "@/lib/analytics/date-range";
import { answerCompatibility } from "@/lib/assistant/compatibility";
import { listingFields } from "@/lib/assistant/intelligence-types";
import { AssistantError } from "@/lib/assistant/provider";
import { discoverProducts, publicProductWhere } from "@/lib/assistant/public-catalog";
import { readAssistantJson } from "@/lib/assistant/request-body";
import { recordMarketplaceSearch } from "@/lib/assistant/search-signals";
import { draftEvidenceSchema, getMarketplaceObservations, getMarketSuggestions, suggestListing, suggestPricing } from "@/lib/assistant/seller-intelligence";
import { resolveCurrencyContext } from "@/lib/currency/server";
import { checkRateLimit } from "@/lib/security/rate-limit";

const question = z.string().trim().min(2).max(1200);
const history = z.array(question).max(3).default([]);
const notes = z.string().trim().max(3000).default("");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const inputSchema = z.discriminatedUnion("feature", [
  z.object({ feature: z.literal("discovery"), query: question, history, personalize: z.boolean().default(false), trackSearch: z.boolean().default(false) }),
  z.object({ feature: z.literal("compatibility"), slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,179}$/), question, history }),
  z.object({ feature: z.literal("listing"), field: z.enum(Object.keys(listingFields) as [keyof typeof listingFields]), draft: draftEvidenceSchema, notes }),
  z.object({ feature: z.literal("pricing"), draft: draftEvidenceSchema, notes }),
  z.object({ feature: z.literal("insights"), kind: z.enum(["seller", "admin"]), period: z.string().max(8), start: day, end: day, generate: z.boolean().default(false) }),
]);

function json(data: unknown, status = 200, headers?: Record<string, string>) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", ...headers } });
}

export async function POST(request: Request) {
  const parsed = inputSchema.safeParse(await readAssistantJson(request, 64_000));
  if (!parsed.success) return json({ message: "Check the request and shorten any long text before trying again." }, 400);
  const input = parsed.data;
  try {
    const user = await getCurrentUser();
    if (user && user.status !== "ACTIVE") return json({ message: "This account cannot use marketplace AI." }, 403);
    const requiredRole = input.feature === "insights" ? (input.kind === "admin" ? "ADMIN" : "SELLER")
      : input.feature === "listing" || input.feature === "pricing" ? "SELLER" : null;
    if (requiredRole && !user) return json({ message: "Sign in to use this feature." }, 401);
    if (requiredRole && user?.role !== requiredRole) return json({ message: "Your account cannot use this feature." }, 403);

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const [ipLimit, actorLimit] = await Promise.all([
      checkRateLimit("assistantChatIp", ip),
      user ? checkRateLimit("assistantIntelligence", user.id) : checkRateLimit("assistantGuest", ip),
    ]);
    if (!ipLimit.allowed || !actorLimit.allowed) {
      return json({ message: "You have reached the assistant request limit. Try again later." }, 429, { "Retry-After": String(Math.max(ipLimit.retryAfter, actorLimit.retryAfter)) });
    }
    const signal = request.signal;
    switch (input.feature) {
      case "discovery": {
        const [currencyContext, savedItems] = await Promise.all([
          resolveCurrencyContext(),
          user && input.personalize ? db.wishlistItem.findMany({
            where: { userId: user.id, product: publicProductWhere }, orderBy: { createdAt: "desc" },
            take: 12, select: { product: { select: { categoryId: true } } },
          }) : [],
        ]);
        const result = await discoverProducts({
          query: input.query, history: input.history, signal,
          preferredCurrency: currencyContext.country.currency,
          ratesFromNgn: currencyContext.ratesFromNgn,
          interests: [...new Set(savedItems.map(({ product }) => product.categoryId))],
        });
        if (input.trackSearch && result.searched && user?.role !== "SELLER" && user?.role !== "ADMIN") {
          await recordMarketplaceSearch({
            source: "ai", query: input.query, category: result.category, noResults: !result.products.length,
          }).catch(() => console.error("Marketplace AI search telemetry failed"));
        }
        return json(result);
      }
      case "compatibility":
        return json(await answerCompatibility(input.slug, input.question, input.history, signal));
      case "listing":
        return json(await suggestListing(input.draft, input.field, input.notes, signal));
      case "pricing":
        return json(await suggestPricing(input.draft, input.notes, user!.id, signal));
      case "insights": {
        const range = getAnalyticsDateRange(input.period, input.start, input.end);
        const observed = await getMarketplaceObservations(range, input.kind === "seller" ? user!.id : undefined);
        if (!input.generate) return json({ observed });
        return json({ observed, suggestions: await getMarketSuggestions(observed, input.kind, signal) });
      }
    }
  } catch (error) {
    if (error instanceof AssistantError) return json({ message: error.message }, error.status);
    console.error("Marketplace intelligence request failed", input.feature, error instanceof Error ? error.name : "Unknown error");
    return json({ message: "Could not load marketplace intelligence. Please try again." }, 503);
  }
}
