import { NextResponse } from "next/server";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";
import { removePrivateAsset } from "@/lib/products/private-storage";

type Context = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function DELETE(_request: Request, { params }: Context) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id } = await params;

  try {
    const result = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Product" WHERE "id" = ${id} FOR UPDATE`;
      const product = await tx.product.findFirst({
        where: { id, sellerId: access.user.id },
        select: {
          status: true,
          assets: { where: { kind: "FILE" }, select: { storageKey: true } },
        },
      });
      if (!product) return { kind: "NOT_FOUND" as const };
      if (product.status !== "DRAFT") return { kind: "NOT_DRAFT" as const };

      for (const asset of product.assets) {
        if (asset.storageKey) await removePrivateAsset(asset.storageKey);
      }

      const deleted = await tx.productAsset.deleteMany({ where: { productId: id, kind: "FILE" } });
      return { kind: "DELETED" as const, deletedCount: deleted.count };
    }, { timeout: 30000 });

    if (result.kind === "NOT_FOUND") return NextResponse.json({ message: "Product not found." }, { status: 404 });
    if (result.kind === "NOT_DRAFT") {
      return NextResponse.json({ message: "Only draft product files can be removed this way." }, { status: 409 });
    }
    return NextResponse.json({ deletedCount: result.deletedCount });
  } catch (error) {
    console.error("Failed to remove product files from product draft", { productId: id, error });
    return NextResponse.json({
      message: "We could not safely remove the draft product files. Your draft is still saved; please try again.",
    }, { status: 503 });
  }
}
