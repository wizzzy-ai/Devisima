import { requireAdmin } from "@/lib/auth/guards";
import { PageHero } from "@/components/layout/PageHero";

export default async function AdminRoutePlaceholder({ params }: { params: Promise<{ adminRoute: string[] }> }) {
  await requireAdmin();
  const { adminRoute } = await params;
  const title = adminRoute
    .map((segment) => segment.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" "))
    .join(" / ");
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-24">
      <PageHero
        eyebrow="Administration"
        title={title}
        description="This administration area is protected and will be available in a later phase."
      />
    </main>
  );
}
