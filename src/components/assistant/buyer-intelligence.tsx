"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Package } from "lucide-react";
import { LocalizedPrice, useCurrency } from "@/components/currency/CurrencyProvider";
import { hasAnalyticsConsent } from "@/components/cookies/cookie-consent";
import type { AssistantProductCard } from "@/lib/assistant/public-catalog";
import { IntelligenceButton, IntelligencePanel, IntelligenceStatus, intelligenceInput, useIntelligenceRequest } from "./intelligence-ui";

export function AssistantProductCards({ products }: { products: AssistantProductCard[] }) {
  return <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-3">
    {products.map((product) => <article key={product.id} className="overflow-hidden rounded-xl border border-border bg-background">
      <Link href={`/products/${product.slug}`} className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary">
        {product.image
          // Catalog image URLs can be seller-supplied or served by the product asset route.
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={product.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[16/9] w-full bg-muted object-cover" />
          : <div className="grid aspect-[16/9] place-items-center bg-primary/5 text-primary"><Package className="size-8" aria-hidden="true" /></div>}
        <div className="space-y-2 p-4">
          <div className="flex items-start justify-between gap-2"><h3 className="break-words font-semibold [overflow-wrap:anywhere]">{product.title}</h3><ArrowUpRight className="size-4 shrink-0 text-primary" aria-hidden="true" /></div>
          <LocalizedPrice amount={product.price} currency={product.currency} className="font-semibold text-primary" />
          <p className="text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">{product.reason}</p>
        </div>
      </Link>
    </article>)}
  </div>;
}

export function ProductFinder({ canPersonalize }: { canPersonalize: boolean }) {
  const [query, setQuery] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [personalize, setPersonalize] = useState(false);
  const { country } = useCurrency();
  const request = useIntelligenceRequest<{ products: AssistantProductCard[]; searched: boolean; rateUnavailable?: boolean }>();
  return <IntelligencePanel title="AI Product Finder" id="ai-product-finder">
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      const result = await request.run({ feature: "discovery", query, history, personalize, trackSearch: hasAnalyticsConsent() });
      if (result) setHistory((old) => [...old, query.trim()].slice(-3));
    }}>
      <label className="block space-y-2 text-sm font-medium">
        <span>{history.length ? "Refine your search" : "What do you want to find or build?"}</span>
        <textarea className={intelligenceInput} value={query} onChange={(event) => setQuery(event.target.value)} required minLength={2} maxLength={1200} rows={2} placeholder={`A commercial Flutter booking app under 50,000 ${country.currency}`} />
      </label>
      {canPersonalize && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-primary" checked={personalize} onChange={(event) => setPersonalize(event.target.checked)} /> Use categories from my wishlist to rank results</label>}
      <div className="flex flex-wrap gap-2">
        <IntelligenceButton pending={request.pending} type="submit" disabled={query.trim().length < 2}>{history.length ? "Refine results" : "Find products"}</IntelligenceButton>
        {history.length > 0 && <button type="button" disabled={request.pending} className="rounded-lg px-3 text-sm font-medium text-primary hover:underline" onClick={() => { setQuery(""); setHistory([]); request.clear(); }}>New search</button>}
      </div>
    </form>
    <IntelligenceStatus pending={request.pending} error={request.error} />
    {request.data && <div className="space-y-3" aria-live="polite">
      {request.data.products.length ? <AssistantProductCards products={request.data.products} /> :
        <p className="text-sm text-muted-foreground">{request.data.rateUnavailable ? "The exchange rate for that budget is unavailable. Try an NGN budget." : request.data.searched ? "No approved products matched those requirements. Try broadening your search." : "Describe a project, product type, technology, license, or budget to search the marketplace."}</p>}
    </div>}
  </IntelligencePanel>;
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
