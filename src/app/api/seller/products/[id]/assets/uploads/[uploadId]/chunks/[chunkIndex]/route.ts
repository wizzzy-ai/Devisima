import { NextResponse } from "next/server";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";

export const runtime = "nodejs";
export const maxDuration = 30;

class UploadUnavailableError extends Error {}
class ProductUnavailableError extends Error {}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string; uploadId: string; chunkIndex: string }> }) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id, uploadId, chunkIndex: rawIndex } = await params;
  const chunkIndex = Number(rawIndex);
  if (!Number.isSafeInteger(chunkIndex) || chunkIndex < 0 || String(chunkIndex) !== rawIndex) {
    return NextResponse.json({ message: "Invalid ZIP upload chunk." }, { status: 400 });
  }

  const upload = await db.productAssetUpload.findFirst({
    where: { id: uploadId, productId: id, sellerId: access.user.id },
    include: { product: { select: { status: true } } },
  });
  if (!upload) return NextResponse.json({ message: "ZIP upload session not found." }, { status: 404 });
  if (upload.expiresAt <= new Date()) return NextResponse.json({ message: "ZIP upload session expired. Start the upload again." }, { status: 410 });
  if (["PENDING_REVIEW", "ARCHIVED"].includes(upload.product.status)) {
    return NextResponse.json({ message: "This product cannot accept uploads in its current status." }, { status: 409 });
  }
  if (chunkIndex >= upload.chunkCount) return NextResponse.json({ message: "Invalid ZIP upload chunk." }, { status: 400 });

  const expectedSize = Math.min(upload.chunkSize, upload.sizeBytes - chunkIndex * upload.chunkSize);
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && Number(contentLength) !== expectedSize) {
    return NextResponse.json({ message: "ZIP upload chunk size did not match." }, { status: 400 });
  }

  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ message: "ZIP upload chunk is missing." }, { status: 400 });
  const chunkData = Buffer.alloc(expectedSize);
  let received = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (received + value.byteLength > expectedSize) {
        await reader.cancel();
        return NextResponse.json({ message: "ZIP upload chunk is too large." }, { status: 400 });
      }
      chunkData.set(value, received);
      received += value.byteLength;
    }
  } catch {
    return NextResponse.json({ message: "ZIP upload chunk could not be read." }, { status: 400 });
  }
  if (received !== expectedSize) return NextResponse.json({ message: "ZIP upload chunk size did not match." }, { status: 400 });

  try {
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "ProductAssetUpload" WHERE "id" = ${uploadId} FOR UPDATE`;
      const currentUpload = await tx.productAssetUpload.findFirst({
        where: { id: uploadId, productId: id, sellerId: access.user.id, expiresAt: { gt: new Date() } },
      });
      if (!currentUpload || chunkIndex >= currentUpload.chunkCount) throw new UploadUnavailableError();

      const currentProduct = await tx.product.findFirst({
        where: { id, sellerId: access.user.id },
        select: { status: true },
      });
      if (!currentProduct || ["PENDING_REVIEW", "ARCHIVED"].includes(currentProduct.status)) {
        throw new ProductUnavailableError();
      }

      await tx.productAssetUploadChunk.upsert({
        where: { uploadId_chunkIndex: { uploadId, chunkIndex } },
        create: { uploadId, chunkIndex, chunkData },
        update: { chunkData },
      });
    }, { maxWait: 10_000, timeout: 15_000 });
  } catch (error) {
    if (error instanceof UploadUnavailableError) return NextResponse.json({ message: "ZIP upload session expired. Start the upload again." }, { status: 410 });
    if (error instanceof ProductUnavailableError) return NextResponse.json({ message: "This product cannot accept uploads in its current status." }, { status: 409 });
    throw error;
  }

  return NextResponse.json({ received: true, chunkIndex });
}
