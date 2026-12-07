import { requireAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { AdminCategories } from "@/components/admin/AdminCategories";
import { AdminShell } from "@/components/admin/admin-shell";
import { Layers } from "lucide-react";
import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";

export const metadata: Metadata = {
  title: "Categories | Admin",
  description: "Manage marketplace categories",
  robots: "noindex",
};

export default async function AdminCategoriesPage() {
  const admin = await requireAdmin();

  const categories = await db.category.findMany({
    orderBy: [{ order: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: { products: true },
      },
    },
  });

  return (
    <AdminShell user={admin}>
      <div className="mx-auto max-w-7xl py-2">
        <div className="mt-6">
          <PageHero
            eyebrow="Marketplace organization"
            title="Categories"
            description="Manage marketplace categories to help buyers discover products. Organize, edit, and control category visibility."
            aside={
              <div className="inline-flex w-fit items-center gap-3 rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 px-4 py-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/15 text-accent"><Layers className="h-5 w-5" /></span>
                <span>
                  <span className="block text-2xl font-semibold tabular-nums">{categories.length}</span>
                  <span className="block text-xs text-primary-foreground/70">Total categories</span>
                </span>
              </div>
            }
          />
        </div>

        <AdminCategories categories={categories} />
      </div>
    </AdminShell>
  );
}
