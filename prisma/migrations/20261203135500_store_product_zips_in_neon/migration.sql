ALTER TABLE "ProductAsset"
  ALTER COLUMN "storageKey" DROP NOT NULL,
  ADD COLUMN "fileData" BYTEA,
  ADD CONSTRAINT "ProductAsset_storage_location_check"
    CHECK (
      ("storageKey" IS NOT NULL AND "fileData" IS NULL)
      OR ("storageKey" IS NULL AND "fileData" IS NOT NULL)
    );

CREATE TABLE "ProductAssetUpload" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "sellerId" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "chunkSize" INTEGER NOT NULL,
  "chunkCount" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductAssetUpload_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProductAssetUploadChunk" (
  "uploadId" TEXT NOT NULL,
  "chunkIndex" INTEGER NOT NULL,
  "chunkData" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductAssetUploadChunk_pkey" PRIMARY KEY ("uploadId", "chunkIndex")
);

CREATE INDEX "ProductAssetUpload_productId_expiresAt_idx" ON "ProductAssetUpload"("productId", "expiresAt");
CREATE INDEX "ProductAssetUpload_sellerId_expiresAt_idx" ON "ProductAssetUpload"("sellerId", "expiresAt");
CREATE INDEX "ProductAssetUpload_expiresAt_idx" ON "ProductAssetUpload"("expiresAt");

ALTER TABLE "ProductAssetUpload"
  ADD CONSTRAINT "ProductAssetUpload_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ProductAssetUpload_sellerId_fkey"
    FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductAssetUploadChunk"
  ADD CONSTRAINT "ProductAssetUploadChunk_uploadId_fkey"
    FOREIGN KEY ("uploadId") REFERENCES "ProductAssetUpload"("id") ON DELETE CASCADE ON UPDATE CASCADE;
