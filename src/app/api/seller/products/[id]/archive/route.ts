import { NextResponse } from "next/server";
import { db } from "@/lib/db/prisma";
import { getSellerApiUser } from "@/lib/products/access";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Context) {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  const { id } = await params;
  const updated = await db.product.updateMany({
    where: { id, sellerId: access.user.id, status: { not: "ARCHIVED" } },
    data: { status: "ARCHIVED", publishedAt: null },
  });
  if (!updated.count) return NextResponse.json({ message: "Product not found or already archived." }, { status: 404 });
  return NextResponse.json({ message: "Product archived." });
}
