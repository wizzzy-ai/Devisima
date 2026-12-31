import { NextResponse } from "next/server";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";
import { removePrivateAsset } from "@/lib/products/private-storage";
import { getProductDraftError, productDraftSchema } from "@/lib/products/validation";
import { findDuplicateProductTitle } from "@/lib/products/find-duplicate-title";
import { mediaKindOf } from "@/lib/catalog";
import { resolveProductCategoryFields } from "@/lib/catalog/resolve-product";
import { hydrateCategoryConfig, resolveProductSubtype } from "@/lib/catalog/subtypes";

type Context = { params: Promise<{ id: string }> };
const nullable = (value: string | undefined) => value?.trim() || null;

export async function GET(_request: Request, { params }: Context) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id } = await params;
  const product = await db.product.findFirst({ where: { id, sellerId: access.user.id }, include: { category: true, assets: { orderBy: { createdAt: "asc" }, select: { id: true, kind: true, fileName: true, mimeType: true, sizeBytes: true, isCover: true, createdAt: true } } } });
  if (!product) return NextResponse.json({ message: "Product not found." }, { status: 404 });
  return NextResponse.json({ product });
}

export async function PATCH(request: Request, { params }: Context) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id } = await params;
  const parsed = productDraftSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: getProductDraftError(parsed.error) }, { status: 400 });
  const product = await db.product.findFirst({ where: { id, sellerId: access.user.id }, select: { id: true, status: true, attributes: true, subtypeId: true } });
  if (!product) return NextResponse.json({ message: "Product not found." }, { status: 404 });
  if (product.status === "ARCHIVED") return NextResponse.json({ message: "Archived products cannot be edited." }, { status: 409 });
  const duplicate = await findDuplicateProductTitle({ sellerId: access.user.id, title: parsed.data.title, excludeProductId: id });
  if (duplicate) {
    return NextResponse.json({
      message: `You already have a listing named "${duplicate.title}". Use a different name or open that listing to continue editing it.`,
      existingProductId: duplicate.id,
    }, { status: 409 });
  }
  const category = await db.category.findFirst({ where: { id: parsed.data.categoryId, isActive: true }, select: { id: true, slug: true, config: true } });
  if (!category) return NextResponse.json({ message: "Choose an active category." }, { status: 400 });
  // When the client omits attributes (older editors), re-validate the stored ones
  // against the (possibly new) product type so irrelevant metadata is stripped.
  const attributesInput = parsed.data.attributes ?? product.attributes;
  const subtype = await resolveProductSubtype({
    categoryId: category.id,
    mediaKind: mediaKindOf(attributesInput) ?? mediaKindOf(product.attributes),
    explicitId: parsed.data.subtypeId,
    currentSubtypeId: product.subtypeId,
  });
  if (subtype.error) return NextResponse.json({ message: subtype.error }, { status: 400 });
  const finalAttributesInput = subtype.subtype
    ? {
        ...(typeof attributesInput === "object" && attributesInput !== null && !Array.isArray(attributesInput) ? attributesInput as Record<string, unknown> : {}),
        mediaKind: subtype.subtype.key,
      }
    : attributesInput;
  const hydratedCategory = await hydrateCategoryConfig(category, { enabledOnly: true, includeKeys: [mediaKindOf(product.attributes) ?? ""] });
  const categoryFields = resolveProductCategoryFields(hydratedCategory, parsed.data.productType, finalAttributesInput, parsed.data.previewKind, { demoUrl: parsed.data.demoUrl });
  if (!categoryFields.ok) return NextResponse.json({ message: categoryFields.message }, { status: 400 });
  const updated = await db.product.updateMany({
    where: { id, sellerId: access.user.id, status: product.status },
    data: {
      title: parsed.data.title,
      shortDescription: parsed.data.shortDescription,
      description: parsed.data.description,
      price: parsed.data.price,
      compareAtPrice: parsed.data.compareAtPrice ?? null,
      productType: parsed.data.productType,
      previewKind: categoryFields.previewKind,
      attributes: categoryFields.attributes,
      subtypeId: subtype.subtype?.id ?? null,
      licenseType: parsed.data.licenseType,
      categoryId: category.id,
      technologies: parsed.data.technologies,
      features: parsed.data.features,
      framework: nullable(parsed.data.framework),
      tags: parsed.data.tags,
      requirements: parsed.data.requirements,
      demoUrl: nullable(parsed.data.demoUrl),
      githubUrl: parsed.data.githubUrl === undefined ? undefined : nullable(parsed.data.githubUrl),
      videoUrl: nullable(parsed.data.videoUrl),
      documentationUrl: nullable(parsed.data.documentationUrl),
      documentationSummary: parsed.data.documentationSummary === undefined ? undefined : nullable(parsed.data.documentationSummary),
      seoTitle: parsed.data.seoTitle === undefined ? undefined : nullable(parsed.data.seoTitle),
      seoDescription: parsed.data.seoDescription === undefined ? undefined : nullable(parsed.data.seoDescription),
      version: parsed.data.version,
      changelog: nullable(parsed.data.changelog),
      supportPeriod: nullable(parsed.data.supportPeriod),
      supportInformation: nullable(parsed.data.supportInformation),
      ...(["PUBLISHED", "PENDING_REVIEW"].includes(product.status) ? { status: "DRAFT" as const, publishedAt: null } : {}),
      moderationNotes: ["CHANGES_REQUESTED", "REJECTED", "PENDING_REVIEW"].includes(product.status) ? null : undefined,
    },
  });
  if (!updated.count) return NextResponse.json({ message: "The product changed while you were editing. Refresh and try again." }, { status: 409 });
  const message = ["PUBLISHED", "PENDING_REVIEW"].includes(product.status)
    ? "Changes saved as a draft. Submit it for review when you're ready to publish."
    : "Draft saved.";
  const status = ["PUBLISHED", "PENDING_REVIEW"].includes(product.status) ? "DRAFT" : product.status;
  return NextResponse.json({ message, status });
}

export async function DELETE(_request: Request, { params }: Context) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id } = await params;

  let result;
  try {
    result = await db.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id, sellerId: access.user.id },
        select: {
          totalSales: true,
          assets: { select: { storageKey: true } },
          _count: { select: { orderItems: true, purchases: true, downloads: true, sellerTransactions: true, reviews: true } },
        },
      });
      if (!product) return { kind: "NOT_FOUND" as const };
      if (
        product.totalSales !== 0
        || product._count.orderItems > 0
        || product._count.purchases > 0
        || product._count.downloads > 0
        || product._count.sellerTransactions > 0
        || product._count.reviews > 0
      ) {
        return { kind: "HAS_HISTORY" as const };
      }

      // Delete asset rows explicitly so database-stored image bytes are removed
      // even if the database cascade is unavailable in an older environment.
      await tx.productAsset.deleteMany({ where: { productId: id } });

      const deleted = await tx.product.deleteMany({
        where: {
          id,
          sellerId: access.user.id,
          totalSales: 0,
          orderItems: { none: {} },
          purchases: { none: {} },
          downloads: { none: {} },
          sellerTransactions: { none: {} },
          reviews: { none: {} },
        },
      });
      if (deleted.count !== 1) return { kind: "CONFLICT" as const };

      return {
        kind: "DELETED" as const,
        storageKeys: product.assets.flatMap((asset) => asset.storageKey ? [asset.storageKey] : []),
      };
    });
  } catch (error) {
    console.error("Seller product deletion failed", error);
    return NextResponse.json({ message: "We could not delete this product. Please try again." }, { status: 500 });
  }

  if (result.kind === "NOT_FOUND") return NextResponse.json({ message: "Product not found." }, { status: 404 });
  if (result.kind === "HAS_HISTORY") {
    return NextResponse.json({ message: "Products with sales or buyer history cannot be permanently deleted. Archive this product instead." }, { status: 409 });
  }
  if (result.kind === "CONFLICT") {
    return NextResponse.json({ message: "This product changed or received an order. Refresh and try again." }, { status: 409 });
  }

  let cleanupFailed = false;
  for (const storageKey of result.storageKeys) {
    try {
      await removePrivateAsset(storageKey);
    } catch (error) {
      console.error("Failed to remove private file after product deletion", { productId: id, error });
      cleanupFailed = true;
    }
  }
  if (cleanupFailed) {
    return NextResponse.json({
      message: "The product was deleted, but some stored files could not be removed. Please contact support.",
      deleted: true,
    }, { status: 500 });
  }

  return NextResponse.json({ message: "Product permanently deleted." });
}
