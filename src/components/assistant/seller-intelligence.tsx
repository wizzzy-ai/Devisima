"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LocalizedPrice, useCurrency } from "@/components/currency/CurrencyProvider";
import { listingFields, listingLimits, type ListingField, type Observations, type PricingResult } from "@/lib/assistant/intelligence-types";
import type { draftEvidenceSchema } from "@/lib/assistant/seller-intelligence";
import type { z } from "zod";
import { IntelligenceButton, IntelligencePanel, IntelligenceStatus, intelligenceInput, useIntelligenceRequest } from "./intelligence-ui";

type Draft = z.infer<typeof draftEvidenceSchema>;
type Category = { id: string; name: string };

function listingEvidence(draft: Draft): Draft {
  const { title, shortDescription, description, features, requirements, tags, framework, technologies, changelog,
    documentationSummary, categoryId, productType, licenseType, seoTitle, seoDescription } = draft;
  return { title, shortDescription, description, features, requirements, tags, framework, technologies, changelog,
    documentationSummary, categoryId, productType, licenseType, seoTitle, seoDescription };
}

export function ListingAssistant({ draft, categories, disabled, apply }: {
  draft: Draft; categories: Category[]; disabled: boolean; apply: (field: ListingField, value: string) => void;
}) {
  const [field, setField] = useState<ListingField>("title");
  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [applied, setApplied] = useState("");
  const request = useIntelligenceRequest<{ value: string | null; note: string }>();

  async function generate() {
    setApplied("");
    const result = await request.run({ feature: "listing", field, notes, draft: listingEvidence(draft) });
    if (result) setPreview(result.value);
  }

  return <IntelligencePanel title="AI Listing Assistant">
    <p className="text-sm text-muted-foreground">Draft a field from your listing and product notes. Review every suggestion before adding it to the form.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="space-y-2 text-sm font-medium"><span>Listing field</span>
        <select className={intelligenceInput} value={field} disabled={request.pending} onChange={(event) => {
          setField(event.target.value as ListingField); setPreview(null); setApplied(""); request.clear();
        }}>
          {Object.entries(listingFields).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      <label className="space-y-2 text-sm font-medium"><span>Product notes or documentation excerpt</span>
        <textarea className={intelligenceInput} value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} maxLength={3000} placeholder="Add verified features, requirements, or release changes. Leave out secrets and private code." />
      </label>
    </div>
    <IntelligenceButton pending={request.pending} disabled={disabled} onClick={() => void generate()}>{request.data ? "Regenerate suggestion" : "Generate suggestion"}</IntelligenceButton>
    <IntelligenceStatus pending={request.pending} error={request.error} />
    {request.data?.note && <p role="status" className="text-sm text-muted-foreground">{request.data.note}</p>}
    {preview !== null && <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
      <label className="block space-y-2 text-sm font-semibold"><span>Editable preview · {listingFields[field]}</span>
        {field === "categoryId"
          ? <select className={intelligenceInput} value={preview} onChange={(event) => setPreview(event.target.value)}>{categories.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}</select>
          : <textarea className={intelligenceInput} maxLength={listingLimits[field]} rows={field === "description" ? 7 : 3} value={preview} onChange={(event) => setPreview(event.target.value)} />}
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={!preview.trim() || request.pending || disabled} onClick={() => { apply(field, preview.trim()); setPreview(null); request.clear(); setApplied(`${listingFields[field]} added to the form.`); }}>Approve and apply</Button>
        <Button type="button" variant="outline" onClick={() => { setPreview(null); request.clear(); }} disabled={request.pending}>Discard</Button>
      </div>
    </div>}
    {applied && <p role="status" className="text-sm font-medium text-primary">{applied}</p>}
  </IntelligencePanel>;
}

const pricingTiers = ["Affordable", "Balanced", "Premium"];

export function PricingAssistant({ draft, disabled, apply }: { draft: Draft; disabled: boolean; apply: (price: number) => void }) {
  const { country } = useCurrency();
  const [notes, setNotes] = useState("");
  const [applied, setApplied] = useState(false);
  const request = useIntelligenceRequest<PricingResult>();
  return <IntelligencePanel title="AI Pricing Assistant">
    <label className="block space-y-2 text-sm font-medium"><span>Pricing context (optional)</span>
      <textarea className={intelligenceInput} value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} maxLength={3000} placeholder="Describe complexity, documentation, or what's included in the license." />
    </label>
    <IntelligenceButton pending={request.pending} disabled={disabled} onClick={() => {
      setApplied(false);
      void request.run({ feature: "pricing", draft: listingEvidence(draft), notes });
    }}>{request.data ? "Refresh pricing suggestions" : "Suggest prices"}</IntelligenceButton>
    <IntelligenceStatus pending={request.pending} error={request.error} />
    {applied && <p role="status" className="text-sm text-primary">Price applied. You can edit it in the pricing field before saving.</p>}
    {request.data && <div className="space-y-3" aria-live="polite">
      {request.data.reason && <p className="text-sm text-muted-foreground">{request.data.reason}</p>}
      {request.data.options.length > 0 && <>
        <p className="text-sm text-muted-foreground">Estimates deduct the current {request.data.commissionRate}% Devisima commission. Payout, exchange and other variable fees depend on the provider and account. {country.currency !== "NGN" && "Local amounts are estimates. Listing prices are saved in NGN."}</p>
        <div className="grid gap-3 lg:grid-cols-3">{request.data.options.map((option, index) => <article key={pricingTiers[index]} className="space-y-2 rounded-xl border border-border bg-muted/20 p-4">
          <h3 className="font-semibold">{pricingTiers[index]}</h3>
          <LocalizedPrice amount={option.price} className="block text-lg font-bold text-primary" />
          <p className="text-sm font-medium">Estimated earnings <LocalizedPrice amount={option.net} /></p>
          <p className="text-sm leading-6 text-muted-foreground">{option.explanation}</p>
          <Button type="button" variant="outline" disabled={disabled || request.pending} onClick={() => { apply(option.price); setApplied(true); }}>Use price</Button>
        </article>)}</div>
      </>}
      {request.data.comparables.length > 0 && <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-primary">Comparable approved listings ({request.data.comparables.length})</summary>
        <ul className="mt-2 space-y-1">{request.data.comparables.map(({ title, slug, price, currency }) => <li key={slug}><Link className="underline" href={`/products/${slug}`}>{title}</Link>{" · "}<LocalizedPrice amount={price} currency={currency} /></li>)}</ul>
      </details>}
      <p className="text-sm text-muted-foreground">{request.data.demand ? `Category interest over the last 30 days: ${request.data.demand.searches} tracked searches, including ${request.data.demand.noResults} with no matches.` : "There is insufficient tracked search activity for this category."}</p>
      <Button type="button" variant="ghost" disabled={request.pending} onClick={request.clear}>Dismiss suggestions</Button>
    </div>}
  </IntelligencePanel>;
}

export function MarketIntelligence({ kind, period, start, end }: {
  kind: "seller" | "admin"; period: string; start: string; end: string;
}) {
  const request = useIntelligenceRequest<{ observed: Observations; suggestions?: string[] }>();
  const observed = request.data?.observed;
  return <div className="mt-6"><IntelligencePanel title="AI Market Insights">
    <p className="text-sm text-muted-foreground">{kind === "seller" ? "Explore your store activity alongside aggregated marketplace demand signals." : "Explore marketplace activity and identify catalog gaps."}</p>
    {!observed && <IntelligenceButton pending={request.pending} onClick={() => void request.run({ feature: "insights", kind, period, start, end })}>Load observed data</IntelligenceButton>}
    <IntelligenceStatus pending={request.pending} error={request.error} />
    {observed && <div className="space-y-3">
      <h3 className="font-semibold">Observed marketplace data</h3>
      <p className="text-sm text-muted-foreground">{observed.from} through {observed.through} (UTC)</p>
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {[
          ["Product views", observed.views.toLocaleString()],
          ["Confirmed sale entries", observed.sales.toLocaleString()],
          ["Wishlist adds still saved", observed.wishlistAdds.toLocaleString()],
          ["Sales per 100 views", observed.saleToViewRatio === null ? "Insufficient data" : observed.saleToViewRatio.toLocaleString()],
        ].map(([label, value]) => <div key={label} className="rounded-xl bg-muted/40 p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-lg font-semibold">{value}</dd></div>)}
      </dl>
      <p className="text-xs text-muted-foreground">The sales-to-views ratio uses aggregate totals. It does not track whether a particular viewer purchased.</p>
      <div className="grid gap-4 text-sm lg:grid-cols-2">
        <div><h4 className="font-semibold">Marketplace categories by recorded views</h4>
          {observed.categories.length ? <ul className="mt-2 space-y-1">{observed.categories.map((row) => <li key={row.name}>{row.name} · {row.views.toLocaleString()} views</li>)}</ul> : <p className="mt-2 text-muted-foreground">Insufficient category activity in this period.</p>}
        </div>
        <div><h4 className="font-semibold">Marketplace searches and coverage</h4>
          {observed.searches.length ? <ul className="mt-2 space-y-1">{observed.searches.map((row) => <li key={row.topic}>{row.topic} · {row.searches.toLocaleString()} searches · {row.noResults.toLocaleString()} with no matches</li>)}</ul> : <p className="mt-2 text-muted-foreground">Insufficient search data. Search tracking begins after this feature is deployed.</p>}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Searches are aggregated from opted-in activity and can appear in multiple topics. No-result searches can reveal gaps in catalog coverage.</p>
      <div className="space-y-2 border-t border-border pt-4">
        <h3 className="font-semibold">AI-generated suggestions</h3>
        <IntelligenceButton pending={request.pending} onClick={() => void request.run({ feature: "insights", kind, period, start, end, generate: true })}>Generate recommendations</IntelligenceButton>
        {request.data?.suggestions && <div className="text-sm" aria-live="polite">{request.data.suggestions.length
          ? <ul className="list-disc space-y-1 pl-5">{request.data.suggestions.map((suggestion, index) => <li key={index}>{suggestion}</li>)}</ul>
          : <p className="text-muted-foreground">There is insufficient activity to generate evidence-based recommendations for this period.</p>}</div>}
      </div>
    </div>}
  </IntelligencePanel></div>;
}
