ALTER TABLE "ProductAsset"
  ADD COLUMN "contentHash" TEXT;

CREATE UNIQUE INDEX "ProductAsset_productId_contentHash_key"
  ON "ProductAsset"("productId", "contentHash");
