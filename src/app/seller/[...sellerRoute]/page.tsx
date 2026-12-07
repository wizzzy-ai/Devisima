import { requireSeller } from "@/lib/auth/guards";
import { PageHero } from "@/components/layout/PageHero";

export default async function SellerRoutePlaceholder({ params }: { params: Promise<{ sellerRoute: string[] }> }) {
  await requireSeller();
  const { sellerRoute } = await params;
  const title = sellerRoute.map((segment) => segment.replace(/-/g, " ")).join(" / ");
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-24">
      <PageHero
        eyebrow="Seller workspace"
        title={title}
        description="This seller area is protected and will be available in a later phase."
      />
    </main>
  );
}
