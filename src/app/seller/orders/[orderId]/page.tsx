import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Download, PackageCheck, ReceiptText, UserRound } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { requireSeller } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { getMarketplaceSettings } from "@/lib/earnings/balance";
import { formatMarketplaceMoney } from "@/lib/marketplace/config";
import { getSellerOrderItemAmounts, getSellerOrderState, sellerOrderSelect } from "@/lib/seller/orders";

export const metadata: Metadata = {
  title: "Order details | Devisima",
  description: "Review a customer order for products in your Devisima store.",
  robots: "noindex",
};

export default async function SellerOrderDetailsPage({ params }: { params: Promise<{ orderId: string }> }) {
  const seller = await requireSeller();
  if (seller.role !== "SELLER" || seller.status !== "ACTIVE") {
    return <DashboardShell user={seller}><p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">Seller orders are available to active sellers.</p></DashboardShell>;
  }

  const { orderId } = await params;
  const order = await db.order.findFirst({
    where: { id: orderId, items: { some: { sellerId: seller.id } } },
    select: sellerOrderSelect(seller.id),
  });
  if (!order) notFound();

  const settings = await getMarketplaceSettings();
  const state = getSellerOrderState(order);
  const verified = state === "completed";
  const totals = order.items.reduce((sum, item) => {
    const amounts = getSellerOrderItemAmounts(item, settings.commissionRateBps);
    return { gross: sum.gross + amounts.gross, commission: sum.commission + amounts.commission, earnings: sum.earnings + amounts.earnings };
  }, { gross: 0, commission: 0, earnings: 0 });
  const payment = order.payments[0];

  return (
    <DashboardShell user={seller}>
      <div className="mx-auto max-w-5xl py-2">
        <Link href="/seller/orders" className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft className="h-4 w-4" />Back to orders</Link>

        <section className="relative isolate mt-5 overflow-hidden rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-20 -top-36 -z-10 h-80 w-80 rounded-full border-[40px] border-border/20" />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Seller studio <span className="mx-2 text-primary-foreground/30">/</span> Order details</p><h1 className="mt-3 break-all text-2xl font-semibold tracking-tight sm:text-3xl">{order.reference}</h1><p className="mt-2 text-sm text-primary-foreground/70">Purchased {formatDate(order.createdAt)}</p></div>
            <PaymentStatusBadge state={state} />
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_0.85fr]">
          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="border-b border-border px-5 py-4 sm:px-6"><h2 className="text-lg font-semibold text-foreground">Products purchased</h2><p className="mt-1 text-sm text-muted-foreground">Only products from your store are shown.</p></div>
              <div className="divide-y divide-border">
                {order.items.map((item) => {
                  const amounts = getSellerOrderItemAmounts(item, settings.commissionRateBps);
                  const downloadCount = item.purchase?._count.downloads;
                  return <article key={item.id} className="p-5 sm:p-6">
                    <div className="flex items-start gap-3">
                      <ProductThumb src={item.product?.images[0] ?? null} title={item.productName} />
                      <div className="min-w-0 flex-1"><h3 className="font-semibold leading-5 text-foreground">{item.productName}</h3><p className="mt-1 text-xs text-muted-foreground">Quantity: {item.quantity}</p></div>
                      <p className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">{formatMarketplaceMoney(amounts.gross)}</p>
                    </div>
                    <div className="mt-4 grid gap-3 rounded-xl bg-muted/40 p-3 text-sm sm:grid-cols-3">
                      <DetailMetric label="Product total" value={formatMarketplaceMoney(amounts.gross)} />
                      <DetailMetric label={`Devisima commission (${((item.commissionRateBps ?? settings.commissionRateBps) / 100).toLocaleString("en-NG")}%)`} value={formatMarketplaceMoney(amounts.commission)} />
                      <DetailMetric label="Seller earnings" value={formatMarketplaceMoney(amounts.earnings)} strong />
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Download className="h-3.5 w-3.5" /><span>Download status: {downloadCount === undefined ? verified ? "No download record is available" : "Not available until payment is confirmed" : downloadCount > 0 ? `Downloaded ${downloadCount} ${downloadCount === 1 ? "time" : "times"}` : "Ready to download"}</span></div>
                  </article>;
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><UserRound className="h-5 w-5" /></span><div><h2 className="font-semibold text-foreground">Customer</h2><p className="text-xs text-muted-foreground">Information relevant to this purchase</p></div></div>
              <p className="mt-4 text-sm font-medium text-foreground">{order.user.name}</p>
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><ReceiptText className="h-5 w-5" /></span><div><h2 className="font-semibold text-foreground">Payment details</h2><p className="text-xs text-muted-foreground">TwelveAI checkout information</p></div></div>
              <dl className="mt-5 space-y-4 text-sm">
                <DetailRow label="Order reference" value={order.reference} mono />
                <DetailRow label="Payment reference" value={payment?.providerReference ?? "Not available"} mono />
                <DetailRow label="Purchase date" value={formatDate(order.createdAt)} />
                <DetailRow label="Payment date" value={payment?.paidAt ? formatDate(payment.paidAt) : "Not confirmed"} />
                <DetailRow label="Payment status" value={<PaymentStatusBadge state={state} />} />
              </dl>
              {verified && <div className="mt-5 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs leading-5 text-emerald-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />TwelveAI confirmed this payment before the order was completed.</div>}
            </section>

            <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <h2 className="font-semibold text-foreground">Order amount</h2>
              <p className="mt-1 text-xs text-muted-foreground">Your product share and earnings</p>
              <dl className="mt-5 space-y-4 text-sm">
                <DetailRow label="Seller product total" value={formatMarketplaceMoney(totals.gross)} />
                <DetailRow label="Checkout total paid" value={verified ? formatMarketplaceMoney(order.total) : "Not confirmed"} />
                <div className="border-t border-border pt-4"><DetailRow label="Devisima commission" value={`−${formatMarketplaceMoney(totals.commission)}`} /></div>
                <div className="rounded-xl bg-primary/5 p-3"><DetailRow label="Seller earnings" value={formatMarketplaceMoney(totals.earnings)} strong /></div>
              </dl>
            </section>

            <p className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground"><PackageCheck className="h-4 w-4 shrink-0 text-primary" />Payout balances and transfers are managed separately on your Earnings and Payouts pages.</p>
          </aside>
        </div>
      </div>
    </DashboardShell>
  );
}

function ProductThumb({ src, title }: { src: string | null; title: string }) {
  return <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-muted text-muted-foreground">
    {src ? <Image src={src} alt="" fill sizes="48px" unoptimized className="object-cover" /> : <PackageCheck className="h-5 w-5" aria-hidden="true" />}
    <span className="sr-only">{title}</span>
  </span>;
}

function DetailMetric({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <div><p className="text-[11px] leading-4 text-muted-foreground">{label}</p><p className={`mt-1 tabular-nums ${strong ? "font-semibold text-primary" : "font-medium text-foreground"}`}>{value}</p></div>;
}

function DetailRow({ label, value, strong = false, mono = false }: { label: string; value: ReactNode; strong?: boolean; mono?: boolean }) {
  return <div className="flex items-start justify-between gap-4"><dt className="text-muted-foreground">{label}</dt><dd className={`min-w-0 text-right ${strong ? "font-semibold text-primary" : "font-medium text-foreground"} ${mono ? "break-all font-mono text-xs" : ""}`}>{value}</dd></div>;
}

function PaymentStatusBadge({ state }: { state: ReturnType<typeof getSellerOrderState> }) {
  const styles = { completed: "bg-emerald-50 text-emerald-700", processing: "bg-sky-50 text-sky-700", pending: "bg-amber-50 text-amber-700", failed: "bg-rose-50 text-rose-700" };
  const labels = { completed: "Completed", processing: "Processing", pending: "Pending", failed: "Failed" };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${styles[state]}`}>{labels[state]}</span>;
}

function formatDate(date: Date) {
  return date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
