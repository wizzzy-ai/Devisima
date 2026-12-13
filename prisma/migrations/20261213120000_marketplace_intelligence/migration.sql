ALTER TABLE "Product"
  ADD COLUMN "documentationSummary" TEXT,
  ADD COLUMN "seoTitle" TEXT,
  ADD COLUMN "seoDescription" TEXT;

ALTER TABLE "AssistantMessage" ADD COLUMN "modelVisible" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "ProductView_viewedAt_idx" ON "ProductView"("viewedAt");

CREATE TABLE "MarketplaceSearchDaily" (
  "day" DATE NOT NULL,
  "source" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "searches" INTEGER NOT NULL DEFAULT 0,
  "noResults" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "MarketplaceSearchDaily_pkey" PRIMARY KEY ("day", "source", "topic")
);
