import type { PreviewKind, ProductType } from "@prisma/client";
import {
  allowedPreviewKinds,
  findProductTypeConfig,
  mediaKindOf,
  resolveCategoryConfig,
  resolvePreviewKind,
  sanitizeAttributes,
  type PreviewMediaKind,
} from "./index";
import type { CategoryLike } from "./types";

export type CategoryFieldResolution =
  | { ok: true; attributes: Record<string, string>; previewKind: PreviewKind }
  | { ok: false; message: string };

/**
 * Validate and normalize category-aware fields for a product payload.
 * Strips attributes not declared for the selected product type and derives
 * the preview kind from the category configuration.
 */
export function resolveProductCategoryFields(
  category: CategoryLike,
  productType: ProductType,
  attributesInput: unknown,
  requestedPreviewKind?: PreviewKind | null,
  options: { demoUrl?: string | null; previewAssetMime?: string | null } = {},
): CategoryFieldResolution {
  const config = resolveCategoryConfig(category);
  const mediaKind = mediaKindOf(attributesInput);
  const typeConfig = findProductTypeConfig(config, productType, mediaKind);
  if (!typeConfig) {
    return { ok: false, message: "This product type is not available for the selected category." };
  }
  const { attributes, missing } = sanitizeAttributes(typeConfig, attributesInput);
  if (missing.length) {
    return { ok: false, message: `Complete the required fields: ${missing.join(", ")}.` };
  }
  const allowed = allowedPreviewKinds(config, productType, attributes.mediaKind ?? mediaKind);
  const previewKind = requestedPreviewKind && allowed.has(requestedPreviewKind)
    ? requestedPreviewKind
    : resolvePreviewKind(typeConfig, { demoUrl: options.demoUrl, previewAssetMime: options.previewAssetMime, requested: requestedPreviewKind ?? null });
  return { ok: true, attributes, previewKind: allowed.has(previewKind) ? previewKind : typeConfig.previewKind };
}

const AUDIO_FILE_EXTS = [".mp3", ".wav", ".flac", ".ogg", ".aiff", ".m4a"];
const VIDEO_FILE_EXTS = [".mp4", ".webm", ".mov", ".m4v"];
const ANIMATION_FILE_EXTS = [".json", ".svg"];
const DESIGN_FILE_EXTS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".json", ".fig", ".sketch", ".psd", ".ai", ".xd", ".pen", ".pdf", ".blend", ".aep"];

export interface ProductFilePolicy {
  /** Accepted FILE asset extensions (lowercase, with dot). Always includes .zip when allowed. */
  extensions: string[];
  /** Max bytes per purchased file. */
  maxBytes: number;
  /** Max FILE assets per product. */
  maxCount: number;
}

/**
 * Downloadable-file constraints for the product's FILE assets, derived from the
 * category's fileAccept config narrowed to the selected product type.
 * Categories without fileAccept keep the legacy ZIP-only behaviour.
 */
export function getProductFilePolicy(product: {
  productType: ProductType;
  attributes: unknown;
  category: CategoryLike;
}): ProductFilePolicy {
  const config = resolveCategoryConfig(product.category);
  const accept = config.fileAccept;
  const maxCount = 5;
  if (!accept?.extensions.length) {
    return { extensions: [".zip"], maxBytes: 200 * 1024 * 1024, maxCount };
  }
  const allowed = new Set(accept.extensions.map((e) => e.toLowerCase()));
  let mediaExts: string[] = [];
  if (product.productType === "AUDIO") mediaExts = AUDIO_FILE_EXTS;
  else if (product.productType === "VIDEO") mediaExts = VIDEO_FILE_EXTS;
  else if (product.productType === "ANIMATION") mediaExts = [...VIDEO_FILE_EXTS, ...ANIMATION_FILE_EXTS];
  else if (["DESIGN_ASSET", "TEMPLATE", "UI_COMPONENT"].includes(product.productType)) mediaExts = DESIGN_FILE_EXTS;
  const extensions = [".zip", ...mediaExts].filter((ext) => allowed.has(ext));
  return {
    extensions: extensions.length ? [...new Set(extensions)] : [".zip"],
    maxBytes: accept.maxBytes ?? 200 * 1024 * 1024,
    maxCount,
  };
}

const MEDIA_FAMILY: Record<PreviewMediaKind, string[]> = {
  audio: ["audio"],
  video: ["video"],
  image: ["image"],
  lottie: ["lottie"],
  document: [],
};

export interface PreviewUploadPolicy {
  /** Max PREVIEW assets allowed for this product. */
  maxCount: number;
  /** Max bytes per preview file. */
  maxBytes: number;
  /** Accepted file extensions (lowercase, with dot). */
  extensions: string[];
  /** Signature families the uploaded bytes may detect as. */
  families: string[];
}

/** Upload constraints for PREVIEW assets derived from the product's category config. */
export function getPreviewUploadPolicy(product: {
  productType: ProductType;
  attributes: unknown;
  category: CategoryLike;
}): PreviewUploadPolicy {
  const config = resolveCategoryConfig(product.category);
  const accept = config.previewAccept;
  const typeConfig = findProductTypeConfig(config, product.productType, mediaKindOf(product.attributes));
  const accepted: PreviewMediaKind[] = typeConfig?.acceptsPreviewMedia?.length ? [...typeConfig.acceptsPreviewMedia] : ["audio", "video", "image", "lottie"];
  return {
    maxCount: accept?.maxCount ?? 0,
    maxBytes: accept?.maxBytes ?? 200 * 1024 * 1024,
    extensions: accept?.extensions ? [...accept.extensions] : [],
    families: [...new Set(accepted.flatMap((m) => MEDIA_FAMILY[m] ?? []))],
  };
}
