"use client";

import { useState } from "react";
import { LocalizedPrice } from "@/components/currency/CurrencyProvider";
import { PricingAssistant, MarketIntelligence } from "./seller-intelligence";
import type { AssistantRole, WorkspaceFeaturePanel } from "./AssistantWorkspace";
import type { pricingDraftSchema } from "@/lib/assistant/seller-intelligence";
import type { z } from "zod";

type PricingDraft = z.infer<typeof pricingDraftSchema>;
type Category = { id: string; name: string };

const productTypes = [
  "STARTER_PROJECT",
  "UI_COMPONENT",
  "TEMPLATE",
  "COMPLETE_APPLICATION",
  "BUSINESS_SYSTEM",
  "SAAS",
  "API",
  "PLUGIN",
] as const satisfies readonly PricingDraft["productType"][];

const licenseTypes = ["PERSONAL", "COMMERCIAL", "EXTENDED"] as const satisfies readonly PricingDraft["licenseType"][];

function PricingContextForm({ categories }: { categories: Category[] }) {
  const [draft, setDraft] = useState<PricingDraft>(() => ({
    title: "",
    shortDescription: "",
    description: "",
    features: "",
    requirements: "",
    tags: "",
    framework: "",
    technologies: "",
    changelog: "",
    documentationSummary: "",
    categoryId: categories[0]?.id ?? "",
    productType: "TEMPLATE",
    licenseType: "PERSONAL",
  }));
  const [price, setPrice] = useState<number | "">("");
  const fieldClass = "mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition focus:border-[#0D9488] focus:ring-4 focus:ring-[#0D9488]/10";

  if (!categories.length) {
    return <p className="rounded-xl border border-border bg-muted/30 p-4 text-sm leading-6 text-muted-foreground" role="status">
      Pricing suggestions need an active product category. No active categories are available right now.
    </p>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">AI Pricing Assistant</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Suggestions use approved marketplace comparisons and tracked demand where available. Add accurate product details; no listing is created or saved here.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Product title
          <input
            className={fieldClass}
            value={draft.title}
            maxLength={100}
            onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
            placeholder="e.g. Appointment booking starter kit"
          />
        </label>
        <label className="text-sm font-medium">
          Category
          <select
            className={fieldClass}
            value={draft.categoryId}
            onChange={(event) => setDraft((current) => ({ ...current, categoryId: event.target.value }))}
          >
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">
          Product type
          <select
            className={fieldClass}
            value={draft.productType}
            onChange={(event) => setDraft((current) => ({ ...current, productType: event.target.value as PricingDraft["productType"] }))}
          >
            {productTypes.map((productType) => <option key={productType} value={productType}>{productType.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">
          License type
          <select
            className={fieldClass}
            value={draft.licenseType}
            onChange={(event) => setDraft((current) => ({ ...current, licenseType: event.target.value as PricingDraft["licenseType"] }))}
          >
            {licenseTypes.map((licenseType) => <option key={licenseType} value={licenseType}>{licenseType.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Product description
          <textarea
            className={`${fieldClass} min-h-24 resize-y`}
            value={draft.description}
            maxLength={12000}
            onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
            placeholder="Describe what the product does and who it is for."
          />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Included features
          <textarea
            className={`${fieldClass} min-h-20 resize-y`}
            value={draft.features}
            maxLength={4000}
            onChange={(event) => setDraft((current) => ({ ...current, features: event.target.value }))}
            placeholder="List the main features or deliverables."
          />
        </label>
        <label className="text-sm font-medium">
          Price to use (NGN)
          <input
            className={fieldClass}
            type="number"
            min={0}
            max={100_000_000}
            step={1}
            value={price}
            onChange={(event) => setPrice(event.target.value === "" ? "" : Number(event.target.value))}
            placeholder="Optional"
          />
        </label>
        {price !== "" && <p className="self-end pb-2 text-sm text-muted-foreground">Selected suggestion: <LocalizedPrice amount={price} currency="NGN" /></p>}
      </div>
      <PricingAssistant
        draft={draft}
        disabled={!draft.title.trim() || !draft.categoryId}
        apply={setPrice}
      />
    </div>
  );
}

export function AssistantFeaturePanel({
  feature,
  role,
  categories,
  insightStart,
  insightEnd,
}: {
  feature: WorkspaceFeaturePanel;
  role: AssistantRole;
  categories: Category[];
  insightStart: string;
  insightEnd: string;
}) {
  if (feature === "pricing" && role === "SELLER") {
    return <PricingContextForm categories={categories} />;
  }

  if (feature === "insights" && (role === "SELLER" || role === "ADMIN")) {
    return <MarketIntelligence
      kind={role === "ADMIN" ? "admin" : "seller"}
      period="30d"
      start={insightStart}
      end={insightEnd}
    />;
  }

  return null;
}
