import type { PreviewKind, ProductType } from "@prisma/client";

export type AttributeInputType = "text" | "textarea" | "select" | "number" | "url" | "tags";

export interface AttributeFieldDef {
  key: string;
  label: string;
  type: AttributeInputType;
  placeholder?: string;
  options?: readonly string[];
  required?: boolean;
  maxLength?: number;
  help?: string;
}

export type PreviewMediaKind = "audio" | "video" | "image" | "lottie" | "document";

export interface CategoryProductType {
  /** ProductType enum value stored on the product. */
  productType: ProductType;
  /** Optional subtype stored in attributes.mediaKind (e.g. "music", "lottie"). */
  mediaKind?: string;
  /** Display label shown in the seller form for this option. */
  label: string;
  /** Attribute field keys rendered for this type (order preserved). */
  fields: readonly string[];
  /** Preview experience this type defaults to. */
  previewKind: PreviewKind;
  /** Which PREVIEW asset media families this type accepts. */
  acceptsPreviewMedia?: readonly PreviewMediaKind[];
}

export interface CategoryConfig {
  productTypes: readonly CategoryProductType[];
  /** Accepted PREVIEW asset extensions (public preview samples). */
  previewAccept?: { extensions: readonly string[]; maxBytes: number; maxCount: number };
  /** Extra FILE asset extensions beyond .zip for private downloads. */
  fileAccept?: { extensions: readonly string[]; maxBytes?: number };
  /** Maximum IMAGE assets (defaults to 6). */
  maxImages?: number;
}

export interface CategoryLike {
  slug: string;
  config?: unknown;
}
