import { NextResponse } from "next/server";
import { db } from "@/lib/db/prisma";
import { productDraftRetentionMilliseconds } from "@/lib/products/draft-retention";
import { removePrivateAsset } from "@/lib/products/private-storage";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("CRON_SECRET is not configured for expired draft cleanup.");
    return NextResponse.json({ message: "Draft cleanup is not configured." }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const cutoff = new Date(Date.now() - productDraftRetentionMilliseconds);
  let deletedCount = 0;
  let failedCount = 0;

  try {
    const expiredDrafts = await db.product.findMany({
      where: { status: "DRAFT", updatedAt: { lt: cutoff } },
      orderBy: { updatedAt: "asc" },
      take: 100,
      select: { id: true },
    });

    for (const draft of expiredDrafts) {
      try {
        const deleted = await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${draft.id} FOR UPDATE`;
          const currentDraft = await tx.product.findFirst({
            where: { id: draft.id, status: "DRAFT", updatedAt: { lt: cutoff } },
            select: { assets: { select: { storageKey: true } } },
          });
          if (!currentDraft) return false;

          for (const asset of currentDraft.assets) {
            if (asset.storageKey) await removePrivateAsset(asset.storageKey);
          }

          const result = await tx.product.deleteMany({
            where: { id: draft.id, status: "DRAFT", updatedAt: { lt: cutoff } },
          });
          return result.count === 1;
        }, { timeout: 30000 });
        if (deleted) deletedCount++;
      } catch (error) {
        failedCount++;
        console.error("Expired product draft cleanup failed; it will be retried", { productId: draft.id, error });
      }
    }
  } catch (error) {
    console.error("Expired product draft lookup failed", error);
    return NextResponse.json({ message: "Expired drafts could not be checked." }, { status: 500 });
  }

  return NextResponse.json(
    { deletedCount, failedCount },
    { status: failedCount ? 500 : 200 },
  );
}
