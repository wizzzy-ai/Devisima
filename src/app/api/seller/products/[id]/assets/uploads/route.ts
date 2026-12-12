import { NextResponse } from "next/server";
import { getSellerApiUser } from "@/lib/products/access";

export const runtime = "nodejs";

export async function POST() {
  const access = await getSellerApiUser();
  if (!access.user) return access.response;
  return NextResponse.json({ message: "Chunked ZIP uploads are no longer supported. Start the upload again from the product editor." }, { status: 410 });
}
