-- CreateTable
CREATE TABLE "ProductSubtype" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "productType" "ProductType" NOT NULL,
    "fields" JSONB NOT NULL DEFAULT '[]',
    "previewKind" "PreviewKind",
    "acceptsPreviewMedia" JSONB,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductSubtype_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "subtypeId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ProductSubtype_categoryId_key_key" ON "ProductSubtype"("categoryId", "key");

-- CreateIndex
CREATE INDEX "ProductSubtype_categoryId_enabled_order_idx" ON "ProductSubtype"("categoryId", "enabled", "order");

-- CreateIndex
CREATE INDEX "Product_subtypeId_idx" ON "Product"("subtypeId");

-- AddForeignKey
ALTER TABLE "ProductSubtype" ADD CONSTRAINT "ProductSubtype_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_subtypeId_fkey" FOREIGN KEY ("subtypeId") REFERENCES "ProductSubtype"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Seed the nine Audio, Video & Animation subtypes (idempotent).
INSERT INTO "ProductSubtype" ("id", "categoryId", "key", "label", "productType", "fields", "previewKind", "acceptsPreviewMedia", "enabled", "order", "createdAt", "updatedAt")
SELECT 'seed-' || v."key", c."id", v."key", v."label", v."productType"::"ProductType", v."fields"::jsonb, v."previewKind"::"PreviewKind", v."acceptsPreviewMedia"::jsonb, true, v."ord", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (VALUES
  ('music', 'Music & instrumentals', 'AUDIO', '["fileFormats","sampleRateBitDepth","duration","assetCount","licenseTerms","compatibleSoftware"]', 'AUDIO', '["audio"]', 1),
  ('sound-effects', 'Sound effects', 'AUDIO', '["fileFormats","sampleRateBitDepth","duration","assetCount","licenseTerms","compatibleSoftware"]', 'AUDIO', '["audio"]', 2),
  ('voiceover', 'Voice-over packs', 'AUDIO', '["fileFormats","sampleRateBitDepth","duration","assetCount","licenseTerms","compatibleSoftware"]', 'AUDIO', '["audio"]', 3),
  ('footage', 'Stock footage', 'VIDEO', '["fileFormats","resolution","frameRate","duration","licenseTerms","compatibleSoftware"]', 'VIDEO', '["video"]', 4),
  ('editing-template', 'Video templates', 'VIDEO', '["compatibleSoftware","fileFormats","resolution","licenseTerms"]', 'VIDEO', '["video","image"]', 5),
  ('motion-graphics', 'Motion graphics', 'ANIMATION', '["fileFormats","resolution","frameRate","duration","licenseTerms","compatibleSoftware"]', 'ANIMATION', '["video","image","lottie"]', 6),
  ('logo-animation', 'Logo animations', 'ANIMATION', '["fileFormats","resolution","frameRate","duration","licenseTerms","compatibleSoftware"]', 'ANIMATION', '["video","image","lottie"]', 7),
  ('lottie', 'Lottie animations', 'ANIMATION', '["compatibleSoftware","fileFormats","duration","assetCount","licenseTerms"]', 'ANIMATION', '["lottie","image","video"]', 8),
  ('three-d', '3D animation assets', 'ANIMATION', '["compatibleSoftware","fileFormats","resolution","licenseTerms"]', 'ANIMATION', '["video","image"]', 9)
) AS v("key", "label", "productType", "fields", "previewKind", "acceptsPreviewMedia", "ord")
JOIN "Category" c ON c."slug" = 'audio-video-animation'
ON CONFLICT ("categoryId", "key") DO NOTHING;

-- Backfill subtypeId for existing products that already store attributes.mediaKind.
UPDATE "Product" p
SET "subtypeId" = s."id"
FROM "ProductSubtype" s
WHERE p."categoryId" = s."categoryId"
  AND p."attributes"->>'mediaKind' = s."key"
  AND p."subtypeId" IS NULL;
