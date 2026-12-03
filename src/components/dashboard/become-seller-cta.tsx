import { ArrowUpRight, Store, TrendingUp, DollarSign } from "lucide-react";
import Link from "next/link";

export function BecomeSellerCTA() {
  return (
    <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-primary via-primary to-[#0b3e39] p-6 text-primary-foreground shadow-lg sm:p-8 lg:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 -z-10 h-80 w-80 rounded-full border-[36px] border-primary-foreground/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-24 -z-10 h-56 w-56 rounded-full border-[24px] border-accent/10" />
      <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
        <div className="max-w-2xl">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-accent">
            <Store className="h-3.5 w-3.5" /> For the makers
          </p>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Build it. Sell it. Earn from it.</h2>
          <p className="mt-3 max-w-lg text-sm leading-6 text-primary-foreground/75">
            Have software you&apos;ve built? Turn your work into a product and sell it on Devisima.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
            <div className="flex items-center gap-2 text-sm text-primary-foreground/80">
              <Store className="h-4 w-4 text-accent" />
              <span>Global marketplace</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-primary-foreground/80">
              <TrendingUp className="h-4 w-4 text-accent" />
              <span>Reach new customers</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-primary-foreground/80">
              <DollarSign className="h-4 w-4 text-accent" />
              <span>Earn from your work</span>
            </div>
          </div>
        </div>
        <Link
          href="/seller/apply"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-accent-foreground shadow-md transition hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/30"
        >
          Become a seller <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
