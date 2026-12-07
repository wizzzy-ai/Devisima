import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Clock3, PackageCheck, ShoppingBag } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { requireSeller } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { getMarketplaceSettings } from "@/lib/earnings/balance";
import { formatMarketplaceMoney } from "@/lib/marketplace/config";
import { getSellerOrderItemAmounts, getSellerOrderState, sellerOrderFilter, sellerOrderScope, sellerOrderSelect } from "@/lib/seller/orders";

export const metadata: Metadata = {
  title: "Seller orders | Devisima",
  description: "Track customer purchases and order activity for your Devisima store.",
  robots: "noindex",
};

const filters = [
  { id: "all", label: "All Orders" },
  { id: "completed", label: "Completed" },
  { id: "processing", label: "Processing" },
  { id: "pending", label: "Pending" },
  { id: "failed", label: "Failed" },
] as const;

const pageSize = 15;

export default async function SellerOrdersPage({ searchParams }: {
  searchParams: Promise<{ status?: string | string[]; page?: string | string[] }>;
}) {
  const seller = await requireSeller();
  if (seller.role !== "SELLER" || seller.status !== "ACTIVE") {
    return <DashboardShell user={seller}><p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">Seller orders are available to active sellers.</p></DashboardShell>;
  }

  const params = await searchParams;
  const requestedFilter = Array.isArray(params.status) ? params.status[0] : params.status;
  const activeFilter = filters.some(({ id }) => id === requestedFilter) ? requestedFilter! : "all";
  const scope = sellerOrderScope(seller.id);
  const [totalOrders, completedOrders, processingOrders, pendingOrders, failedOrders, settings] = await Promise.all([
    db.order.count({ where: scope }),
    db.order.count({ where: { AND: [scope, sellerOrderFilter("completed")] } }),
    db.order.count({ where: { AND: [scope, sellerOrderFilter("processing")] } }),
    db.order.count({ where: { AND: [scope, sellerOrderFilter("pending")] } }),
    db.order.count({ where: { AND: [scope, sellerOrderFilter("failed")] } }),
    getMarketplaceSettings(),
  ]);

  const where = { AND: [scope, sellerOrderFilter(activeFilter)] };
  const totalFiltered = await db.order.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const requestedPage = Number.parseInt(Array.isArray(params.page) ? params.page[0] ?? "1" : params.page ?? "1", 10);
  const page = Math.min(totalPages, Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1);
  const orders = await db.order.findMany({
    where,
    select: sellerOrderSelect(seller.id),
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  const cards = [
    { label: "Total Orders", count: totalOrders, note: "Purchases that include your products", icon: ShoppingBag, tint: "bg-primary/10 text-primary" },
    { label: "Completed Orders", count: completedOrders, note: "Verified TwelveAI payments", icon: CheckCircle2, tint: "bg-emerald-50 text-emerald-700" },
    { label: "Processing Orders", count: processingOrders, note: "Payment confirmation in progress", icon: Clock3, tint: "bg-sky-50 text-sky-700" },
    { label: "Pending Orders", count: pendingOrders, note: "Awaiting checkout activity", icon: PackageCheck, tint: "bg-amber-50 text-amber-700" },
  ];

  return (
    <DashboardShell user={seller}>
      <div className="mx-auto max-w-7xl py-2">
        <section className="relative isolate mb-8 overflow-hidden rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-20 -top-36 -z-10 h-80 w-80 rounded-full border-[40px] border-border/20" />
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Seller studio <span className="mx-2 text-primary-foreground/30">/</span> Orders</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Seller Orders</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-primary-foreground/70 sm:text-base">Track customer purchases, monitor order activity and manage your digital sales.</p>
        </section>

        <section aria-label="Order summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ label, count, note, icon: Icon, tint }) => (
            <article key={label} className="rounded-2xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-medium text-muted-foreground">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight text-foreground">{count.toLocaleString("en-NG")}</p></div><span className={`grid h-11 w-11 place-items-center rounded-xl ${tint}`}><Icon className="h-5 w-5" /></span></div>
              <p className="mt-3 text-xs text-muted-foreground">{note}</p>
            </article>
          ))}
        </section>

        <section className="mt-8 overflow-hidden rounded-2xl border border-border bg-card">
          <div className="border-b border-border px-5 pt-5 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div><h2 className="text-lg font-semibold text-foreground">Order activity</h2><p className="mt-1 pb-4 text-sm text-muted-foreground">Orders are scoped to products in your store.</p></div>
              <p className="pb-4 text-xs text-muted-foreground">{totalFiltered.toLocaleString("en-NG")} {totalFiltered === 1 ? "order" : "orders"}</p>
            </div>
            <nav aria-label="Filter orders" className="-mb-px flex gap-5 overflow-x-auto">
              {filters.map(({ id, label }) => (
                <Link key={id} href={id === "all" ? "/seller/orders" : `/seller/orders?status=${id}`} aria-current={activeFilter === id ? "page" : undefined} className={`whitespace-nowrap border-b-2 px-0.5 pb-3 text-sm font-medium transition ${activeFilter === id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"}`}>
                  {label}{id === "failed" && failedOrders > 0 ? <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs">{failedOrders}</span> : null}
                </Link>
              ))}
            </nav>
          </div>

          {!orders.length ? (
            <div className="px-6 py-14 text-center sm:px-10">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary"><ShoppingBag className="h-7 w-7" /></span>
              <h3 className="mt-5 text-xl font-semibold text-foreground">{totalOrders === 0 ? "No orders yet" : "No orders in this view"}</h3>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{totalOrders === 0 ? "When customers purchase products from your store, their verified order activity will appear here." : "Try another status filter to see more of your store’s orders."}</p>
              {totalOrders === 0 && <Link href="/seller/products" className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90">View my products</Link>}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground"><tr><th className="px-5 py-3 font-semibold">Order</th><th className="px-5 py-3 font-semibold">Product</th><th className="px-5 py-3 font-semibold">Customer</th><th className="px-5 py-3 font-semibold">Purchase date</th><th className="px-5 py-3 text-right font-semibold">Amount</th><th className="px-5 py-3 font-semibold">Payment status</th><th className="px-5 py-3 text-right font-semibold">Your earnings</th><th className="px-5 py-3 text-right font-semibold">Details</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {orders.map((order) => {
                      const state = getSellerOrderState(order);
                      const amounts = order.items.reduce((total, item) => {
                        const line = getSellerOrderItemAmounts(item, settings.commissionRateBps);
                        return { gross: total.gross + line.gross, earnings: total.earnings + line.earnings };
                      }, { gross: 0, earnings: 0 });
                      const firstItem = order.items[0];
                      return <tr key={order.id} className="align-middle hover:bg-muted/20">
                        <td className="whitespace-nowrap px-5 py-4"><span className="font-semibold text-foreground">{order.reference}</span><p className="mt-1 text-xs text-muted-foreground">{order.items.length} {order.items.length === 1 ? "product" : "products"}</p></td>
                        <td className="max-w-64 px-5 py-4"><div className="flex items-center gap-3"><ProductThumb src={firstItem.product?.images[0] ?? null} title={firstItem.productName} /><div className="min-w-0"><p className="truncate font-medium text-foreground">{firstItem.productName}</p>{order.items.length > 1 && <p className="mt-1 text-xs text-muted-foreground">and {order.items.length - 1} more</p>}</div></div></td>
                        <td className="max-w-40 truncate px-5 py-4 text-foreground">{order.user.name}</td>
                        <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">{formatDate(order.createdAt)}</td>
                        <td className="whitespace-nowrap px-5 py-4 text-right font-medium tabular-nums">{formatMarketplaceMoney(amounts.gross)}</td>
                        <td className="px-5 py-4"><OrderStatusBadge state={state} /></td>
                        <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums text-foreground">{formatMarketplaceMoney(amounts.earnings)}</td>
                        <td className="px-5 py-4 text-right"><Link href={`/seller/orders/${order.id}`} className="inline-flex rounded-lg border border-border px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">View details</Link></td>
                      </tr>;
                    })}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-border md:hidden">
                {orders.map((order) => {
                  const state = getSellerOrderState(order);
                  const amounts = order.items.reduce((total, item) => {
                    const line = getSellerOrderItemAmounts(item, settings.commissionRateBps);
                    return { gross: total.gross + line.gross, earnings: total.earnings + line.earnings };
                  }, { gross: 0, earnings: 0 });
                  const firstItem = order.items[0];
                  return <article key={order.id} className="space-y-4 p-4">
                    <div className="flex items-start gap-3"><ProductThumb src={firstItem.product?.images[0] ?? null} title={firstItem.productName} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="break-all text-sm font-semibold text-foreground">{order.reference}</p><OrderStatusBadge state={state} /></div><p className="mt-1 truncate text-sm text-muted-foreground">{firstItem.productName}{order.items.length > 1 ? ` + ${order.items.length - 1} more` : ""}</p></div></div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm"><MobileField label="Customer" value={order.user.name} /><MobileField label="Purchase date" value={formatDate(order.createdAt)} /><MobileField label="Order amount" value={formatMarketplaceMoney(amounts.gross)} /><MobileField label="Your earnings" value={formatMarketplaceMoney(amounts.earnings)} /></div>
                    <Link href={`/seller/orders/${order.id}`} className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90">View order details</Link>
                  </article>;
                })}
              </div>
            </>
          )}

          {totalFiltered > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 text-sm sm:px-6"><p className="text-muted-foreground">Page {page} of {totalPages}</p><div className="flex gap-2">{page > 1 && <Link href={filterPageHref(activeFilter, page - 1)} className="rounded-lg border border-border px-3 py-2 font-medium text-foreground hover:bg-muted">Previous</Link>}{page < totalPages && <Link href={filterPageHref(activeFilter, page + 1)} className="rounded-lg border border-border px-3 py-2 font-medium text-foreground hover:bg-muted">Next</Link>}</div></div>}
        </section>
        {failedOrders > 0 && <p className="mt-4 text-xs text-muted-foreground">Failed or cancelled checkout attempts are listed separately from completed sales.</p>}
      </div>
    </DashboardShell>
  );
}

function ProductThumb({ src, title }: { src: string | null; title: string }) {
  return <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-muted text-muted-foreground">
    {src ? <Image src={src} alt="" fill sizes="44px" unoptimized className="object-cover" /> : <PackageCheck className="h-5 w-5" aria-hidden="true" />}
    <span className="sr-only">{title}</span>
  </span>;
}

function OrderStatusBadge({ state }: { state: ReturnType<typeof getSellerOrderState> }) {
  const styles = {
    completed: "bg-emerald-50 text-emerald-700",
    processing: "bg-sky-50 text-sky-700",
    pending: "bg-amber-50 text-amber-700",
    failed: "bg-rose-50 text-rose-700",
  };
  const labels = { completed: "Completed", processing: "Processing", pending: "Pending", failed: "Failed" };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${styles[state]}`}>{labels[state]}</span>;
}

function MobileField({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 truncate font-medium text-foreground">{value}</p></div>;
}

function formatDate(date: Date) {
  return date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function filterPageHref(filter: string, page: number) {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("status", filter);
  params.set("page", String(page));
  return `/seller/orders?${params.toString()}`;
}
