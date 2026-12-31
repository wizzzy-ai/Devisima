import type { Prisma, PreviewKind, ProductType } from "@prisma/client";
import { db } from "@/lib/db/prisma";
import { resolveCategoryConfig } from "./defaults";
import type { CategoryLike, CategoryProductType, PreviewMediaKind } from "./types";

/**
 * Database-backed product subtypes.
 *
 * A ProductSubtype row is the persistent form of a "mediaKind" entry in
 * Category.config.productTypes. Subtypes are merged into the resolved category
 * config at read time so the seller editor, validation and file policies all
 * keep working through the existing CategoryProductType shape.
 */

export interface ProductSubtypeRow {
  id: string;
  categoryId: string;
  key: string;
  label: string;
  productType: ProductType;
  fields: unknown;
  previewKind: PreviewKind | null;
  acceptsPreviewMedia: unknown;
  enabled: boolean;
  order: number;
}

const MEDIA_KIND_SET = new Set<PreviewMediaKind>(["audio", "video", "image", "lottie", "document"]);

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim().length > 0).map((v) => v.trim().slice(0, 60)) : [];
}

function mediaKindList(value: unknown): PreviewMediaKind[] | undefined {
  const list = stringList(value).filter((v): v is PreviewMediaKind => MEDIA_KIND_SET.has(v as PreviewMediaKind));
  return list.length ? list : undefined;
}

/** Map a database subtype row to the CategoryProductType shape used everywhere. */
export function subtypeToProductType(row: Pick<ProductSubtypeRow, "key" | "label" | "productType" | "fields" | "previewKind" | "acceptsPreviewMedia">): CategoryProductType {
  return {
    productType: row.productType,
    mediaKind: row.key,
    label: row.label,
    fields: stringList(row.fields),
    previewKind: row.previewKind ?? "NONE",
    acceptsPreviewMedia: mediaKindList(row.acceptsPreviewMedia),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Build the config object to hand to resolveCategoryConfig: stored config keys
 * preserved, productTypes replaced by non-subtype entries plus the DB subtypes.
 * When a category has DB subtypes they are the source of truth for mediaKind
 * entries; config-defined mediaKind entries are superseded.
 */
export function categoryConfigWithSubtypes(category: CategoryLike, rows: readonly ProductSubtypeRow[]): Record<string, unknown> {
  const base = resolveCategoryConfig(category);
  const generic = base.productTypes.filter((t) => !t.mediaKind);
  const merged: CategoryProductType[] = [...generic, ...rows.map(subtypeToProductType)];
  const stored = isRecord(category.config) ? category.config : {};
  return { ...stored, productTypes: merged };
}

type SubtypeClient = Prisma.TransactionClient;

export async function getCategorySubtypes(categoryId: string, options: { enabledOnly?: boolean; client?: SubtypeClient } = {}): Promise<ProductSubtypeRow[]> {
  return (options.client ?? db).productSubtype.findMany({
    where: { categoryId, ...(options.enabledOnly ? { enabled: true } : {}) },
    orderBy: [{ order: "asc" }, { label: "asc" }],
  });
}

export async function getSubtypesForCategories(categoryIds: string[], options: { enabledOnly?: boolean; client?: SubtypeClient } = {}): Promise<ProductSubtypeRow[]> {
  if (!categoryIds.length) return [];
  return (options.client ?? db).productSubtype.findMany({
    where: { categoryId: { in: categoryIds }, ...(options.enabledOnly ? { enabled: true } : {}) },
    orderBy: [{ order: "asc" }, { label: "asc" }],
  });
}

/**
 * Return a CategoryLike whose config.productTypes includes DB subtypes, for use
 * with resolveCategoryConfig / resolveProductCategoryFields / file policies.
 */
export async function hydrateCategoryConfig(
  category: { id?: string | null; slug: string; config?: unknown },
  options: { enabledOnly?: boolean; includeKeys?: string[]; client?: SubtypeClient } = {},
): Promise<CategoryLike> {
  if (!category.id) return { slug: category.slug, config: category.config };
  const rows = await getCategorySubtypes(category.id, { client: options.client });
  const filtered = rows.filter((row) =>
    options.enabledOnly ? row.enabled || (options.includeKeys ?? []).includes(row.key) : true,
  );
  if (!filtered.length) return { slug: category.slug, config: category.config };
  return { slug: category.slug, config: categoryConfigWithSubtypes(category, filtered) };
}

export async function findProductSubtype(categoryId: string, key: string, client: SubtypeClient = db): Promise<ProductSubtypeRow | null> {
  return client.productSubtype.findFirst({ where: { categoryId, key } });
}

/**
 * Resolve which ProductSubtype a product payload refers to.
 * Prefers an explicit subtypeId; otherwise links via attributes.mediaKind so
 * existing products are backfilled automatically. Disabled subtypes are only
 * accepted when they are the product's current assignment.
 */
export async function resolveProductSubtype(input: {
  categoryId: string;
  mediaKind?: string | null;
  explicitId?: string | null;
  currentSubtypeId?: string | null;
  client?: SubtypeClient;
}): Promise<{ subtype: ProductSubtypeRow | null; error?: string }> {
  const client = input.client ?? db;
  if (input.explicitId) {
    const row = await client.productSubtype.findFirst({
      where: { id: input.explicitId, categoryId: input.categoryId },
    });
    if (!row) return { subtype: null, error: "The selected subtype is not available for this category." };
    if (!row.enabled && row.id !== input.currentSubtypeId) {
      return { subtype: null, error: "This subtype is no longer available for new products." };
    }
    return { subtype: row };
  }
  const key = input.mediaKind?.trim();
  if (!key) return { subtype: null };
  const row = await findProductSubtype(input.categoryId, key, client);
  if (row && (row.enabled || row.id === input.currentSubtypeId)) return { subtype: row };
  return { subtype: null };
}

/**
 * Categories for the seller product editor with DB subtypes merged into each
 * category's config.productTypes. Disabled subtypes are hidden except the one
 * currently assigned to the product being edited.
 */
export async function getSellerEditorCategories(options: { includeSubtypeId?: string | null } = {}) {
  const categories = await db.category.findMany({
    where: { isActive: true },
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { id: true, name: true, slug: true, config: true },
  });
  const rows = await getSubtypesForCategories(categories.map((category) => category.id));
  const byCategory = new Map<string, ProductSubtypeRow[]>();
  for (const row of rows) {
    const list = byCategory.get(row.categoryId) ?? [];
    list.push(row);
    byCategory.set(row.categoryId, list);
  }
  return categories.map((category) => {
    const visible = (byCategory.get(category.id) ?? []).filter((row) => row.enabled || row.id === options.includeSubtypeId);
    if (!visible.length) return category;
    return { ...category, config: categoryConfigWithSubtypes(category, visible) };
  });
}

/** Display label for a product's subtype, falling back to attributes.mediaKind. */
export async function getProductSubtypeLabel(product: {
  categoryId: string;
  subtype?: { label: string } | null;
  attributes?: unknown;
}): Promise<string | null> {
  if (product.subtype?.label) return product.subtype.label;
  if (typeof product.attributes !== "object" || product.attributes === null || Array.isArray(product.attributes)) return null;
  const mediaKind = (product.attributes as Record<string, unknown>).mediaKind;
  if (typeof mediaKind !== "string" || !mediaKind.trim()) return null;
  const row = await db.productSubtype.findFirst({
    where: { categoryId: product.categoryId, key: mediaKind.trim().slice(0, 60) },
    select: { label: true },
  });
  return row?.label ?? null;
}
