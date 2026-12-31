import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTagSuggestions, normalizeMarketplaceTag, normalizeProductTags, type MarketplaceTagRecord } from "./tag-suggestions";

test("normalizeMarketplaceTag trims, removes hash prefixes, and limits length", () => {
  assert.equal(normalizeMarketplaceTag("  #Admin Dashboard  "), "admin dashboard");
  assert.equal(normalizeMarketplaceTag("x".repeat(120)).length, 80);
  assert.equal(normalizeMarketplaceTag(42), "");
});

test("normalizeProductTags deduplicates case-insensitively and caps items", () => {
  assert.deepEqual(normalizeProductTags([" SaaS ", "saas", "#Booking System", "", "booking system"]), ["saas", "booking system"]);
  assert.equal(normalizeProductTags(Array.from({ length: 25 }, (_, index) => `tag ${index}`)).length, 20);
});

test("suggestions adapt to category, subtype, details, metadata, and marketplace usage", () => {
  const marketplaceTags: MarketplaceTagRecord[] = [
    { tag: "restaurant ordering", categoryId: "cat_ecom", categorySlug: "ecommerce", productType: "SAAS", subtypeKey: null, count: 14 },
    { tag: "unrelated", categoryId: "cat_other", categorySlug: "games-entertainment", productType: "TEMPLATE", subtypeKey: null, count: 99 },
  ];
  const suggestions = buildTagSuggestions({
    category: { id: "cat_ecom", slug: "ecommerce", name: "Ecommerce" },
    productType: "SAAS",
    subtypeKey: "restaurant-pos",
    subtypeLabel: "Restaurant ordering",
    selectedTags: ["saas"],
    title: "Table booking and online ordering for restaurants",
    shortDescription: "Let guests reserve tables and order from the menu.",
    description: "A restaurant SaaS with calendar availability, menu management, and payments.",
    technologies: "Next.js, Stripe, PostgreSQL",
    features: "Online ordering\nReservation calendar\nMenu management",
    marketplaceTags,
  }, 30);
  const tags = suggestions.map(({ tag }) => tag);

  assert.ok(tags.includes("ecommerce"));
  assert.ok(tags.includes("online store"));
  assert.ok(tags.includes("booking"));
  assert.ok(tags.includes("restaurant"));
  assert.ok(tags.includes("nextjs"));
  assert.ok(tags.includes("stripe"));
  assert.ok(tags.includes("postgresql"));
  assert.ok(tags.includes("restaurant ordering"));
  assert.ok(!tags.includes("unrelated"));
  assert.ok(!tags.includes("saas"));
});

test("subtype defaults are used for media marketplace categories", () => {
  const suggestions = buildTagSuggestions({
    category: { slug: "audio-video-animation", name: "Audio, Video & Animation" },
    productType: "ANIMATION",
    subtypeKey: "lottie",
    subtypeLabel: "Lottie animations",
    technologies: "After Effects, Lottie",
  });
  const tags = suggestions.map(({ tag }) => tag);

  assert.ok(tags.includes("lottie"));
  assert.ok(tags.includes("microinteraction"));
  assert.ok(tags.includes("after effects"));
});
