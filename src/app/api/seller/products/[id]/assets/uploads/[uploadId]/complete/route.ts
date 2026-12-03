import { NextResponse } from "next/server";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";
import { hasZipSignature } from "@/lib/products/zip-upload";

export const runtime = "nodejs";
export const maxDuration = 300;

class UploadUnavailableError extends Error {}
class UploadExpiredError extends Error {}
class UploadIncompleteError extends Error {}
class InvalidZipError extends Error {}
class ProductUnavailableError extends Error {}
class AssetLimitError extends Error {}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string; uploadId: string }> }) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id, uploadId } = await params;

  try {
    const asset = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "ProductAssetUpload" WHERE "id" = ${uploadId} FOR UPDATE`;
      const upload = await tx.productAssetUpload.findFirst({
        where: { id: uploadId, productId: id, sellerId: access.user.id },
      });
      if (!upload) throw new UploadUnavailableError();
      if (upload.expiresAt <= new Date()) throw new UploadExpiredError();

      await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id} AND "sellerId" = ${access.user.id} FOR UPDATE`;
      const product = await tx.product.findFirst({
        where: { id, sellerId: access.user.id },
        select: { id: true, status: true },
      });
      if (!product || ["PENDING_REVIEW", "ARCHIVED"].includes(product.status)) {
        throw new ProductUnavailableError();
      }

      const assetCount = await tx.productAsset.count({ where: { productId: id, kind: "FILE" } });
      if (assetCount >= 5) throw new AssetLimitError();
      const chunks = await tx.productAssetUploadChunk.findMany({
        where: { uploadId },
        orderBy: { chunkIndex: "asc" },
        select: { chunkIndex: true, chunkData: true },
      });
      if (chunks.length !== upload.chunkCount) throw new UploadIncompleteError();

      let totalBytes = 0;
      for (let index = 0; index < chunks.length; index += 1) {
        const chunk = chunks[index];
        const expectedSize = Math.min(upload.chunkSize, upload.sizeBytes - index * upload.chunkSize);
        if (chunk.chunkIndex !== index || chunk.chunkData.byteLength !== expectedSize) throw new UploadIncompleteError();
        totalBytes += chunk.chunkData.byteLength;
      }
      if (totalBytes !== upload.sizeBytes) throw new UploadIncompleteError();

      const firstChunk = chunks[0];
      if (!firstChunk || !hasZipSignature(firstChunk.chunkData)) throw new InvalidZipError();
      const fileData = Buffer.concat(chunks.map(({ chunkData }) => chunkData), totalBytes);

      const created = await tx.productAsset.create({
        data: {
          productId: id,
          kind: "FILE",
          storageKey: null,
          fileData,
          fileName: upload.fileName,
          mimeType: "application/zip",
          sizeBytes: upload.sizeBytes,
        },
        select: { id: true, kind: true, fileName: true, mimeType: true, sizeBytes: true, isCover: true },
      });
      if (product.status === "PUBLISHED") {
        await tx.product.update({ where: { id }, data: { status: "PENDING_REVIEW", publishedAt: null } });
      }
      await tx.productAssetUpload.delete({ where: { id: uploadId } });
      return created;
    }, { maxWait: 10_000, timeout: 300_000 });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (error) {
    if (error instanceof UploadUnavailableError) return NextResponse.json({ message: "ZIP upload session not found." }, { status: 404 });
    if (error instanceof UploadExpiredError) {
      await db.productAssetUpload.deleteMany({ where: { id: uploadId, productId: id, sellerId: access.user.id } });
      return NextResponse.json({ message: "ZIP upload session expired. Start the upload again." }, { status: 410 });
    }
    if (error instanceof UploadIncompleteError) return NextResponse.json({ message: "The ZIP upload is incomplete. Please retry the missing chunks." }, { status: 400 });
    if (error instanceof InvalidZipError) {
      await db.productAssetUpload.deleteMany({ where: { id: uploadId, productId: id, sellerId: access.user.id } });
      return NextResponse.json({ message: "Upload a valid .zip product file." }, { status: 400 });
    }
    if (error instanceof ProductUnavailableError) return NextResponse.json({ message: "This product cannot accept uploads in its current status." }, { status: 409 });
    if (error instanceof AssetLimitError) return NextResponse.json({ message: "A product can have up to 5 private ZIP files." }, { status: 400 });
    console.error("Neon product ZIP upload finalization failed", error);
    return NextResponse.json({ message: "The ZIP upload could not be finalized. Please try again." }, { status: 503 });
  }
}
