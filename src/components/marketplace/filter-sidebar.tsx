"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { ProductType } from "@prisma/client";
import { Check, SlidersHorizontal } from "lucide-react";
import { normalizeMarketplaceTag } from "@/lib/catalog/tag-suggestions";

interface FilterSidebarProps {
  categories: Array<{ id: string; name: string; slug: string; icon?: string | null }>;
  subtypes?: Array<{ key: string; label: string }>;
  tags?: string[];
}

export function FilterSidebar({ categories, subtypes = [], tags = [] }: FilterSidebarProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const currentCategory = searchParams.get("category");
  const currentProductType = searchParams.get("productType") as ProductType | null;
  const currentSubtype = searchParams.get("subtype");
  const currentTag = normalizeMarketplaceTag(searchParams.get("tag") ?? "") || null;
  const currentMinPrice = searchParams.get("minPrice");
  const currentMaxPrice = searchParams.get("maxPrice");
  const currentMinRating = searchParams.get("minRating");
  const currentSort = searchParams.get("sort");

  const updateFilter = (key: string, value: string | null, extraDeletes: string[] = []) => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    for (const extra of extraDeletes) params.delete(extra);
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  };

  const clearAllFilters = () => {
    router.push(pathname);
  };

  const hasActiveFilters = currentCategory || currentProductType || currentSubtype || currentTag || currentMinPrice || currentMaxPrice || currentMinRating;

  useEffect(() => {
    const desktopBreakpoint = window.matchMedia("(min-width: 64rem)");
    const updateOpenState = () => setFiltersOpen(desktopBreakpoint.matches);
    updateOpenState();
    desktopBreakpoint.addEventListener("change", updateOpenState);
    return () => desktopBreakpoint.removeEventListener("change", updateOpenState);
  }, []);

  return (
    <aside className="w-full flex-shrink-0 lg:w-60">
      <details
        className="group rounded-2xl border border-border bg-card p-4 lg:sticky lg:top-36 lg:block lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
        open={filtersOpen}
        onToggle={(event) => setFiltersOpen(event.currentTarget.open)}
      >
       <summary className="flex cursor-pointer list-none items-center justify-between gap-3 lg:mb-5 lg:cursor-default [&::-webkit-details-marker]:hidden">
        <div className="flex w-full items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold text-foreground"><SlidersHorizontal className="h-4 w-4 text-primary" /> Refine results</h2>
          {hasActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
            >
              Clear all
            </button>
          )}
        </div>
        <span className="text-xs text-muted-foreground group-open:hidden lg:hidden">Show</span>
        <span className="hidden text-xs text-muted-foreground group-open:inline lg:hidden">Hide</span>
       </summary>

       <div className="mt-5 grid gap-5 border-t border-border pt-5 sm:grid-cols-2 lg:mt-0 lg:grid-cols-1 lg:gap-6 lg:border-0 lg:pt-0">
        {/* Category */}
        <section className="space-y-3 rounded-2xl border border-border bg-muted/20 p-3">
          <h3 className="text-sm font-semibold text-foreground">Category</h3>
          <div className="grid max-h-64 gap-2 overflow-y-auto overscroll-contain pr-1">
            {categories.map((category) => (
              <FilterChoice
                key={category.id}
                label={category.name}
                selected={currentCategory === category.slug}
                onClick={() => updateFilter("category", currentCategory === category.slug ? null : category.slug, ["subtype", "tag"])}
              />
            ))}
          </div>
        </section>

        {/* Product Type */}
        <section className="space-y-3 rounded-2xl border border-border bg-muted/20 p-3">
          <h3 className="text-sm font-semibold text-foreground">Product Type</h3>
          <div className="grid gap-2">
            {Object.values(ProductType).map((type) => (
              <FilterChoice
                key={type}
                label={formatProductType(type)}
                selected={currentProductType === type}
                onClick={() => updateFilter("productType", currentProductType === type ? null : type)}
              />
            ))}
          </div>
        </section>

        {/* Subtype */}
        {subtypes.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-border bg-muted/20 p-3">
            <h3 className="text-sm font-semibold text-foreground">Subtype</h3>
            <div className="grid max-h-56 gap-2 overflow-y-auto overscroll-contain pr-1">
              {subtypes.map((subtype) => (
                <FilterChoice
                  key={subtype.key}
                  label={subtype.label}
                  selected={currentSubtype === subtype.key}
                  onClick={() => updateFilter("subtype", currentSubtype === subtype.key ? null : subtype.key)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Tags */}
        {tags.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-border bg-muted/20 p-3">
            <h3 className="text-sm font-semibold text-foreground">Tags</h3>
            <div className="grid max-h-56 gap-2 overflow-y-auto overscroll-contain pr-1">
              {tags.slice(0, 14).map((tag) => (
                <FilterChoice
                  key={tag}
                  label={`#${tag}`}
                  selected={currentTag === tag}
                  onClick={() => updateFilter("tag", currentTag === tag ? null : tag)}
                />
              ))}
            </div>
          </section>
        )}

        {/* Price Range */}
        <section className="space-y-3 rounded-2xl border border-border bg-muted/20 p-3">
          <h3 className="text-sm font-semibold text-foreground">Price Range</h3>
          <div className="grid gap-2">
            <input
              type="number"
              placeholder="Min price"
              value={currentMinPrice || ""}
              onChange={(e) => updateFilter("minPrice", e.target.value || null)}
              aria-label="Minimum price"
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
            <input
              type="number"
              placeholder="Max price"
              value={currentMaxPrice || ""}
              onChange={(e) => updateFilter("maxPrice", e.target.value || null)}
              aria-label="Maximum price"
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </div>
        </section>

        {/* Rating */}
        <section className="space-y-3 rounded-2xl border border-border bg-muted/20 p-3">
          <h3 className="text-sm font-semibold text-foreground">Minimum Rating</h3>
          <div className="grid gap-2">
            {[4, 3, 2].map((rating) => (
              <FilterChoice
                key={rating}
                label={`${rating}+ stars`}
                selected={currentMinRating === rating.toString()}
                onClick={() => updateFilter("minRating", currentMinRating === rating.toString() ? null : rating.toString())}
              />
            ))}
          </div>
        </section>
       </div>
      </details>
    </aside>
  );
}

function FilterChoice({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
        selected
          ? "border-primary bg-primary/5 text-foreground"
          : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-muted/60"
      }`}
    >
      <span
        aria-hidden="true"
        className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
          selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
        }`}
      >
        {selected && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
      <span className={selected ? "font-semibold" : "font-medium"}>{label}</span>
    </button>
  );
}

function formatProductType(type: ProductType): string {
  return type
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

