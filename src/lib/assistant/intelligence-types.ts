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
