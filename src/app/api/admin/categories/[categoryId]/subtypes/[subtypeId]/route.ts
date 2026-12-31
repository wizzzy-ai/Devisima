import { NextResponse } from "next/server";
import { Prisma, ProductType, PreviewKind } from "@prisma/client";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { ATTRIBUTE_FIELDS } from "@/lib/catalog";

const MEDIA_KINDS = new Set(["audio", "video", "image", "lottie", "document"]);

const subtypeUpdateSchema = z.object({
  label: z.string().trim().min(2, "Label must be at least 2 characters").max(80).optional(),
  productType: z.nativeEnum(ProductType).optional(),
  fields: z.array(z.string().max(60)).max(30).optional(),
  previewKind: z.nativeEnum(PreviewKind).nullable().optional(),
  acceptsPreviewMedia: z.array(z.string().max(20)).max(5).optional(),
  enabled: z.boolean().optional(),
  order: z.number().int().min(0).max(10000).optional(),
});

type Context = { params: Promise<{ categoryId: string; subtypeId: string }> };

// PATCH - Update a subtype (key is immutable once products may reference it)
export async function PATCH(request: Request, { params }: Context) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ message: "Admin access required." }, { status: 403 });

  const { categoryId, subtypeId } = await params;
  const parsed = subtypeUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid subtype data." }, { status: 400 });
  const data = parsed.data;

  if (data.fields) {
    const invalid = data.fields.filter((key) => !ATTRIBUTE_FIELDS[key]);
    if (invalid.length) return NextResponse.json({ message: `Unknown attribute fields: ${invalid.join(", ")}.` }, { status: 400 });
  }
  if (data.acceptsPreviewMedia && data.acceptsPreviewMedia.some((m) => !MEDIA_KINDS.has(m))) {
    return NextResponse.json({ message: "Invalid preview media kinds." }, { status: 400 });
  }

  const existing = await db.productSubtype.findFirst({ where: { id: subtypeId, categoryId } });
  if (!existing) return NextResponse.json({ message: "Subtype not found." }, { status: 404 });

  const subtype = await db.productSubtype.update({
    where: { id: subtypeId },
    data: {
      ...(data.label !== undefined && { label: data.label }),
      ...(data.productType !== undefined && { productType: data.productType }),
      ...(data.fields !== undefined && { fields: data.fields }),
      ...(data.previewKind !== undefined && { previewKind: data.previewKind }),
      ...(data.acceptsPreviewMedia !== undefined && { acceptsPreviewMedia: data.acceptsPreviewMedia.length ? data.acceptsPreviewMedia : Prisma.DbNull }),
      ...(data.enabled !== undefined && { enabled: data.enabled }),
      ...(data.order !== undefined && { order: data.order }),
    },
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ subtype, message: "Subtype updated successfully." });
}

// DELETE - Remove a subtype (blocked while products reference it)
export async function DELETE(_request: Request, { params }: Context) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ message: "Admin access required." }, { status: 403 });

  const { categoryId, subtypeId } = await params;
  const existing = await db.productSubtype.findFirst({
    where: { id: subtypeId, categoryId },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) return NextResponse.json({ message: "Subtype not found." }, { status: 404 });

  if (existing._count.products > 0) {
    return NextResponse.json(
      { message: `Cannot delete "${existing.label}" because ${existing._count.products} product(s) use it. Disable the subtype instead, or reassign those products first.` },
      { status: 409 },
    );
  }

  await db.productSubtype.delete({ where: { id: subtypeId } });
  return NextResponse.json({ message: "Subtype deleted successfully." });
}
