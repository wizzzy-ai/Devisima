import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { productZipChunkBytes, productZipMaxBytes, productZipUploadLifetimeMs } from "@/lib/products/zip-upload";

export const runtime = "nodejs";

const uploadSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  sizeBytes: z.number().int().positive().max(productZipMaxBytes),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id } = await params;
  const parsed = uploadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Choose a valid .zip file no larger than 200 MB." }, { status: 400 });
  if (!parsed.data.fileName.toLowerCase().endsWith(".zip")) {
    return NextResponse.json({ message: "Choose a valid .zip file." }, { status: 400 });
  }

  const limit = await checkRateLimit("assetUpload", access.user.id);
  if (!limit.allowed) return NextResponse.json({ message: "Too many uploads. Please try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfter) } });

  const now = new Date();
  await db.productAssetUpload.deleteMany({ where: { expiresAt: { lte: now } } });

  const product = await db.product.findFirst({
    where: { id, sellerId: access.user.id },
    select: { id: true, status: true },
  });
  if (!product) return NextResponse.json({ message: "Product not found." }, { status: 404 });
  if (["PENDING_REVIEW", "ARCHIVED"].includes(product.status)) {
    return NextResponse.json({ message: "This product cannot accept uploads in its current status." }, { status: 409 });
  }

  const [assetCount, activeUploadCount] = await Promise.all([
    db.productAsset.count({ where: { productId: id, kind: "FILE" } }),
    db.productAssetUpload.count({ where: { sellerId: access.user.id, expiresAt: { gt: now } } }),
  ]);
  if (assetCount >= 5) return NextResponse.json({ message: "A product can have up to 5 private ZIP files." }, { status: 400 });
  if (activeUploadCount >= 3) return NextResponse.json({ message: "Finish or cancel an existing ZIP upload before starting another." }, { status: 409 });

  const chunkCount = Math.ceil(parsed.data.sizeBytes / productZipChunkBytes);
  const upload = await db.productAssetUpload.create({
    data: {
      productId: id,
      sellerId: access.user.id,
      fileName: parsed.data.fileName.replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 120),
      sizeBytes: parsed.data.sizeBytes,
      chunkSize: productZipChunkBytes,
      chunkCount,
      expiresAt: new Date(Date.now() + productZipUploadLifetimeMs),
    },
    select: { id: true },
  });

  return NextResponse.json({ uploadId: upload.id, chunkSize: productZipChunkBytes, chunkCount }, { status: 201 });
}
