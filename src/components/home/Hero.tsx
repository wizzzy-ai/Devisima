import Link from "next/link";
import { ArrowRight, Search, Sparkles } from "lucide-react";

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-[#e9eee9] bg-[#fbfcf9] text-[#142b27]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] bg-[radial-gradient(ellipse_at_50%_0%,rgba(53,208,186,0.13),transparent_64%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-36 -z-10 size-72 rounded-full bg-[#c5e9ce]/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-20 -z-10 size-80 rounded-full bg-[#b7e8e2]/30 blur-3xl" />

      <div className="mx-auto flex min-h-[590px] max-w-5xl flex-col items-center justify-center px-5 pb-20 pt-32 text-center sm:px-8 sm:pt-36">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#dce9df] bg-white/85 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#38675b] shadow-sm">
          <Sparkles className="size-3.5 text-[#0F8377]" aria-hidden="true" />
          DIGITAL PRODUCTS, DISCOVERED
        </span>

        <h1 className="mt-7 max-w-4xl text-[2.8rem] font-semibold leading-[1.04] tracking-[-0.065em] text-[#122f2b] sm:text-6xl lg:text-[4.5rem]">
          Describe what you need.
          <span className="mt-1 block text-[#168476]">Find your next product.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-[#61716a] sm:text-lg sm:leading-8">
          Discover ready-made software, website templates, and digital tools from creators on Devisima.
        </p>

        <form action="/marketplace" className="mt-9 flex w-full max-w-2xl items-center gap-2 rounded-2xl border border-[#dfe7e1] bg-white p-2 shadow-[0_16px_50px_-24px_rgba(15,76,92,.3)] transition focus-within:border-[#67b8a7] focus-within:ring-4 focus-within:ring-[#35D0BA]/10">
          <Search className="ml-3 size-5 shrink-0 text-[#82918a]" aria-hidden="true" />
          <input
            type="search"
            name="q"
            placeholder="Search software, templates, and tools..."
            aria-label="Search Devisima products"
            className="h-12 min-w-0 flex-1 bg-transparent text-sm text-[#173d36] outline-none placeholder:text-[#929c92] sm:text-base"
          />
          <button type="submit" className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-[#0F4C5C] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b3e4b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35D0BA] focus-visible:ring-offset-2 sm:px-5">
            Search <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-[#748179]">
          <Link href="/marketplace" className="font-medium text-[#45645a] underline-offset-4 hover:text-[#0F4C5C] hover:underline">Browse all products</Link>
          <span aria-hidden="true" className="hidden size-1 rounded-full bg-[#b7c5bb] sm:block" />
          <Link href="/ai?mode=discover" className="inline-flex items-center gap-1.5 font-semibold text-[#0F4C5C] underline-offset-4 hover:underline">
            <Sparkles className="size-3.5" aria-hidden="true" /> Find it with Devi AI
          </Link>
        </div>

        <div className="mt-12 flex flex-wrap justify-center gap-2.5" aria-label="Product types available">
          {[
            ["Software", "Ready-made tools for real work"],
            ["Templates", "Customizable digital designs"],
            ["Digital products", "Made by independent creators"],
          ].map(([label, description]) => (
            <span key={label} title={description} className="rounded-full border border-[#e4eae5] bg-white/75 px-3.5 py-2 text-xs font-medium text-[#607168] shadow-[0_2px_8px_rgba(20,43,39,.03)] sm:text-sm">{label}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
