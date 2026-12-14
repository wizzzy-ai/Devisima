import MagicBento from "./MagicBento";
import { db } from "@/lib/db/prisma";

export async function CategoriesSection() {
  const categories = await db.category.findMany({
    where: { isActive: true },
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      icon: true,
      _count: { select: { products: { where: { status: "PUBLISHED", adminRestrictedAt: null } } } },
    },
  });

  return (
    <section className="py-16 md:py-24 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            Explore by Category
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Browse products across different categories to find what you need.
          </p>
        </div>

        <div className="flex justify-center">
          <MagicBento
            categories={categories.map((category) => ({ id: category.id, name: category.name, icon: category.icon, count: category._count.products }))}
            textAutoHide={true}
            enableStars={true}
            enableSpotlight={true}
            enableBorderGlow={true}
            enableTilt={true}
            enableMagnetism={true}
            clickEffect={true}
            spotlightRadius={300}
            particleCount={12}
            glowColor="15, 76, 92"
          />
        </div>
      </div>
    </section>
  );
}
