import { Prisma } from "@prisma/client";
import { db } from "@/lib/db/prisma";
import { ProductStatus, ProductType, LicenseType } from "@prisma/client";
import type { MarketplaceStats } from "@/data/stats";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
const DATABASE_READY = /^(?:postgres(?:ql)?|prisma(?:\+postgres)?):\/\//i.test(DATABASE_URL);

async function withDatabaseFallback<T>(fallback: T, operation: () => Promise<T>): Promise<T> {
  if (!DATABASE_READY) return fallback;

  try {
    return await operation();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P6001" || error.message.includes("the URL must start with the protocol"))) {
      return fallback;
    }
    throw error;
  }
}

async function findTagMatchedProductIds(search: string) {
  const term = search.trim().slice(0, 120);
  if (!term) return [];
  return db.$queryRaw<{ id: string }[]>`
    SELECT p."id"
    FROM "Product" p
    JOIN "User" u ON u."id" = p."sellerId"
    WHERE p."status" = 'PUBLISHED'
      AND p."adminRestrictedAt" IS NULL
      AND u."status" = 'ACTIVE'
      AND u."role" = 'SELLER'
      AND u."sellerSuspendedAt" IS NULL
      AND EXISTS (
        SELECT 1
        FROM unnest(p."tags") AS t(tag)
        WHERE strpos(lower(t.tag), lower(${term})) > 0
      )
    ORDER BY p."publishedAt" DESC NULLS LAST, p."id" ASC
    LIMIT 500
  `;
}

export async function getMarketplaceStats(): Promise<MarketplaceStats> {
  const fallback: MarketplaceStats = {
    products: 0,
    creators: 0,
    purchases: 0,
    customers: 0,
    averageRating: null,
  };

  return withDatabaseFallback(fallback, async () => {
    const publicProductWhere = {
      status: ProductStatus.PUBLISHED,
      adminRestrictedAt: null,
      seller: { status: "ACTIVE", role: "SELLER", sellerSuspendedAt: null },
    } satisfies Prisma.ProductWhereInput;

    const paidPurchaseWhere = {
      order: {
        status: "PAID",
        payments: { some: { status: "SUCCESS" } },
      },
    } satisfies Prisma.PurchaseWhereInput;

    const [products, creators, purchases, customers, reviews] = await Promise.all([
      db.product.count({ where: publicProductWhere }),
      db.user.count({
        where: { role: "SELLER", status: "ACTIVE", sellerSuspendedAt: null },
      }),
      db.purchase.count({ where: paidPurchaseWhere }),
      db.user.count({
        where: { role: "USER", status: "ACTIVE" },
      }),
      db.review.aggregate({
        where: {
          isDeleted: false,
          product: publicProductWhere,
        },
        _avg: { rating: true },
      }),
    ]);

    return {
      products,
      creators,
      purchases,
      customers,
      averageRating: reviews._avg.rating,
    };
  });
}

export interface MarketplaceFilters {
  search?: string;
  category?: string;
  productType?: ProductType;
  subtype?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  technologies?: string[];
  tags?: string[];
  sort?: "featured" | "popular" | "newest" | "rating" | "price-asc" | "price-desc";
  page?: number;
  limit?: number;
}

export interface MarketplaceResult {
  products: Array<{
    id: string;
    title: string;
    slug: string;
    shortDescription: string;
    images: string[];
    demoUrl: string | null;
    price: number;
    currency: string;
    compareAtPrice: number | null;
    productType: ProductType;
    subtype?: { label: string; key: string } | null;
    licenseType: LicenseType;
    technologies: string[];
    features: string[];
    version: string;
    averageRating: number;
    reviewCount: number;
    totalSales: number;
    isFeatured: boolean;
    likeCount: number;
    category: {
      id: string;
      name: string;
      slug: string;
    };
    seller: {
      id: string;
      name: string;
      image: string | null;
    };
    publishedAt: Date | null;
  }>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getMarketplaceProducts(filters: MarketplaceFilters = {}): Promise<MarketplaceResult> {
  if (!DATABASE_READY) {
    return {
      products: [],
      total: 0,
      page: filters.page ?? 1,
      limit: filters.limit ?? 24,
      totalPages: 0,
    };
  }

  const {
    search,
    category,
    productType,
    subtype,
    minPrice,
    maxPrice,
    minRating,
    technologies,
    tags,
    sort = "newest",
    page = 1,
    limit = 24,
  } = filters;

  const where: Prisma.ProductWhereInput = {
    status: ProductStatus.PUBLISHED,
    adminRestrictedAt: null,
    seller: { status: "ACTIVE", role: "SELLER", sellerSuspendedAt: null },
  };

  // Search across multiple fields
  if (search) {
    const tagMatchedIds = await findTagMatchedProductIds(search);
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { shortDescription: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { technologies: { hasSome: [search] } },
      ...(tagMatchedIds.length ? [{ id: { in: tagMatchedIds.map(({ id }) => id) } }] : []),
    ];
  }

  // Category filter
  if (category) {
    where.category = {
      slug: category,
    };
  }

  // Product type filter
  if (productType) {
    where.productType = productType;
  }

  // Subtype filter — matches the FK and the legacy attributes.mediaKind value
  if (subtype) {
    where.AND = [
      {
        OR: [
          { subtype: { key: subtype } },
          { attributes: { path: ["mediaKind"], equals: subtype } },
        ],
      },
    ];
  }

  // Price range filter
  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {};
    if (minPrice !== undefined) where.price.gte = minPrice;
    if (maxPrice !== undefined) where.price.lte = maxPrice;
  }

  // Rating filter
  if (minRating !== undefined) {
    where.averageRating = { gte: minRating };
  }

  // Technology filter
  if (technologies && technologies.length > 0) {
    where.technologies = { hasSome: technologies };
  }

  // Tag filter
  if (tags && tags.length > 0) {
    where.tags = { hasSome: tags };
  }

  // Sorting
  let orderBy: Prisma.ProductOrderByWithRelationInput | Prisma.ProductOrderByWithRelationInput[];
  switch (sort) {
    case "featured":
      orderBy = [{ isFeatured: "desc" }, { totalSales: "desc" }];
      break;
    case "popular":
      orderBy = [{ totalSales: "desc" }, { totalViews: "desc" }];
      break;
    case "newest":
      orderBy = { publishedAt: "desc" };
      break;
    case "rating":
      orderBy = [{ averageRating: "desc" }, { reviewCount: "desc" }];
      break;
    case "price-asc":
      orderBy = { price: "asc" };
      break;
    case "price-desc":
      orderBy = { price: "desc" };
      break;
    default:
      orderBy = { publishedAt: "desc" };
  }

  const [products, total] = await Promise.all([
    db.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        title: true,
        slug: true,
        shortDescription: true,
        images: true,
        demoUrl: true,
        assets: { where: { kind: "PREVIEW" }, orderBy: { createdAt: "asc" }, take: 2, select: { id: true, kind: true, mimeType: true, fileName: true } },
        price: true,
        currency: true,
        compareAtPrice: true,
        productType: true, previewKind: true,
        subtype: { select: { label: true, key: true } },
        licenseType: true,
        technologies: true,
        features: true,
        version: true,
        averageRating: true,
        reviewCount: true,
        totalSales: true,
        isFeatured: true,
        likeCount: true,
        publishedAt: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        seller: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    }),
    db.product.count({ where }),
  ]);

  return {
    products,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getFeaturedProducts(limit = 6) {
  return withDatabaseFallback([], () =>
    db.product.findMany({
      where: {
        status: ProductStatus.PUBLISHED,
        adminRestrictedAt: null,
        seller: { status: "ACTIVE", role: "SELLER", sellerSuspendedAt: null },
        isFeatured: true,
      },
      take: limit,
      orderBy: [
        { isFeatured: "desc" },
        { totalSales: "desc" },
      ],
      select: {
        id: true,
        title: true,
        slug: true,
        shortDescription: true,
        images: true,
        demoUrl: true,
        assets: { where: { kind: "PREVIEW" }, orderBy: { createdAt: "asc" }, take: 2, select: { id: true, kind: true, mimeType: true, fileName: true } },
        price: true,
        currency: true,
        compareAtPrice: true,
        productType: true, previewKind: true,
        licenseType: true,
        technologies: true,
        features: true,
        version: true,
        averageRating: true,
        reviewCount: true,
        totalSales: true,
        isFeatured: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        seller: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    })
  );
}

export async function getPopularSolutions(limit = 6) {
  return withDatabaseFallback([], async () => {
    const products = await db.product.findMany({
      where: {
        status: ProductStatus.PUBLISHED,
        adminRestrictedAt: null,
        seller: { status: "ACTIVE", role: "SELLER", sellerSuspendedAt: null },
        productType: { in: [ProductType.BUSINESS_SYSTEM, ProductType.COMPLETE_APPLICATION] },
      },
      take: limit,
      orderBy: [{ totalSales: "desc" }, { totalViews: "desc" }],
      select: {
        id: true,
        title: true,
        slug: true,
        shortDescription: true,
        images: true,
        demoUrl: true,
        assets: { where: { kind: "PREVIEW" }, orderBy: { createdAt: "asc" }, take: 2, select: { id: true, kind: true, mimeType: true, fileName: true } },
        price: true,
        currency: true,
        compareAtPrice: true,
        productType: true, previewKind: true,
        licenseType: true,
        technologies: true,
        features: true,
        version: true,
        averageRating: true,
        reviewCount: true,
        totalSales: true,
        isFeatured: true,
        category: { select: { id: true, name: true, slug: true } },
        seller: { select: { id: true, name: true, image: true } },
      },
    });

    return products;
  });
}

export async function getCategories() {
  return withDatabaseFallback([], () =>
    db.category.findMany({
      where: { isActive: true },
      orderBy: { order: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        icon: true,
      },
    })
  );
}

export async function getProductBySlug(slug: string) {
  return withDatabaseFallback(null, () =>
    db.product.findUnique({
      where: { slug, status: "PUBLISHED", adminRestrictedAt: null, seller: { status: "ACTIVE", role: "SELLER", sellerSuspendedAt: null } },
      include: {
        category: true,
        seller: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
          },
        },
        reviews: {
          where: { isDeleted: false },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                image: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    })
  );
}

export async function getNewProducts(limit = 8) {
  return withDatabaseFallback([], () =>
    db.product.findMany({
      where: {
        status: ProductStatus.PUBLISHED,
        adminRestrictedAt: null,
        seller: { status: "ACTIVE", role: "SELLER", sellerSuspendedAt: null },
      },
      take: limit,
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        shortDescription: true,
        images: true,
        demoUrl: true,
        assets: { where: { kind: "PREVIEW" }, orderBy: { createdAt: "asc" }, take: 2, select: { id: true, kind: true, mimeType: true, fileName: true } },
        price: true,
        currency: true,
        compareAtPrice: true,
        productType: true, previewKind: true,
        licenseType: true,
        technologies: true,
        features: true,
        version: true,
        averageRating: true,
        reviewCount: true,
        totalSales: true,
        isFeatured: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        seller: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    })
  );
}
