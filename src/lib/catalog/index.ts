import type { PreviewKind, ProductType } from "@prisma/client";
import { ATTRIBUTE_FIELDS } from "./fields";
import type { CategoryConfig, CategoryProductType, PreviewMediaKind } from "./types";

export type { AttributeFieldDef, AttributeInputType, CategoryConfig, CategoryLike, CategoryProductType, PreviewMediaKind } from "./types";
export { ATTRIBUTE_FIELDS, getAttributeField } from "./fields";
export { CATEGORY_DEFAULTS, resolveCategoryConfig } from "./defaults";
export {
  fileAcceptHint,
  filesStepCopy,
  mediaStepCopy,
  previewAcceptHint,
  previewSummary,
  productTypeHint,
  supportStepCopy,
  wizardNoun,
  wizardStepCopy,
  type WizardContext,
  type WizardStepCopy,
} from "./wizard-copy";

export type ProductAttributes = Record<string, string>;

/** Find the product-type option for a product, matching mediaKind when present. */
export function findProductTypeConfig(config: CategoryConfig, productType: ProductType, mediaKind?: string | null): CategoryProductType | undefined {
  const candidates = config.productTypes.filter((t) => t.productType === productType);
  if (!candidates.length) return undefined;
  return candidates.find((t) => t.mediaKind === mediaKind) ?? candidates.find((t) => !t.mediaKind) ?? candidates[0];
}

export function mediaKindOf(attributes: unknown): string | null {
  if (typeof attributes !== "object" || attributes === null || Array.isArray(attributes)) return null;
  const value = (attributes as Record<string, unknown>).mediaKind;
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 60) : null;
}

const URL_ATTRIBUTE_KEYS = new Set(["prototypeUrl"]);

/**
 * Keep only attribute keys declared for the selected product type, coerce values
 * to strings, enforce per-field length limits and URL schemes. Returns null when
 * a required field is missing (caller maps key -> label for the error message).
 */
export function sanitizeAttributes(
  typeConfig: CategoryProductType | undefined,
  input: unknown,
): { attributes: ProductAttributes; missing: string[] } {
  const attributes: ProductAttributes = {};
  const missing: string[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) return { attributes, missing };
  const source = input as Record<string, unknown>;
  const allowed = new Set(typeConfig?.fields ?? []);
  allowed.add("mediaKind");
  for (const [key, raw] of Object.entries(source)) {
    if (!allowed.has(key)) continue;
    if (raw === null || raw === undefined) continue;
    let value = "";
    if (typeof raw === "string") value = raw;
    else if (typeof raw === "number" && Number.isFinite(raw)) value = String(raw);
    else if (typeof raw === "boolean") value = raw ? "true" : "false";
    else if (Array.isArray(raw)) value = raw.filter((v): v is string => typeof v === "string").join(", ");
    else continue;
    value = value.trim();
    if (!value) continue;
    const def = ATTRIBUTE_FIELDS[key];
    const maxLength = def?.maxLength ?? 4000;
    value = value.slice(0, maxLength);
    if (URL_ATTRIBUTE_KEYS.has(key) && !/^https?:\/\//i.test(value)) continue;
    attributes[key] = value;
  }
  if (typeConfig?.mediaKind) attributes.mediaKind = typeConfig.mediaKind;
  else delete attributes.mediaKind;
  for (const key of typeConfig?.fields ?? []) {
    const def = ATTRIBUTE_FIELDS[key];
    if (def?.required && !attributes[key]) missing.push(def.label);
  }
  return { attributes, missing };
}

/** Attribute keys that are URL-typed and should render as links on the product page. */
export function isUrlAttribute(key: string) {
  return URL_ATTRIBUTE_KEYS.has(key);
}

/**
 * Resolve the effective preview kind. An uploaded PREVIEW media asset wins over
 * the type default (e.g. a music product with a video sample shows video).
 */
export function resolvePreviewKind(
  typeConfig: CategoryProductType | undefined,
  options: { demoUrl?: string | null; previewAssetMime?: string | null; requested?: PreviewKind | null },
): PreviewKind {
  const mime = options.previewAssetMime ?? "";
  if (mime.startsWith("audio/")) return "AUDIO";
  if (mime.startsWith("video/")) return "VIDEO";
  if (/lottie|\.json$/i.test(mime) || mime.includes("json")) return "ANIMATION";
  const fallback = typeConfig?.previewKind ?? "NONE";
  if (fallback === "WEBSITE" && !options.demoUrl) {
    return options.previewAssetMime ? "IMAGE_GALLERY" : "NONE";
  }
  if (options.requested && PREVIEW_KINDS_FALLBACK.has(options.requested)) {
    // Requested kind must be compatible with the type's declared preview kind.
    if (options.requested === fallback || fallback === "NONE" || options.requested === "IMAGE_GALLERY") return options.requested;
  }
  return fallback;
}

const PREVIEW_KINDS_FALLBACK = new Set<PreviewKind>(["NONE", "WEBSITE", "MOBILE_APP", "AUDIO", "VIDEO", "ANIMATION", "IMAGE_GALLERY", "CODE_DOCS"]);

/** Preview kinds a product type is allowed to use (for validation). */
export function allowedPreviewKinds(config: CategoryConfig, productType: ProductType, mediaKind?: string | null): Set<PreviewKind> {
  const typeConfig = findProductTypeConfig(config, productType, mediaKind);
  const kinds = new Set<PreviewKind>(["NONE", "IMAGE_GALLERY"]);
  if (typeConfig?.previewKind) kinds.add(typeConfig.previewKind);
  // Media types may also present audio/video/image depending on uploaded samples.
  if (typeConfig?.acceptsPreviewMedia?.length) {
    for (const media of typeConfig.acceptsPreviewMedia) {
      if (media === "audio") kinds.add("AUDIO");
      if (media === "video") kinds.add("VIDEO");
      if (media === "image" || media === "lottie") kinds.add("IMAGE_GALLERY");
      if (media === "lottie") kinds.add("ANIMATION");
    }
  }
  if (typeConfig?.fields.includes("prototypeUrl") || typeConfig?.previewKind === "WEBSITE") kinds.add("WEBSITE");
  return kinds;
}

/** Classify a preview asset by mime type into a PreviewMediaKind. */
export function classifyPreviewMedia(mimeType: string, fileName?: string): PreviewMediaKind | null {
  const mime = mimeType.toLowerCase();
  const ext = fileName?.toLowerCase().match(/\.([a-z0-9]{1,8})$/)?.[1] ?? "";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  if (mime === "image/svg+xml" || ext === "svg") return "image";
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/json" || ext === "json") return "lottie";
  return null;
}
