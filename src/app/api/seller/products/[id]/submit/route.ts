import { NextResponse } from "next/server";
import type { ProductAsset } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";
import {
  finalizePrivateAssetUpload,
  hashPrivateAsset,
  PrivateAssetInputError,
  removePrivateAsset,
  savePrivateAsset,
} from "@/lib/products/private-storage";
import { validateProductForReview } from "@/lib/products/validation";
import { notifyAdmins } from "@/lib/payouts/notifications";
import { findProductTypeConfig, mediaKindOf, resolveCategoryConfig, resolvePreviewKind } from "@/lib/catalog";
import { getProductFilePolicy } from "@/lib/catalog/resolve-product";
import { hydrateCategoryConfig } from "@/lib/catalog/subtypes";

type Context = { params: Promise<{ id: string }> };
type StoredAsset = Awaited<ReturnType<typeof savePrivateAsset>>;

const uploadTokensSchema = z.object({ uploadTokens: z.array(z.string().min(1).max(4096)).min(1).max(5) });

class ProductNotFoundError extends Error {}
class ProductStatusError extends Error {}
class ExistingDraftFileError extends Error {}
class ProductSubmissionValidationError extends Error {}
class DuplicateProductFileError extends Error {}
class ProductFileLimitError extends Error {}

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: Request, { params }: Context) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id } = await params;
  const contentType = request.headers.get("content-type") || "";
  let uploadTokens: string[] = [];
  let uploadFiles: File[] = [];

  if (contentType.includes("application/json")) {
    const parsed = uploadTokensSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ message: "The file upload authorization is invalid." }, { status: 400 });
    uploadTokens = parsed.data.uploadTokens;
  } else if (contentType.includes("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    const files = form?.getAll("files") || [];
    if (!files.length || files.some((file) => !(file instanceof File))) {
      return NextResponse.json({ message: "Choose at least one valid product file." }, { status: 400 });
    }
    if (files.length > 5) return NextResponse.json({ message: "A product can have up to 5 private product files." }, { status: 400 });
    uploadFiles = files.filter((file): file is File => file instanceof File);
  }

  const storedAssets: StoredAsset[] = [];
  const contentHashes: string[] = [];
  const uploadInputs: Array<{ token: string } | { file: File }> = uploadTokens.length
    ? uploadTokens.map((token) => ({ token }))
    : uploadFiles.map((file) => ({ file }));

  let filePolicy: ReturnType<typeof getProductFilePolicy> | null = null;
  if (uploadInputs.length) {
    const policyProduct = await db.product.findFirst({
      where: { id, sellerId: access.user.id },
      select: { productType: true, attributes: true, category: { select: { id: true, slug: true, config: true } } },
    });
    if (!policyProduct) return NextResponse.json({ message: "Product not found." }, { status: 404 });
    filePolicy = getProductFilePolicy({ ...policyProduct, category: await hydrateCategoryConfig(policyProduct.category) });
  }

  try {
    for (const input of uploadInputs) {
      let stored: StoredAsset;
      if ("token" in input) {
        stored = await finalizePrivateAssetUpload(input.token, { userId: access.user.id, resourceId: id, kind: "FILE" });
      } else {
        stored = await savePrivateAsset(input.file, "FILE", filePolicy ? { file: { extensions: filePolicy.extensions, maxBytes: filePolicy.maxBytes } } : undefined);
      }
      storedAssets.push(stored);
      contentHashes.push(await hashPrivateAsset(stored.storageKey));
    }
  } catch (error) {
    let cleanupFailed = false;
    for (const stored of storedAssets) {
      try {
        await removePrivateAsset(stored.storageKey);
      } catch (cleanupError) {
        cleanupFailed = true;
        console.error("Failed to remove product file after submission upload failure", { productId: id, cleanupError });
      }
    }
    if (cleanupFailed) {
      return NextResponse.json({ message: "The file could not be verified and its temporary file could not be removed. Please contact support." }, { status: 503 });
    }
    if (error instanceof PrivateAssetInputError) return NextResponse.json({ message: error.message }, { status: 400 });
    console.error("Product file preparation for review failed", error);
    return NextResponse.json({ message: "The file could not be verified. Please try again." }, { status: 503 });
  }

  try {
    const submitted = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id} FOR UPDATE`;
      const product = await tx.product.findFirst({
        where: { id, sellerId: access.user.id },
        include: {
          assets: { select: { id: true, kind: true, isCover: true, fileName: true, sizeBytes: true, contentHash: true, mimeType: true } },
          category: { select: { id: true, slug: true, config: true } },
        },
      });
      if (!product) throw new ProductNotFoundError();
      if (!["DRAFT", "REJECTED", "CHANGES_REQUESTED"].includes(product.status)) throw new ProductStatusError();
      if (product.status === "DRAFT" && product.assets.some((asset) => asset.kind === "FILE")) {
        throw new ExistingDraftFileError();
      }

      const existingFiles = product.assets.filter((asset) => asset.kind === "FILE");
      if (existingFiles.length + storedAssets.length > (filePolicy?.maxCount ?? 5)) throw new ProductFileLimitError();
      const createdAssets: Pick<ProductAsset, "id" | "kind" | "fileName" | "sizeBytes" | "isCover" | "mimeType">[] = [];
      for (const [index, stored] of storedAssets.entries()) {
        const contentHash = contentHashes[index];
        if (!contentHash) throw new Error("The product file checksum could not be calculated.");
        const duplicate = await tx.productAsset.findFirst({
          where: {
            productId: id,
            kind: "FILE",
            OR: [{ contentHash }, { fileName: stored.fileName, sizeBytes: stored.sizeBytes }],
          },
          select: { id: true },
        });
        if (duplicate) throw new DuplicateProductFileError();
        const created = await tx.productAsset.create({
          data: { productId: id, kind: "FILE", ...stored, contentHash },
          select: { id: true, kind: true, fileName: true, sizeBytes: true, isCover: true, mimeType: true },
        });
        createdAssets.push(created);
      }
      const files = existingFiles.length + createdAssets.length;
      const issue = validateProductForReview(
        product,
        product.assets.some((item) => item.kind === "IMAGE" && item.isCover),
        files,
      );
      if (issue) throw new ProductSubmissionValidationError(issue);

      const config = resolveCategoryConfig(await hydrateCategoryConfig(product.category, { client: tx }));
      const typeConfig = findProductTypeConfig(config, product.productType, mediaKindOf(product.attributes));
      const previewAsset = product.assets.find((asset) => asset.kind === "PREVIEW");
      const previewKind = resolvePreviewKind(typeConfig, {
        demoUrl: product.demoUrl,
        previewAssetMime: previewAsset?.mimeType ?? null,
      });

      const updated = await tx.product.updateMany({
        where: { id, sellerId: access.user.id, status: product.status },
        data: { status: "PENDING_REVIEW", publishedAt: null, moderationNotes: null, previewKind },
      });
      if (!updated.count) throw new ProductStatusError();
      await notifyAdmins(tx, {
        type: "PRODUCT_SUBMITTED",
        title: "Product submitted for review",
        body: "A seller product is awaiting moderation.",
        href: "/admin/products",
      });
      return createdAssets;
    }, { timeout: 30000 });

    return NextResponse.json({
      message: "We'll let you know once the review is complete. You can check its status under My Products.",
      assets: submitted,
    });
  } catch (error) {
    let cleanupFailed = false;
    for (const stored of storedAssets) {
      try {
        await removePrivateAsset(stored.storageKey);
      } catch (cleanupError) {
        cleanupFailed = true;
        console.error("Failed to remove file after product submission failed", { productId: id, cleanupError });
      }
    }
    if (cleanupFailed) {
      return NextResponse.json({
        message: "Submission failed and the uploaded file could not be removed. Please contact support before retrying.",
      }, { status: 503 });
    }
    if (error instanceof ProductNotFoundError) return NextResponse.json({ message: "Product not found." }, { status: 404 });
    if (error instanceof ProductStatusError) {
      return NextResponse.json({ message: "This product cannot be submitted in its current status. Refresh and try again." }, { status: 409 });
    }
    if (error instanceof ExistingDraftFileError) {
      return NextResponse.json({ message: "This draft contains an older saved file. Remove it, then choose your files again to submit." }, { status: 409 });
    }
    if (error instanceof ProductSubmissionValidationError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    if (error instanceof DuplicateProductFileError) {
      return NextResponse.json({ message: "This file is already attached to the product. Choose a different file." }, { status: 409 });
    }
    if (error instanceof ProductFileLimitError) {
      return NextResponse.json({ message: `A product can have up to ${filePolicy?.maxCount ?? 5} private product files.` }, { status: 400 });
    }
    console.error("Product submission failed", error);
    return NextResponse.json({ message: "Submission failed. Please try again." }, { status: 500 });
  }
}
