"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Package, Scale, X } from "lucide-react";
import { LocalizedPrice } from "@/components/currency/CurrencyProvider";
import { WebsitePreview } from "@/components/marketplace/website-preview";
import { CardAudioPlay, CardPlayBadge } from "@/components/marketplace/card-preview-media";
import type { AssistantProductCard } from "@/lib/assistant/public-catalog";
import { IntelligenceButton, IntelligencePanel, IntelligenceStatus, intelligenceInput, useIntelligenceRequest } from "./intelligence-ui";

function formatListingLabel(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function AssistantProductCards({ products }: { products: AssistantProductCard[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMessage, setSelectionMessage] = useState("");
  const selectedProducts = products.filter((product) => selectedIds.includes(product.id));
  const comparisonRows: { label: string; value: (product: AssistantProductCard) => ReactNode }[] = [
    { label: "Category", value: (product) => product.category || "Not listed" },
    { label: "Type", value: (product) => formatListingLabel(product.productType) || "Not listed" },
    { label: "Subtype", value: (product) => product.subtype || "Not listed" },
    { label: "License", value: (product) => formatListingLabel(product.licenseType) || "Not listed" },
    {
      label: "Technology",
      value: (product) => {
        const technologies = [...new Set([product.framework, ...product.technologies].filter((value): value is string => Boolean(value)))];
        return technologies.length
          ? <div className="flex flex-wrap gap-1.5">{technologies.map((technology) => <span key={technology} className="rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground">{technology}</span>)}</div>
          : "Not listed";
      },
    },
    { label: "Features", value: (product) => product.features.length ? product.features.join(" · ") : "Not listed" },
  ];

  function toggleComparison(productId: string) {
    if (selectedIds.includes(productId)) {
      setSelectedIds(selectedIds.filter((id) => id !== productId));
      setSelectionMessage("");
      return;
    }
    if (selectedIds.length >= 3) {
      setSelectionMessage("Compare up to three listings at a time.");
      return;
    }
    setSelectedIds([...selectedIds, productId]);
    setSelectionMessage("");
  }

  return <div className="space-y-4">
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3">
      {products.map((product) => {
        const selected = selectedIds.includes(product.id);
        const mediaAsset = product.previewAssets?.find((asset) =>
          product.previewKind === "AUDIO" ? asset.mimeType.startsWith("audio/")
          : asset.mimeType.startsWith("video/") || asset.mimeType === "application/json",
        );
        const useMediaPreview = Boolean(mediaAsset) && ["AUDIO", "VIDEO", "ANIMATION"].includes(product.previewKind);
        return <article key={product.id} className="overflow-hidden rounded-xl border border-border bg-background">
          {useMediaPreview ? (
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
              {product.image
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={product.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />
                : <div className="grid h-full place-items-center text-primary"><Package className="size-8" aria-hidden="true" /></div>}
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
              {product.previewKind === "AUDIO" && mediaAsset?.mimeType.startsWith("audio/")
                ? <CardAudioPlay assetId={mediaAsset.id} title={product.title} />
                : <CardPlayBadge href={`/products/${product.slug}`} label={`Watch ${product.title} preview`} />}
            </div>
          ) : product.demoUrl
            ? <WebsitePreview siteUrl={product.demoUrl} title={product.title} fallbackSrcs={product.screenshots} allowInteraction className="aspect-[16/9] w-full bg-muted" />
            : product.screenshots.length
              // Catalog image URLs can be seller-supplied or served by the product asset route.
              // eslint-disable-next-line @next/next/no-img-element
              ? <div className="relative aspect-[16/9] w-full bg-muted">
                <div className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
                  {product.screenshots.map((image, index) => <div key={image} className="relative h-full min-w-full snap-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt={`${product.title} screenshot ${index + 1}`} loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />
                  </div>)}
                </div>
                {product.screenshots.length > 1 && <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#173d36] shadow">Scroll to browse screenshots</span>}
              </div>
              : <div className="grid aspect-[16/9] place-items-center bg-primary/5 text-primary"><Package className="size-8" aria-hidden="true" /></div>}
          <Link href={`/products/${product.slug}`} className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
            <div className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2"><h3 className="break-words font-semibold [overflow-wrap:anywhere]">{product.title}</h3><ArrowUpRight className="size-4 shrink-0 text-primary" aria-hidden="true" /></div>
              <LocalizedPrice amount={product.price} currency={product.currency} className="font-semibold text-primary" />
              <p className="text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">{product.reason}</p>
            </div>
          </Link>
          <div className="px-4 pb-4">
            <button
              type="button"
              onClick={() => toggleComparison(product.id)}
              aria-pressed={selected}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {selected ? <Check className="size-3.5 text-primary" aria-hidden="true" /> : <Scale className="size-3.5 text-primary" aria-hidden="true" />}
              {selected ? "Added to compare" : "Compare"}
            </button>
          </div>
        </article>;
      })}
    </div>
    {selectionMessage && <p className="text-xs text-muted-foreground" role="status">{selectionMessage}</p>}
    {selectedProducts.length > 0 && <section className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm" aria-label="Product comparison">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-muted/20 px-4 py-4 sm:px-5">
        <div>
          <div className="flex items-center gap-2"><span className="grid size-8 place-items-center rounded-lg border border-border bg-background text-primary"><Scale className="size-4" aria-hidden="true" /></span><h3 className="text-sm font-semibold tracking-tight">Compare products</h3><span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">{selectedProducts.length} selected</span></div>
          <p className="mt-0.5 text-xs text-muted-foreground">Details below come from each product’s published listing.</p>
        </div>
        <button type="button" onClick={() => { setSelectedIds([]); setSelectionMessage(""); }} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <X className="size-3.5" aria-hidden="true" /> Clear comparison
        </button>
      </div>
      <p className="border-b border-border px-4 py-2 text-[11px] text-muted-foreground sm:hidden">Swipe to compare all listings.</p>
      <div className="max-w-full overflow-x-auto">
        <table className="w-full min-w-[54rem] border-collapse text-left text-sm leading-6">
          <thead>
            <tr>
              <th scope="col" className="w-44 border-b border-border bg-muted/60 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Listing detail</th>
              {selectedProducts.map((product) => <th key={product.id} scope="col" className="w-60 border-b border-l border-border bg-muted/30 px-4 py-3 align-top">
                <div className="flex items-start gap-3">
                  <Link href={`/products/${product.slug}`} aria-label={`Preview ${product.title}`} className="group relative size-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    {product.image
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={product.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                      : product.demoUrl
                        ? <WebsitePreview siteUrl={product.demoUrl} title={product.title} className="h-full w-full object-cover" />
                        : <span className="grid h-full w-full place-items-center text-primary"><Package className="size-5" aria-hidden="true" /></span>}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/products/${product.slug}`} className="line-clamp-2 break-words font-semibold text-foreground underline-offset-2 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">{product.title}</Link>
                    <span className="mt-1 block truncate text-xs font-normal text-muted-foreground">{product.category || "Devisima listing"}</span>
                    <Link href={`/products/${product.slug}`} className="mt-1 inline-flex items-center text-xs font-semibold text-primary underline-offset-2 hover:underline">View listing <ArrowUpRight className="ml-1 size-3" aria-hidden="true" /></Link>
                  </div>
                  <button type="button" onClick={() => toggleComparison(product.id)} aria-label={`Remove ${product.title} from comparison`} className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </th>)}
            </tr>
          </thead>
          <tbody>
            <tr className="bg-primary/[0.035]">
              <th scope="row" className="border-b border-border bg-[#f3f7f4] px-4 py-3 text-sm font-semibold text-foreground">Price</th>
              {selectedProducts.map((product) => <td key={product.id} className="border-b border-l border-border px-4 py-3"><LocalizedPrice amount={product.price} currency={product.currency} className="font-bold text-foreground" /></td>)}
            </tr>
            {comparisonRows.map(({ label, value }, rowIndex) => <tr key={label} className={rowIndex % 2 ? "bg-muted/15" : "bg-card"}>
              <th scope="row" className="border-b border-border bg-inherit px-4 py-3 align-top text-xs font-semibold text-foreground">{label}</th>
              {selectedProducts.map((product) => <td key={product.id} className="max-w-72 border-b border-l border-border px-4 py-3 align-top text-muted-foreground">
                {label === "Technology" ? (() => {
                  const technologies = [...new Set([product.framework, ...product.technologies].filter((technology): technology is string => Boolean(technology)))];
                  return technologies.length ? <div className="flex flex-wrap gap-1.5">{technologies.map((technology) => <span key={technology} className="rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground">{technology}</span>)}</div> : <span>Not listed</span>;
                })() : label === "Features" ? product.features.length
                  ? <ul className="space-y-2">{product.features.map((feature) => <li key={feature} className="flex gap-2 leading-5"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/70" aria-hidden="true" /><span>{feature}</span></li>)}</ul>
                  : <span>Not listed</span>
                  : value(product)}
              </td>)}
            </tr>)}
          </tbody>
        </table>
      </div>
    </section>}
  </div>;
}

type CompatibilityAnswer = { answer: string; evidence: { source: string; text: string }[]; needsSeller: boolean };

export function ProductCompatibility({ slug, documentationUrl }: { slug: string; documentationUrl: string | null }) {
  const [question, setQuestion] = useState("");
  const [exchanges, setExchanges] = useState<{ question: string; result: CompatibilityAnswer }[]>([]);
  const request = useIntelligenceRequest<CompatibilityAnswer>();
  return <IntelligencePanel title="Ask AI About This Product" id="ai-product-compatibility">
    <p className="text-sm text-muted-foreground">Ask about the listed tech stack, hosting, setup, customization, or license.</p>
    <div className="space-y-4" aria-live="polite">
      {exchanges.map(({ question, result }, index) => <article key={index} className="space-y-2 rounded-xl bg-muted/40 p-4 text-sm [overflow-wrap:anywhere]">
        <h3 className="font-semibold">{question}</h3>
        {result.answer && <p className="whitespace-pre-wrap leading-6">{result.answer}</p>}
        {result.evidence.length > 0 && <details><summary className="cursor-pointer font-medium text-primary">Listing evidence</summary>
          <ul className="mt-2 space-y-2">{result.evidence.map(({ source, text }, i) => <li key={i}><span className="font-medium">{source}</span><blockquote className="border-l-2 border-primary/30 pl-2 text-muted-foreground">{text}</blockquote></li>)}</ul>
        </details>}
        {result.needsSeller && <p className="text-muted-foreground">The listing doesn’t verify every detail in this question. Confirm the missing information with the seller.{documentationUrl && <> <a href={documentationUrl} className="font-medium text-primary underline" target="_blank" rel="noreferrer">Open seller documentation</a></>}</p>}
      </article>)}
    </div>
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      const result = await request.run({ feature: "compatibility", slug, question, history: exchanges.slice(-3).map((entry) => entry.question) });
      if (result) { setExchanges((old) => [...old.slice(-7), { question, result }]); setQuestion(""); }
    }}>
      <label className="block space-y-2 text-sm font-medium"><span>{exchanges.length ? "Ask a follow-up" : "Your product question"}</span>
        <textarea className={intelligenceInput} value={question} onChange={(event) => setQuestion(event.target.value)} required minLength={2} maxLength={1200} rows={2} placeholder="What does the seller list as deployment requirements?" />
      </label>
      <IntelligenceButton pending={request.pending} type="submit" disabled={question.trim().length < 2}>Ask AI</IntelligenceButton>
    </form>
    <IntelligenceStatus pending={request.pending} error={request.error} />
  </IntelligencePanel>;
}
