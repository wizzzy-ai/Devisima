import { requireAdmin } from "@/lib/auth/guards";
import { AdminOrders } from "@/components/admin/AdminOrders";
import { AdminShell } from "@/components/admin/admin-shell";
import { PageHero } from "@/components/layout/PageHero";
import { ShoppingCart } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Orders | Admin",
  description: "Manage marketplace orders",
  robots: "noindex",
};

export default async function AdminOrdersPage() {
  const admin = await requireAdmin();

  return (
    <AdminShell user={admin}>
      <div className="mx-auto max-w-7xl py-2">
        <div className="mt-6">
          <PageHero
            eyebrow="Marketplace operations"
            title="Orders"
            description="View and manage all marketplace orders. Track payment status, refunds, and order details."
            aside={
              <div className="inline-flex w-fit items-center gap-3 rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 px-4 py-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/15 text-accent"><ShoppingCart className="h-5 w-5" /></span>
                <span>
                  <span className="block text-2xl font-semibold tabular-nums">All Orders</span>
                  <span className="block text-xs text-primary-foreground/70">Marketplace</span>
                </span>
              </div>
            }
          />
        </div>

        <AdminOrders />
      </div>
    </AdminShell>
  );
}
