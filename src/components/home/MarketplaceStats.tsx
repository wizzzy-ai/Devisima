import { Package, ShoppingBag, Star, Store, UsersRound } from "lucide-react";
import { getMarketplaceStats } from "@/lib/marketplace/queries";

export async function MarketplaceStats() {
  const marketplaceStats = await getMarketplaceStats();
  const stats = [
    { label: "Digital Products", value: marketplaceStats.products.toLocaleString("en-US"), icon: Package },
    { label: "Creators", value: marketplaceStats.creators.toLocaleString("en-US"), icon: Store },
    { label: "Purchases", value: marketplaceStats.purchases.toLocaleString("en-US"), icon: ShoppingBag },
    { label: "Customers", value: marketplaceStats.customers.toLocaleString("en-US"), icon: UsersRound },
    {
      label: "Average Rating",
      value: marketplaceStats.averageRating === null ? "N/A" : `${marketplaceStats.averageRating.toFixed(1)}/5`,
      icon: Star,
    },
  ];

  return (
    <section aria-label="Marketplace statistics" className="px-4 py-12 sm:px-6 md:py-16">
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 text-center md:mb-9">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">
            Marketplace snapshot
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Built by creators. Chosen by customers.
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            A live look at the people and products powering Devisima.
          </p>
        </div>
        <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-6 sm:gap-4 lg:grid-cols-5">
          {stats.map((stat, index) => {
            const placement =
              index === 3
                ? "sm:col-start-2 lg:col-start-auto"
                : index === 4
                  ? "col-span-2 w-1/2 justify-self-center sm:col-span-2 sm:col-start-4 sm:w-full lg:col-span-1"
                  : "";

            return (
              <div
                key={stat.label}
                className={`flex min-h-36 flex-col items-center justify-center rounded-2xl border border-border bg-card px-3 py-5 text-center shadow-sm transition-shadow hover:shadow-md motion-reduce:transition-none sm:col-span-2 sm:min-h-40 sm:px-4 lg:col-span-1 ${placement}`}
              >
                <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <stat.icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <div className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  {stat.value}
                </div>
                <div className="mt-1.5 text-sm font-medium text-muted-foreground">
                  {stat.label}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
