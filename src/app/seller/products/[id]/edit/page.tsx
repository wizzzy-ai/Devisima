import { notFound } from "next/navigation";
import { redirect } from "next/navigation";
import { requireSeller } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProductEditor } from "@/components/seller/product-editor";

export default async function EditSellerProductPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const user = await requireSeller();
  if (user.role !== "SELLER" || user.status !== "ACTIVE") redirect("/forbidden");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const requestedStep = Number(query.step);
  const initialStep = Number.isInteger(requestedStep) && requestedStep >= 0 && requestedStep < 7 ? requestedStep : 0;
  const [product, categories] = await Promise.all([db.product.findFirst({ where: { id, sellerId: user.id }, include: { category: { select: { id: true } }, assets: { orderBy: { createdAt: "asc" }, select: { id: true, kind: true, fileName: true, sizeBytes: true, isCover: true } } } }), db.category.findMany({ where: { isActive: true }, orderBy: [{ order: "asc" }, { name: "asc" }], select: { id: true, name: true } })]);
  if (!product) notFound();
  return <DashboardShell user={user}><ProductEditor product={product} categories={categories} initialStep={initialStep} /></DashboardShell>;
}
