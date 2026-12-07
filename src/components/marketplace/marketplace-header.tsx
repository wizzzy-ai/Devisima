"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import Ferrofluid from "@/components/home/Ferrofluid";

const searchExamples = [
  "Try “brand kit”",
  "Try “invoice app”",
  "Try “website template”",
];
const fluidColors = ["#0F4C5C", "#35D0BA", "#B9E84A"];

export function MarketplaceHeader() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  const [searchFocused, setSearchFocused] = useState(false);
  const [placeholder, setPlaceholder] = useState(searchExamples[0]);

  useEffect(() => {
    if (searchQuery || searchFocused) return;

    let exampleIndex = 0;
    let characterCount = searchExamples[0].length;
    let deleting = false;
    let timeout: ReturnType<typeof setTimeout>;

    const animatePlaceholder = () => {
      if (document.hidden) return;

      const example = searchExamples[exampleIndex];
      if (!deleting && characterCount === example.length) {
        deleting = true;
        timeout = setTimeout(animatePlaceholder, 1500);
        return;
      }
      if (deleting && characterCount === 0) {
        exampleIndex = (exampleIndex + 1) % searchExamples.length;
        deleting = false;
        timeout = setTimeout(animatePlaceholder, 250);
        return;
      }

      characterCount += deleting ? -1 : 1;
      setPlaceholder(example.slice(0, characterCount));
      timeout = setTimeout(animatePlaceholder, deleting ? 32 : 68);
    };

    const handleVisibilityChange = () => {
      clearTimeout(timeout);
      if (document.hidden) return;

      exampleIndex = 0;
      characterCount = 0;
      deleting = false;
      setPlaceholder("");
      timeout = setTimeout(animatePlaceholder, 250);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (!document.hidden) timeout = setTimeout(animatePlaceholder, 1800);

    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [searchFocused, searchQuery]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams);
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    else params.delete("q");
    params.delete("page");
    router.push(`/marketplace?${params.toString()}`);
  };

  return (
    <section className="relative isolate overflow-hidden bg-[#f7f8ee] px-4 pb-14 pt-40 text-[#122f2b] sm:px-6 sm:pb-20 sm:pt-32 lg:px-8 lg:pb-28">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute inset-0 opacity-80">
          <Ferrofluid
            className="h-full w-full"
            dpr={1}
            colors={fluidColors}
            speed={0.3}
            scale={1.2}
            turbulence={0.8}
            fluidity={0.15}
            rimWidth={0.25}
            sharpness={3}
            shimmer={1.2}
            glow={2.5}
            flowDirection="down"
            opacity={0.92}
            mouseInteraction={false}
          />
        </div>
        <div className="absolute inset-0 bg-[#f7f8ee]/55" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-[#f7f8ee]" />
      </div>
      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="mx-auto max-w-4xl text-center">
          <h1 className="text-4xl font-semibold leading-[1.04] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
            Good ideas deserve <span className="text-[#277f70]">good tools.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-[#52645b] sm:text-lg">
            Find software, templates, and clever little shortcuts made by people who know their craft.
          </p>
          <form onSubmit={handleSearch} className="mx-auto mt-8 max-w-3xl">
            <label className="sr-only" htmlFor="marketplace-search">Search the marketplace</label>
            <div className="flex items-center gap-2 rounded-2xl border border-[#e2e6d5] bg-white p-2 shadow-[0_14px_40px_rgba(25,55,42,.08)] transition-shadow focus-within:border-[#74b4a4] focus-within:shadow-[0_14px_40px_rgba(25,55,42,.12)]">
              <Search aria-hidden="true" className="ml-3 h-5 w-5 shrink-0 text-[#829087]" />
              <input
                id="marketplace-search"
                type="search"
                placeholder={placeholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  setPlaceholder(searchExamples[0]);
                  setSearchFocused(true);
                }}
                onBlur={() => setSearchFocused(false)}
                className="h-12 min-w-0 flex-1 bg-transparent px-2 text-sm text-[#173d36] outline-none placeholder:text-[#929c92] sm:text-base"
              />
              <button
                type="submit"
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-[4px] border-2 border-[#0F4C5C] bg-white px-3 text-sm font-bold text-[#0F4C5C] shadow-[4px_4px_0_#0F4C5C] transition-all hover:-translate-y-0.5 hover:bg-[#f7f8f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#277f70] sm:gap-3 sm:px-5 sm:text-base"
              >
                Search <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </form>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-[#52645b] sm:text-sm">
            <span className="mr-1">Explore</span>
            {["Software", "Templates", "SaaS", "APIs"].map((item) => (
              <span key={item} className="rounded-full border border-[#e2e6d5] bg-white/70 px-3 py-1.5">
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
