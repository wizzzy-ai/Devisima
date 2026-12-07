import { requireAdmin } from "@/lib/auth/guards";
import { AdminFeatured } from "@/components/admin/AdminFeatured";
import { AdminShell } from "@/components/admin/admin-shell";
import { Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";

export const metadata: Metadata = {
  title: "Featured Products | Admin",
  description: "Manage featured marketplace products",
  robots: "noindex",
};

export default async function AdminFeaturedPage() {
  const admin = await requireAdmin();

  return (
    <AdminShell user={admin}>
      <div className="mx-auto max-w-7xl py-2">
        <div className="mt-6">
          <PageHero
            eyebrow="Marketplace curation"
            title="Featured Products"
            description="Highlight top-quality products on the marketplace homepage. Manage featured products to drive visibility and sales."
            aside={
              <div className="inline-flex w-fit items-center gap-3 rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 px-4 py-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/15 text-accent"><Sparkles className="h-5 w-5" /></span>
                <span>
                  <span className="block text-2xl font-semibold tabular-nums">Featured</span>
                  <span className="block text-xs text-primary-foreground/70">Curation</span>
                </span>
              </div>
            }
          />
        </div>

        <AdminFeatured />
      </div>
    </AdminShell>
  );
}
