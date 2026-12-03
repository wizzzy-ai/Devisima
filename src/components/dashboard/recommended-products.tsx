import { getNewProducts } from "@/lib/marketplace/queries";
import { ProductCard } from "@/components/marketplace/product-card";
import { ArrowUpRight, Compass } from "lucide-react";
import Link from "next/link";

export async function RecommendedProducts() {
  const products = await getNewProducts(4);
  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Recently published</p><h2 className="mt-1 text-lg font-semibold text-foreground">Products for you</h2></div>
        <Link href="/marketplace" className="text-sm font-semibold text-primary hover:underline">Browse marketplace</Link>
      </div>
      {products.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{products.map((product) => <ProductCard key={product.id} product={product} />)}      </div> : (
        <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed border-border bg-muted/40 p-5 sm:flex-row sm:items-center">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/25 text-primary">
            <Compass className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-semibold text-foreground">Fresh finds are on the way</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Explore the marketplace to discover digital products made by independent creators.</p>
          </div>
          <Link href="/marketplace" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90">
            Browse products <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </section>
  );
}
