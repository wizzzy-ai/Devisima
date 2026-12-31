import { requireSeller } from "@/lib/auth/guards";
import { redirect } from "next/navigation";
import { ProductEditor } from "@/components/seller/product-editor";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getSellerEditorCategories } from "@/lib/catalog/subtypes";
import { getMarketplaceTagCatalog } from "@/lib/catalog/tag-catalog";

export default async function NewSellerProductPage() {
  const user = await requireSeller();
  if (user.role !== "SELLER" || user.status !== "ACTIVE") redirect("/forbidden");
  const [categories, marketplaceTags] = await Promise.all([getSellerEditorCategories(), getMarketplaceTagCatalog({ limit: 3000 })]);
  return <DashboardShell user={user}><ProductEditor categories={categories} marketplaceTags={marketplaceTags} /></DashboardShell>;
}
