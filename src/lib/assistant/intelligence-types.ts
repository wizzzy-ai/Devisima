export const listingFields = {
  title: "Product title",
  shortDescription: "Short description",
  description: "Detailed description",
  features: "Key features",
  tags: "Search tags",
  categoryId: "Category",
  requirements: "Technical requirements",
  seoTitle: "SEO title",
  seoDescription: "SEO description",
  changelog: "Changelog",
  documentationSummary: "Documentation summary",
} as const;

export type ListingField = keyof typeof listingFields;

export const listingLimits: Record<ListingField, number> = {
  title: 100, shortDescription: 300, description: 12000, features: 4000, tags: 1000,
  categoryId: 100, requirements: 4000, seoTitle: 70, seoDescription: 160,
  changelog: 5000, documentationSummary: 4000,
};

export type SearchSignals = { topic: string; searches: number; noResults: number }[];
export type Observations = {
  from: string;
  through: string;
  views: number;
  sales: number;
  wishlistAdds: number;
  saleToViewRatio: number | null;
  categories: { name: string; views: number }[];
  searches: SearchSignals;
};

export type PricingResult = {
  options: { price: number; net: number; explanation: string }[];
  comparables: { title: string; slug: string; price: number; currency: string }[];
  commissionRate: number;
  demand: { searches: number; noResults: number } | null;
  reason?: string;
};
