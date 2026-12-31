import { NextResponse } from "next/server";
import { ProductType, PreviewKind } from "@prisma/client";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { ATTRIBUTE_FIELDS } from "@/lib/catalog";

const MEDIA_KINDS = new Set(["audio", "video", "image", "lottie", "document"]);

const subtypeSchema = z.object({
  label: z.string().trim().min(2, "Label must be at least 2 characters").max(80),
  key: z.string().trim().regex(/^[a-z0-9][a-z0-9-]{0,58}$/, "Key must be lowercase letters, numbers and hyphens").optional(),
  productType: z.nativeEnum(ProductType),
  fields: z.array(z.string().max(60)).max(30).default([]),
  previewKind: z.nativeEnum(PreviewKind).nullable().optional(),
  acceptsPreviewMedia: z.array(z.string().max(20)).max(5).default([]),
  enabled: z.boolean().optional(),
  order: z.number().int().min(0).max(10000).optional(),
});

function slugifyKey(label: string) {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 59);
}

function validateFields(fields: string[]) {
  const invalid = fields.filter((key) => !ATTRIBUTE_FIELDS[key]);
  return invalid.length ? `Unknown attribute fields: ${invalid.join(", ")}.` : null;
}

// GET - List subtypes for a category (including disabled, with product counts)
export async function GET(_request: Request, { params }: { params: Promise<{ categoryId: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ message: "Admin access required." }, { status: 403 });

  const { categoryId } = await params;
  const category = await db.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!category) return NextResponse.json({ message: "Category not found." }, { status: 404 });

  const subtypes = await db.productSubtype.findMany({
    where: { categoryId },
    orderBy: [{ order: "asc" }, { label: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ subtypes });
}

// POST - Create a subtype
export async function POST(request: Request, { params }: { params: Promise<{ categoryId: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ message: "Admin access required." }, { status: 403 });

  const { categoryId } = await params;
  const category = await db.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!category) return NextResponse.json({ message: "Category not found." }, { status: 404 });

  const parsed = subtypeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid subtype data." }, { status: 400 });
  const data = parsed.data;

  const fieldError = validateFields(data.fields);
  if (fieldError) return NextResponse.json({ message: fieldError }, { status: 400 });
  const media = data.acceptsPreviewMedia.filter((m) => MEDIA_KINDS.has(m));
  if (media.length !== data.acceptsPreviewMedia.length) {
    return NextResponse.json({ message: "Invalid preview media kinds." }, { status: 400 });
  }

  let key = data.key ?? slugifyKey(data.label);
  if (!key) return NextResponse.json({ message: "Could not derive a key from the label." }, { status: 400 });

  try {
    const existingKeys = await db.productSubtype.findMany({ where: { categoryId }, select: { key: true } });
    const taken = new Set(existingKeys.map((row) => row.key));
    if (taken.has(key)) {
      let suffix = 2;
      while (taken.has(`${key}-${suffix}`)) suffix += 1;
      key = `${key}-${suffix}`;
    }

    const subtype = await db.productSubtype.create({
      data: {
        categoryId,
        key,
        label: data.label,
        productType: data.productType,
        fields: data.fields,
        previewKind: data.previewKind ?? null,
        acceptsPreviewMedia: media.length ? media : undefined,
        enabled: data.enabled ?? true,
        order: data.order ?? 0,
      },
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json({ subtype, message: "Subtype created successfully." }, { status: 201 });
  } catch (error) {
    console.error("Failed to create subtype:", error);
    return NextResponse.json({ message: "Failed to create subtype." }, { status: 500 });
  }
}
