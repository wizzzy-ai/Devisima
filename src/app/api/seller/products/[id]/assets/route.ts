import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";
import { finalizePrivateAssetUpload, hashPrivateAsset, isDirectPrivateUploadEnabled, PrivateAssetInputError, readProductAsset, removePrivateAsset, savePrivateAsset } from "@/lib/products/private-storage";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getPreviewUploadPolicy, getProductFilePolicy } from "@/lib/catalog/resolve-product";
import { hydrateCategoryConfig } from "@/lib/catalog/subtypes";
import { extensionAllowed } from "@/lib/products/file-signatures";

export const runtime = "nodejs";
export const maxDuration = 300;

type Context = { params: Promise<{ id: string }> };
const finalizeSchema = z.object({
  uploadToken: z.string().min(1).max(4096),
  kind: z.enum(["IMAGE", "FILE", "PREVIEW"]),
  isCover: z.boolean().optional(),
});
class AssetLimitError extends Error {}
class ProductStatusChangedError extends Error {}
class DuplicateAssetError extends Error {}

export async function POST(request: Request, { params }: Context) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id } = await params;
  const product = await db.product.findFirst({
    where: { id, sellerId: access.user.id },
    include: { _count: { select: { assets: true } }, category: { select: { id: true, slug: true, config: true } } },
  });
  if (!product) return NextResponse.json({ message: "Product not found." }, { status: 404 });
  const hydratedCategory = await hydrateCategoryConfig(product.category);
  if (product.status === "ARCHIVED") return NextResponse.json({ message: "This product cannot accept uploads in its current status." }, { status: 409 });
  if (product.status === "PENDING_REVIEW") {
    await db.product.update({ where: { id }, data: { status: "DRAFT", publishedAt: null, moderationNotes: null } });
  }
  const directFinalize = request.headers.get("content-type")?.includes("application/json") === true;
  if (!directFinalize) {
    try {
      if (isDirectPrivateUploadEnabled()) {
        return NextResponse.json({ message: "Upload directly through the authorized storage URL." }, { status: 413 });
      }
    } catch (error) {
      console.error("Private product storage is unavailable", error);
      return NextResponse.json({ message: "Private upload storage is temporarily unavailable." }, { status: 503 });
    }
  }
  const parsed = directFinalize ? finalizeSchema.safeParse(await request.json().catch(() => null)) : null;
  if (directFinalize && !parsed?.success) return NextResponse.json({ message: "The upload authorization is invalid." }, { status: 400 });
  const form = directFinalize ? null : await request.formData().catch(() => null);
  const file = form?.get("file");
  const kind = directFinalize ? (parsed?.success ? parsed.data.kind : null) : form?.get("kind");
  if ((kind !== "IMAGE" && kind !== "FILE" && kind !== "PREVIEW") || (!directFinalize && !(file instanceof File))) {
    return NextResponse.json({ message: "Choose a valid image, preview media, or product file." }, { status: 400 });
  }
  if (kind === "FILE" && product.status === "DRAFT") {
    return NextResponse.json({ message: "Draft product files are not stored. Submit your product with the files selected to upload them." }, { status: 409 });
  }
  const previewPolicy = kind === "PREVIEW"
    ? getPreviewUploadPolicy({ productType: product.productType, attributes: product.attributes, category: hydratedCategory })
    : null;
  const filePolicy = kind === "FILE"
    ? getProductFilePolicy({ productType: product.productType, attributes: product.attributes, category: hydratedCategory })
    : null;
  if (kind === "PREVIEW" && !directFinalize && file instanceof File) {
    if (previewPolicy && previewPolicy.extensions.length && !extensionAllowed(file.name, previewPolicy.extensions)) {
      return NextResponse.json({ message: "This file format is not accepted for preview uploads in this category." }, { status: 400 });
    }
    if (previewPolicy && file.size > previewPolicy.maxBytes) {
      return NextResponse.json({ message: `Preview files must be ${Math.floor(previewPolicy.maxBytes / (1024 * 1024))} MB or smaller.` }, { status: 400 });
    }
  }
  const count = await db.productAsset.count({ where: { productId: id, kind } });
  const maximumCount = kind === "IMAGE" ? 6 : kind === "PREVIEW" ? (previewPolicy?.maxCount ?? 0) : (filePolicy?.maxCount ?? 5);
  if (count >= maximumCount) {
    return NextResponse.json({ message: kind === "IMAGE" ? "A product can have up to 6 images." : kind === "PREVIEW" ? `A product can have up to ${maximumCount} preview files.` : `A product can have up to ${maximumCount} private product files.` }, { status: 400 });
  }

  const limit = await checkRateLimit("assetUpload", access.user.id);
  if (!limit.allowed) return NextResponse.json({ message: "Too many uploads. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });

  let stored: Awaited<ReturnType<typeof savePrivateAsset>>;
  let imageData: Uint8Array | null = null;
  let contentHash: string | null = null;
  try {
    if (directFinalize && parsed?.success) {
      stored = await finalizePrivateAssetUpload(parsed.data.uploadToken, { userId: access.user.id, resourceId: id, kind });
    } else if (file instanceof File) {
      stored = await savePrivateAsset(file, kind, previewPolicy ? { maxBytes: previewPolicy.maxBytes, families: previewPolicy.families } : filePolicy ? { file: { extensions: filePolicy.extensions, maxBytes: filePolicy.maxBytes } } : undefined);
    } else {
      return NextResponse.json({ message: "Choose a valid image, preview media, or product file." }, { status: 400 });
    }
  } catch (error) {
    if (error instanceof PrivateAssetInputError || (!directFinalize && error instanceof Error)) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    console.error("Private product upload finalization failed", error);
    return NextResponse.json({ message: "The upload could not be verified. Please try again." }, { status: 503 });
  }
  if (kind === "IMAGE") {
    try {
      imageData = stored.fileData ?? await readProductAsset({ storageKey: stored.storageKey, fileData: null });
    } catch (error) {
      await removePrivateAsset(stored.storageKey).catch((cleanupError) => console.error("Failed to remove product image after database read failure", cleanupError));
      console.error("Product image could not be read for database storage", error);
      return NextResponse.json({ message: "The image could not be prepared for storage. Please try again." }, { status: 503 });
    }
  }
  if (kind === "FILE") {
    try {
      contentHash = await hashPrivateAsset(stored.storageKey);
    } catch (error) {
      await removePrivateAsset(stored.storageKey).catch((cleanupError) => console.error("Failed to remove product file after checksum failure", cleanupError));
      console.error("Private product file checksum failed", error);
      return NextResponse.json({ message: "The uploaded file could not be verified. Please try again." }, { status: 503 });
    }
  }
  try {
    const asset = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id} FOR UPDATE`;
      const currentProduct = await tx.product.findUnique({ where: { id }, select: { status: true } });
      if (!currentProduct || ["PENDING_REVIEW", "ARCHIVED"].includes(currentProduct.status)) {
        throw new ProductStatusChangedError();
      }
      const currentAssetCount = await tx.productAsset.count({ where: { productId: id, kind } });
      if (currentAssetCount >= (kind === "IMAGE" ? 6 : kind === "PREVIEW" ? (previewPolicy?.maxCount ?? 0) : (filePolicy?.maxCount ?? 5))) throw new AssetLimitError();
      if (kind === "FILE") {
        const fileHash = contentHash;
        if (!fileHash) throw new Error("The product file checksum could not be calculated.");
        const duplicateByHash = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id" FROM "ProductAsset"
          WHERE "productId" = ${id} AND "kind" = 'FILE' AND "contentHash" = ${fileHash}
          LIMIT 1
        `;
        const duplicateByName = await tx.productAsset.findFirst({
          where: { productId: id, kind: "FILE", fileName: stored.fileName, sizeBytes: stored.sizeBytes },
          select: { id: true },
        });
        if (duplicateByHash.length > 0 || duplicateByName) throw new DuplicateAssetError();
      }
      if (kind === "IMAGE") {
        const alreadyHasCover = await tx.productAsset.count({ where: { productId: id, kind: "IMAGE", isCover: true } });
        const isCover = (directFinalize && parsed?.success ? parsed.data.isCover : form?.get("isCover") === "true") || alreadyHasCover === 0;
        if (isCover) await tx.productAsset.updateMany({ where: { productId: id, kind: "IMAGE" }, data: { isCover: false } });
        const created = await tx.productAsset.create({ data: { productId: id, kind, ...stored, storageKey: null, fileData: imageData, isCover } });
        const images = await tx.productAsset.findMany({ where: { productId: id, kind: "IMAGE" }, orderBy: [{ isCover: "desc" }, { createdAt: "asc" }], select: { id: true } });
        await tx.product.update({ where: { id }, data: { images: images.map((image) => `/api/products/assets/${image.id}`), ...(currentProduct.status === "PUBLISHED" ? { status: "PENDING_REVIEW", publishedAt: null } : {}) } });
        return created;
      }
      const created = await tx.productAsset.create({ data: { productId: id, kind, ...stored } });
      if (contentHash) {
        await tx.$executeRaw`UPDATE "ProductAsset" SET "contentHash" = ${contentHash} WHERE "id" = ${created.id}`;
      }
      if (currentProduct.status === "PUBLISHED") await tx.product.update({ where: { id }, data: { status: "PENDING_REVIEW", publishedAt: null } });
      return created;
    }, { maxWait: 15000, timeout: 60000 });
    if (kind === "IMAGE") await removePrivateAsset(stored.storageKey).catch((error) => console.error("Stored database image but could not remove temporary object", error));
    return NextResponse.json({ asset: { id: asset.id, kind: asset.kind, fileName: asset.fileName, mimeType: asset.mimeType, sizeBytes: asset.sizeBytes, isCover: asset.isCover } }, { status: 201 });
  } catch (error) {
    let cleanupFailed = false;
    try {
      await removePrivateAsset(stored.storageKey);
    } catch (cleanupError) {
      cleanupFailed = true;
      console.error("Failed to remove uncommitted product asset", cleanupError);
    }
    if (cleanupFailed) {
      return NextResponse.json({ message: "The asset could not be saved and its temporary storage object could not be removed. Please contact support before retrying." }, { status: 503 });
    }
    if (error instanceof DuplicateAssetError) {
      return NextResponse.json({ message: "This product file is already attached. The duplicate was discarded." }, { status: 409 });
    }
    if (error instanceof AssetLimitError) return NextResponse.json({ message: `A product can have up to ${kind === "IMAGE" ? "6 images" : kind === "PREVIEW" ? `${previewPolicy?.maxCount ?? 0} preview files` : `${filePolicy?.maxCount ?? 5} private product files`}.` }, { status: 400 });
    if (error instanceof ProductStatusChangedError) return NextResponse.json({ message: "This product cannot accept uploads in its current status." }, { status: 409 });
    console.error("Product asset metadata save failed", error);
    return NextResponse.json({ message: "The upload could not be saved. Try again." }, { status: 500 });
  }
}
