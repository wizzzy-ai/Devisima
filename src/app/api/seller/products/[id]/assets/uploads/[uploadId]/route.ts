import { NextResponse } from "next/server";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";

export const runtime = "nodejs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string; uploadId: string }> }) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id, uploadId } = await params;
  const deleted = await db.productAssetUpload.deleteMany({
    where: { id: uploadId, productId: id, sellerId: access.user.id },
  });
  if (!deleted.count) return NextResponse.json({ message: "ZIP upload session not found." }, { status: 404 });
  return NextResponse.json({ message: "ZIP upload cancelled." });
}
