import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { AnalyticsDashboard } from "@/components/analytics/AnalyticsDashboard";
import { requireAdmin } from "@/lib/auth/guards";
import { getAdminAnalytics } from "@/lib/analytics";
import { getAnalyticsDateRange } from "@/lib/analytics/date-range";
import { PageHero } from "@/components/layout/PageHero";
import { MarketIntelligence } from "@/components/assistant/seller-intelligence";

export const metadata: Metadata = { title: "Marketplace analytics | Devisima", description: "Real marketplace performance and financial reporting.", robots: "noindex" };

export default async function AdminAnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const period = single(params.period);
  const start = single(params.start);
  const end = single(params.end);
  const range = getAnalyticsDateRange(period, start, end);
  const data = await getAdminAnalytics(range);
  const exportHref = `/api/admin/analytics/export?${new URLSearchParams({
    period: range.period,
    start: range.start.toISOString().slice(0, 10),
    end: new Date(range.end.getTime() - 1).toISOString().slice(0, 10),
  })}`;
  return (
    <AdminShell user={admin}>
      <div className="mx-auto max-w-7xl py-2">
        <PageHero
          eyebrow="Marketplace reporting"
          title="Analytics & insights"
          description="Financial totals use completed orders with successful payments and the seller earnings ledger."
        />
        <AnalyticsDashboard kind="admin" data={data} exportHref={exportHref} />
        <MarketIntelligence key={exportHref} kind="admin" period={range.period} start={data.range.start.slice(0, 10)} end={data.range.end.slice(0, 10)} />
      </div>
    </AdminShell>
  );
}

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
