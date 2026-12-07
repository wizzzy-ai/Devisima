import { requireAdmin } from "@/lib/auth/guards";
import { AdminReviews } from "@/components/admin/AdminReviews";
import { AdminShell } from "@/components/admin/admin-shell";
import { MessageSquare } from "lucide-react";
import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";

export const metadata: Metadata = {
  title: "Reviews | Admin",
  description: "Manage marketplace reviews",
  robots: "noindex",
};

export default async function AdminReviewsPage() {
  const admin = await requireAdmin();

  return (
    <AdminShell user={admin}>
      <div className="mx-auto max-w-7xl py-2">
        <div className="mt-6">
          <PageHero
            eyebrow="Marketplace operations"
            title="Reviews"
            description="Manage customer reviews. Verify authentic reviews, moderate inappropriate content, and handle reported reviews."
            aside={
              <div className="inline-flex w-fit items-center gap-3 rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 px-4 py-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/15 text-accent"><MessageSquare className="h-5 w-5" /></span>
                <span>
                  <span className="block text-2xl font-semibold tabular-nums">All Reviews</span>
                  <span className="block text-xs text-primary-foreground/70">Moderation</span>
                </span>
              </div>
            }
          />
        </div>

        <AdminReviews />
      </div>
    </AdminShell>
  );
}
