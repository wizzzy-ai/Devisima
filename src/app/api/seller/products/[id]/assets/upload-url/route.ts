import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";
import { createPrivateAssetUpload, isDirectPrivateUploadEnabled, PrivateAssetInputError, previewMimeTypeForFileName, sanitizePrivateAssetFileName } from "@/lib/products/private-storage";
import { productZipMaxBytes } from "@/lib/products/zip-upload";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { findProductTypeConfig, mediaKindOf, resolveCategoryConfig, type PreviewMediaKind } from "@/lib/catalog";
import { getProductFilePolicy } from "@/lib/catalog/resolve-product";
import { hydrateCategoryConfig } from "@/lib/catalog/subtypes";
import { extensionAllowed } from "@/lib/products/file-signatures";

export const runtime = "nodejs";

const uploadRequestSchema = z.object({
  kind: z.enum(["IMAGE", "FILE", "PREVIEW"]),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().max(100),
  sizeBytes: z.number().int().positive().max(2 * 1024 * 1024 * 1024),
});

const MEDIA_FAMILY: Record<PreviewMediaKind, string[]> = {
  audio: ["audio"],
  video: ["video"],
  image: ["image"],
  lottie: ["lottie"],
  document: [],
};

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id } = await params;
  const product = await db.product.findFirst({
    where: { id, sellerId: access.user.id },
    select: { id: true, status: true, productType: true, attributes: true, category: { select: { id: true, slug: true, config: true } } },
  });
  if (!product) return NextResponse.json({ message: "Product not found." }, { status: 404 });
  const hydratedCategory = await hydrateCategoryConfig(product.category);
  if (product.status === "ARCHIVED") {
    return NextResponse.json({ message: "This product cannot accept uploads in its current status." }, { status: 409 });
  }
  if (product.status === "PENDING_REVIEW") {
    await db.product.update({ where: { id }, data: { status: "DRAFT", publishedAt: null, moderationNotes: null } });
  }
  const parsed = uploadRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Choose a valid image, preview media, or product file." }, { status: 400 });
  const input = parsed.data;

  let preview: { families: string[]; maxBytes: number } | undefined;
  let previewMaxCount = 0;
  if (input.kind === "PREVIEW") {
    const config = resolveCategoryConfig(hydratedCategory);
    const accept = config.previewAccept;
    previewMaxCount = accept?.maxCount ?? 0;
    const typeConfig = findProductTypeConfig(config, product.productType, mediaKindOf(product.attributes));
    const accepted = typeConfig?.acceptsPreviewMedia?.length ? typeConfig.acceptsPreviewMedia : (["audio", "video", "image", "lottie"] as PreviewMediaKind[]);
    preview = {
      families: [...new Set(accepted.flatMap((m) => MEDIA_FAMILY[m] ?? []))],
      maxBytes: accept?.maxBytes ?? productZipMaxBytes,
    };
    if (!accept || !extensionAllowed(input.fileName, accept.extensions)) {
      return NextResponse.json({ message: "This file format is not accepted for preview uploads in this category." }, { status: 400 });
    }
    if (input.sizeBytes > preview.maxBytes) {
      return NextResponse.json({ message: `Preview files must be ${Math.floor(preview.maxBytes / (1024 * 1024))} MB or smaller.` }, { status: 400 });
    }
    if (!previewMimeTypeForFileName(input.fileName) && !input.mimeType) {
      return NextResponse.json({ message: "Choose a supported preview media file." }, { status: 400 });
    }
  }

  let filePolicy: ReturnType<typeof getProductFilePolicy> | null = null;
  if (input.kind === "FILE") {
    filePolicy = getProductFilePolicy({ productType: product.productType, attributes: product.attributes, category: hydratedCategory });
    if (!extensionAllowed(input.fileName, filePolicy.extensions)) {
      return NextResponse.json({ message: `This file format is not accepted for this product. Use: ${filePolicy.extensions.join(", ")}.` }, { status: 400 });
    }
    if (input.sizeBytes > filePolicy.maxBytes) {
      return NextResponse.json({ message: `Product files must be ${Math.floor(filePolicy.maxBytes / (1024 * 1024))} MB or smaller.` }, { status: 400 });
    }
  }

  const count = await db.productAsset.count({ where: { productId: id, kind: input.kind } });
  const maximumCount = input.kind === "IMAGE" ? 6 : input.kind === "PREVIEW" ? previewMaxCount : (filePolicy?.maxCount ?? 5);
  if (count >= maximumCount) {
    return NextResponse.json({
      message: input.kind === "IMAGE"
        ? "A product can have up to 6 images."
        : input.kind === "PREVIEW"
          ? `A product can have up to ${previewMaxCount} preview files.`
          : `A product can have up to ${filePolicy?.maxCount ?? 5} private product files.`,
    }, { status: 400 });
  }
  if (input.kind === "FILE") {
    const duplicate = await db.productAsset.findFirst({
      where: { productId: id, kind: "FILE", fileName: sanitizePrivateAssetFileName(input.fileName, "bin"), sizeBytes: input.sizeBytes },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json({ message: "A file with this filename and size is already attached. Rename the file first if it is a different version." }, { status: 409 });
    }
  }

  const limit = await checkRateLimit("assetUpload", access.user.id);
  if (!limit.allowed) return NextResponse.json({ message: "Too many uploads. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });
  try {
    if (!isDirectPrivateUploadEnabled()) return NextResponse.json({ mode: "local" });
    const mimeType = input.kind === "PREVIEW" ? (previewMimeTypeForFileName(input.fileName) || input.mimeType) : input.mimeType || "application/octet-stream";
    const plan = await createPrivateAssetUpload({
      ...input,
      mimeType,
      userId: access.user.id,
      resourceId: id,
      ...(preview ? { preview } : {}),
      ...(filePolicy ? { file: { extensions: filePolicy.extensions, maxBytes: filePolicy.maxBytes } } : {}),
    });
    if (!plan) return NextResponse.json({ mode: "local" });
    return NextResponse.json({ mode: "direct", ...plan });
  } catch (error) {
    if (error instanceof PrivateAssetInputError) return NextResponse.json({ message: error.message }, { status: 400 });
    console.error("Private product upload authorization failed", error);
    return NextResponse.json({ message: "Private upload storage is temporarily unavailable." }, { status: 503 });
  }
}
