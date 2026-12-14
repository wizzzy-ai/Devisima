import Link from "next/link";
import { ArrowUpRight, Package, Search, Users } from "lucide-react";
import { requireAuth } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { UnfollowShopButton } from "@/components/dashboard/UnfollowShopButton";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Following | Devisima", robots: "noindex" };

export default async function FollowingPage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string }> }) {
  const user = await requireAuth("/following");
  const params = await searchParams;
  const query = params.q?.trim().slice(0, 100) || "";
  const sort = params.sort === "oldest" ? "oldest" : "latest";
  const follows = await db.storeFollow.findMany({
    where: { followerId: user.id },
    select: { sellerId: true, followedAt: true, seller: { select: { id: true, name: true, storeName: true, storeLogo: true, image: true } } },
    orderBy: { followedAt: "desc" },
  });
  const sellerIds = follows.map((follow) => follow.sellerId);
  const products = sellerIds.length ? await db.product.findMany({
    where: { sellerId: { in: sellerIds }, status: "PUBLISHED", adminRestrictedAt: null, ...(query ? { OR: [{ title: { contains: query, mode: "insensitive" } }, { shortDescription: { contains: query, mode: "insensitive" } }] } : {}) },
    select: { id: true, slug: true, title: true, shortDescription: true, price: true, currency: true, images: true, sellerId: true, publishedAt: true, seller: { select: { storeName: true, name: true } } },
    orderBy: { publishedAt: sort === "oldest" ? "asc" : "desc" },
    take: 50,
  }) : [];

  return <DashboardShell user={user}><main className="mx-auto max-w-7xl py-2">
    <section className="rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Your community</p>
      <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Following</h1><p className="mt-3 max-w-xl text-sm leading-6 text-primary-foreground/70">New products and updates from the stores you follow.</p></div><Link href="/marketplace" className="inline-flex w-fit items-center gap-2 rounded-xl bg-accent px-4 py-3 text-sm font-bold text-accent-foreground">Discover stores <ArrowUpRight className="h-4 w-4" /></Link></div>
    </section>
    <form className="my-6 grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_180px_auto]"><label className="relative"><span className="sr-only">Search following</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><input name="q" defaultValue={query} placeholder="Search followed sellers' products" className="w-full rounded-xl border border-border bg-background py-3 pl-10 pr-3 text-sm outline-none focus:border-primary" /></label><select name="sort" defaultValue={sort} className="rounded-xl border border-border bg-background px-3 py-3 text-sm"><option value="latest">Newest first</option><option value="oldest">Oldest first</option></select><button className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Apply</button></form>
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <aside className="h-fit rounded-2xl border border-border bg-card p-5"><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Stores you follow</p><div className="mt-4 space-y-3">{follows.length ? follows.map((follow) => <div key={follow.sellerId} className="flex items-center gap-3 rounded-xl bg-muted/40 p-3"><div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-background text-xs font-bold">{follow.seller.storeLogo || follow.seller.image ? <img src={follow.seller.storeLogo || follow.seller.image || ""} alt="" className="h-full w-full object-cover" /> : (follow.seller.storeName || follow.seller.name).slice(0, 2).toUpperCase()}</div><Link href={`/sellers/${follow.sellerId}`} className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-primary">{follow.seller.storeName || follow.seller.name}</Link><UnfollowShopButton sellerId={follow.sellerId} /></div>) : <p className="text-sm text-muted-foreground">You are not following any stores yet.</p>}</div></aside>
      <section><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-semibold">Latest from your stores</h2><span className="text-sm text-muted-foreground">{products.length} product{products.length === 1 ? "" : "s"}</span></div>{products.length ? <div className="grid gap-4 sm:grid-cols-2">{products.map((product) => <article key={product.id} className="overflow-hidden rounded-2xl border border-border bg-card"><Link href={`/products/${product.slug}`} className="block"><div className="aspect-[16/9] bg-muted">{product.images[0] ? <img src={product.images[0]} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><Package className="text-muted-foreground" /></div>}</div><div className="p-5"><p className="text-xs font-semibold uppercase tracking-wide text-primary">{product.seller.storeName || product.seller.name}</p><h3 className="mt-2 font-semibold">{product.title}</h3><p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{product.shortDescription}</p><p className="mt-4 font-bold">{product.currency} {product.price.toLocaleString()}</p></div></Link></article>)}</div> : <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center"><Users className="mx-auto h-8 w-8 text-muted-foreground" /><h3 className="mt-3 font-semibold">Nothing new yet</h3><p className="mt-1 text-sm text-muted-foreground">Follow more stores or clear your search to see their published products.</p></div>}</section>
    </div>
  </main></DashboardShell>;
}
