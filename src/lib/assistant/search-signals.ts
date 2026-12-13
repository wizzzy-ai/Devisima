import "server-only";
import { db } from "@/lib/db/prisma";
import type { SearchSignals } from "./intelligence-types";

const trackedTopics = ["Next.js", "React", "Vue", "Angular", "Svelte", "Flutter", "Laravel", "Django", "WordPress", "Python", "JavaScript", "TypeScript", "PHP", "Node.js", "PostgreSQL", "MongoDB", "Tailwind", "Shopify", "Stripe"] as const;
const minimumSearches = 5;

export async function recordMarketplaceSearch(input: {
  source: "marketplace" | "ai"; query: string; category?: string | null; noResults: boolean;
}) {
  const topics = trackedTopics.filter((topic) => {
    const name = topic.replaceAll(".", "\\.");
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${name}(?=$|[^\\p{L}\\p{N}])`, "iu").test(input.query);
  }).map((topic) => `technology:${topic}`);
  const keys = ["all", ...topics, ...(input.category ? [`category:${input.category}`] : [])];
  const day = new Date(new Date().toISOString().slice(0, 10));
  await db.$transaction(keys.map((topic) => db.marketplaceSearchDaily.upsert({
    where: { day_source_topic: { day, source: input.source, topic } },
    create: { day, source: input.source, topic, searches: 1, noResults: Number(input.noResults) },
    update: { searches: { increment: 1 }, noResults: { increment: Number(input.noResults) } },
  })));
}

export async function readSearchSignals(start: Date, end: Date, category?: string): Promise<SearchSignals> {
  const rows = await db.marketplaceSearchDaily.groupBy({
    by: ["topic"],
    where: { day: { gte: start, lt: end }, ...(category && { topic: `category:${category}` }) },
    _sum: { searches: true, noResults: true },
    orderBy: { _sum: { searches: "desc" } },
  });
  const categories = await db.category.findMany({ where: { isActive: true }, select: { slug: true, name: true } });
  const names = new Map(categories.map(({ slug, name }) => [`category:${slug}`, name]));
  return rows.flatMap(({ topic, _sum }) => {
    const searches = _sum.searches ?? 0;
    const label = topic === "all" ? "All tracked searches" : names.get(topic) ?? (topic.startsWith("technology:") ? topic.slice(11) : null);
    return label && searches >= minimumSearches ? [{ topic: label, searches, noResults: _sum.noResults ?? 0 }] : [];
  }).slice(0, 12);
}
