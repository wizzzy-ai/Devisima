import { db } from "@/lib/db/prisma";
import { ArrowUpRight, Heart } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { LocalizedPrice } from "@/components/currency/CurrencyProvider";

export async function WishlistPreview({ userId }: { userId: string }) {
  const items = await db.wishlistItem.findMany({
    where: {
      userId,
      product: {
        status: "PUBLISHED",
        adminRestrictedAt: null,
        seller: { status: "ACTIVE", role: "SELLER", sellerSuspendedAt: null },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 3,
    select: {
      product: {
        select: {
          title: true,
          slug: true,
          price: true,
          currency: true,
          images: true,
          category: { select: { name: true } },
          seller: { select: { name: true } },
        },
      },
    },
  });

  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Saved for later</p><h2 className="mt-1 text-lg font-semibold text-foreground">Your wishlist</h2></div>
        <Link href="/wishlist" className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-foreground transition hover:bg-muted hover:text-primary">View all <ArrowUpRight className="h-4 w-4" /></Link>
      </div>
      {items.length ? <div className="space-y-3">
        {items.map(({ product }) => <Link key={product.slug} href={`/products/${product.slug}`} className="flex items-center gap-4 rounded-xl border border-transparent p-3 transition-colors hover:border-border hover:bg-background">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
            {product.images[0] ? <Image src={product.images[0]} alt="" width={64} height={64} unoptimized={!product.images[0].startsWith("/api/products/assets/")} className="h-full w-full object-cover" /> : <span className="text-[10px] text-muted-foreground">Preview</span>}
          </div>
          <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold text-foreground">{product.title}</h3><p className="text-xs text-muted-foreground">{product.seller.name} · {product.category.name}</p><p className="mt-1 text-sm font-semibold text-foreground"><LocalizedPrice amount={product.price} currency={product.currency} /></p></div>
        </Link>)}
      </div> : (
        <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl border border-border/70 bg-gradient-to-br from-muted/50 via-background to-accent/10 px-5 py-8 text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/10 bg-accent/25 text-primary shadow-sm">
            <Heart className="h-6 w-6" />
          </span>
          <h3 className="text-base font-semibold tracking-tight text-foreground">Save something for later</h3>
          <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">Keep your favorite products close by and find them here whenever you need them.</p>
          <Link href="/marketplace" className="mt-5 inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary/30 hover:text-primary">
            Discover products <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </div>
  );
}
