import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { EarningsReconciliation } from "@/components/admin/earnings-reconciliation";
import { requireAdmin } from "@/lib/auth/guards";
import { PageHero } from "@/components/layout/PageHero";

export const metadata: Metadata = {
  title: "Seller earnings reconciliation | Devisima",
  description: "Review and safely reconcile missing seller earnings from verified paid orders.",
  robots: "noindex",
};

export default async function SellerEarningsReconciliationPage() {
  const admin = await requireAdmin();
  return (
    <AdminShell user={admin}>
      <div className="mx-auto max-w-7xl py-2">
        <PageHero
          eyebrow="Financial controls"
          title="Earnings reconciliation"
          description="Inspect and idempotently repair missing seller-ledger rows for successful payments."
        />
        <EarningsReconciliation />
      </div>
    </AdminShell>
  );
}
