import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { DevisimaAssistant } from "@/components/assistant/DevisimaAssistant";
import { getAnalyticsDateRange } from "@/lib/analytics/date-range";
import { getCurrentUser } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";

export const metadata: Metadata = {
  title: "Devi AI | Devisima",
  description: "Find approved digital products and get help buying or selling on Devisima.",
};

export default async function DevisimaAIPage({ searchParams }: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const [{ mode }, user] = await Promise.all([searchParams, getCurrentUser()]);
  const role = user?.status === "ACTIVE" ? user.role : null;
  const categories = role === "SELLER"
    ? await db.category.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    })
    : [];
  const range = getAnalyticsDateRange("30d");
  const insightStart = range.start.toISOString().slice(0, 10);
  const insightEnd = new Date(range.end.getTime() - 1).toISOString().slice(0, 10);

  return (
    <>
      <Navbar />
      <main className="mx-auto w-full max-w-[1500px] px-3 pt-[4.75rem] pb-4 sm:px-6 lg:px-8">
        <DevisimaAssistant
          workspace
          initialMode={mode === "discover" ? "discover" : "chat"}
          featureRole={role}
          pricingCategories={categories}
          insightStart={insightStart}
          insightEnd={insightEnd}
        />
      </main>
    </>
  );
}
