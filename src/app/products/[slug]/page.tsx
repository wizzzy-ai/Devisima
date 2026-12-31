import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, BadgeCheck, BookOpen, Check, Code2, ExternalLink, FileArchive, LockKeyhole, PackageCheck, ShieldCheck, Star } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { buttonVariants } from "@/components/ui/button";
import { ProductCard } from "@/components/marketplace/product-card";
import { ProductGallery } from "@/components/products/ProductGallery";
import { ProductReviews } from "@/components/products/ProductReviews";
import { ProductPurchaseActions } from "@/components/products/ProductPurchaseActions";
import { WishlistButton } from "@/components/products/WishlistButton";
import { ProductViewTracker } from "@/components/analytics/ProductViewTracker";
import { getCurrentUser } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { getProductDetailCollections, getPublicProductBySlug } from "@/lib/marketplace/product-details";
import { formatProductListItems } from "@/lib/products/list-format";
import { LocalizedPrice } from "@/components/currency/CurrencyProvider";
import { ProductCompatibility } from "@/components/assistant/buyer-intelligence";
import { ProductMediaPreview } from "@/components/preview/product-media-preview";
import { ATTRIBUTE_FIELDS } from "@/lib/catalog";
import { getProductSubtypeLabel } from "@/lib/catalog/subtypes";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);
  if (!product) return { title: "Product not found | Devisima", robots: { index: false, follow: false } };

  const cover = product.assets.find((asset) => asset.kind === "IMAGE");
  const image = cover ? `/api/products/assets/${cover.id}` : product.images[0];
  const title = `${product.seoTitle || product.title} | Devisima`;
  const description = product.seoDescription || product.shortDescription;
  return {
    title,
    description,
    keywords: product.tags,
    alternates: { canonical: `/products/${product.slug}` },
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      title,
      description,
      url: `/products/${product.slug}`,
      ...(image ? { images: [{ url: image, alt: product.title }] } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
  };
}

function safeExternalUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function label(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function ExternalTextLink({ href, children }: { href: string | null; children: ReactNode }) {
  if (!href) return null;
  return <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F4C5C] underline-offset-4 hover:underline">{children}<ExternalLink className="h-3.5 w-3.5" /></a>;
}

export default async function ProductDetailsPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await getPublicProductBySlug(slug);
  if (!product) notFound();

  const user = await getCurrentUser();
  const [ownedPurchase, currentReview] = user?.status === "ACTIVE" ? await Promise.all([
    db.purchase.findFirst({
      where: { userId: user.id, productId: product.id, order: { status: "PAID", payments: { some: { status: "SUCCESS" } } } },
      orderBy: { purchasedAt: "desc" },
      select: { id: true },
    }),
    db.review.findFirst({
      where: { userId: user.id, productId: product.id },
      orderBy: { createdAt: "desc" },
      select: { rating: true, comment: true, isDeleted: true },
    }),
  ]) : [null, null] as const;
  const { reviews, ratingCounts, relatedProducts, sellerProducts, isWishlisted } = await getProductDetailCollections(product, user?.status === "ACTIVE" ? user.id : undefined);
  const sellerInitials = product.seller.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const demoUrl = safeExternalUrl(product.demoUrl);
  const videoUrl = safeExternalUrl(product.videoUrl);
  const docsUrl = safeExternalUrl(product.documentationUrl);
  const githubUrl = safeExternalUrl(product.githubUrl);
  const features = formatProductListItems(product.features);
  const requirements = formatProductListItems(product.requirements);
  const imageAssets = product.assets.filter((asset) => asset.kind === "IMAGE");
  const previewAssets = product.assets.filter((asset) => asset.kind === "PREVIEW");
  const attributes = typeof product.attributes === "object" && product.attributes !== null && !Array.isArray(product.attributes)
    ? Object.entries(product.attributes as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim().length > 0)
    : [];
  const attributeEntries = attributes
    .filter(([key]) => key !== "mediaKind" && ATTRIBUTE_FIELDS[key])
    .map(([key, value]) => ({ key, label: ATTRIBUTE_FIELDS[key].label, value }));
  const subtypeLabel = await getProductSubtypeLabel(product);
  const discount = product.compareAtPrice && product.compareAtPrice > product.price
    ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
    : 0;

  return (
    <>
      <Navbar />
      <ProductViewTracker slug={product.slug} />
      <main className="min-h-screen bg-[#F7F5EF] text-[#101820]">
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-8 sm:pt-28">
          <nav aria-label="Breadcrumb" className="mb-6 flex min-w-0 items-center gap-2 overflow-hidden text-sm text-[#68756d]">
            <Link href="/marketplace" className="inline-flex shrink-0 items-center gap-2 font-semibold text-[#0F4C5C] hover:underline"><ArrowLeft className="h-4 w-4" /> Marketplace</Link>
            <span aria-hidden="true">/</span>
            <Link href={`/marketplace?category=${encodeURIComponent(product.category.slug)}`} className="truncate hover:text-[#0F4C5C]">{product.category.name}</Link>
            <span aria-hidden="true">/</span>
            <span className="truncate text-[#34433a]" aria-current="page">{product.title}</span>
          </nav>

          <div className="grid min-w-0 items-start gap-7 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,.8fr)] lg:gap-10">
            <ProductGallery title={product.title} assets={imageAssets} legacyImages={product.images} demoUrl={demoUrl} videoUrl={videoUrl} />

            <aside className="relative min-w-0 overflow-hidden rounded-[1.75rem] border border-[#dce8e2] bg-white p-5 shadow-[0_24px_70px_-38px_rgba(15,76,92,0.5)] sm:p-7 lg:sticky lg:top-6">
              <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0F4C5C] via-[#35D0BA] to-[#c7eadc]" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#537168]"><span className="h-2 w-2 rounded-full bg-[#35b68a] shadow-[0_0_0_3px_rgba(53,208,186,0.14)]" />Digital product</span>
                <span className="rounded-full border border-[#dcebe3] bg-[#f4faf6] px-3 py-1.5 text-xs font-semibold text-[#17664f]">{product.category.name}</span>
              </div>
              <span className="mt-3 inline-flex rounded-full bg-[#f4f6f5] px-3 py-1 text-xs font-medium text-[#65756f]">{label(product.productType)}</span>
              <h1 className="mt-4 break-words text-3xl font-bold leading-[1.1] tracking-[-0.04em] text-[#142b28] sm:text-[2.5rem]">{product.title}</h1>
              <p className="mt-3 text-[15px] leading-6 text-[#687a73]">{product.shortDescription}</p>

              <a href="#reviews" className="mt-5 inline-flex min-h-9 items-center gap-2 rounded-full border border-[#edf0ed] bg-[#fbfcfa] px-3 py-1.5 text-sm transition hover:border-[#d8e5de] hover:bg-[#f5faf6]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#263b35]"><Star className="h-4 w-4 fill-[#f3a820] text-[#f3a820]" />{product.reviewCount ? product.averageRating.toFixed(1) : "New"}</span>
                <span className="h-1 w-1 rounded-full bg-[#b7c3bd]" />
                <span className="text-[#687a73]">{product.reviewCount ? `${product.reviewCount} review${product.reviewCount === 1 ? "" : "s"}` : "No reviews yet"}</span>
              </a>

              <div className="mt-6 rounded-2xl border border-[#dcebe3] bg-gradient-to-br from-[#f3faf6] via-[#f8fbf8] to-[#f0f7f5] p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#61766d]">One-time purchase</p>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <LocalizedPrice amount={product.price} currency={product.currency} className="text-[2.6rem] font-bold leading-none tracking-[-0.055em] text-[#142b28]" />
                      {discount > 0 && product.compareAtPrice !== null && <LocalizedPrice amount={product.compareAtPrice} currency={product.currency} className="text-sm font-medium text-[#8a9a92] line-through" />}
                    </div>
                  </div>
                  {discount > 0 && <span className="shrink-0 rounded-full bg-[#dff5e8] px-3 py-1.5 text-xs font-bold text-[#17664f]">Save {discount}%</span>}
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-[#dce9e1] pt-3 text-sm text-[#52675e]">
                  <BadgeCheck className="h-4 w-4 shrink-0 text-[#19836f]" />
                  <span>{label(product.licenseType)} license</span>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <ProductPurchaseActions productId={product.id} ownedPurchaseId={ownedPurchase?.id} isSellerOwner={user?.id === product.seller.id} />
              </div>
              <div className="mt-3 flex flex-col items-center gap-2">
                <WishlistButton productId={product.id} initialWishlisted={isWishlisted} slug={product.slug} />
                <p className="text-center text-xs leading-5 text-[#82928b]">Keep this product handy for later.</p>
              </div>

              <div className="mt-5 flex items-center justify-center gap-2 border-y border-[#edf1ee] py-3 text-[11px] font-medium text-[#718078]">
                <LockKeyhole className="h-3.5 w-3.5 text-[#16806c]" />
                <span>Secure checkout</span><span aria-hidden="true" className="text-[#bcc7c1]">•</span><span>Download after purchase</span>
              </div>

              <div className="mt-5 flex items-center gap-3 rounded-2xl border border-[#e2ebe5] bg-[#f7faf8] p-3.5 sm:gap-4 sm:p-4">
                <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-[#dff4e9] to-[#d8eeed] text-sm font-bold text-[#12604f] ring-2 ring-white shadow-sm sm:h-14 sm:w-14">
                  {product.seller.image ? (
                    <Image src={product.seller.image} alt={`${product.seller.name}'s profile photo`} width={56} height={56} unoptimized className="h-full w-full object-cover" />
                  ) : (
                    sellerInitials
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#74847c]">Created by</p>
                  <p className="mt-0.5 truncate text-sm font-semibold text-[#1d332d] sm:text-base">{product.seller.name}</p>
                  <p className="mt-0.5 text-xs text-[#718078]">{product.seller._count.products} published product{product.seller._count.products === 1 ? "" : "s"}</p>
                </div>
                <Link href={`/sellers/${product.seller.id}`} className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 shrink-0 rounded-xl border-[#d8e4dc] bg-white px-3 text-xs font-semibold text-[#31564b] hover:border-[#9bbbae] hover:bg-[#f0f8f3] sm:px-3.5 sm:text-sm" })}>
                  Store <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              </div>
            </aside>
          </div>

          <div className="mt-10">
            <ProductMediaPreview
              previewKind={product.previewKind}
              previewAssets={previewAssets}
              demoUrl={demoUrl}
              title={product.title}
              coverImage={imageAssets[0] ? `/api/products/assets/${imageAssets[0].id}` : product.images[0] ?? null}
            />
          </div>

          <div className="mt-10 grid min-w-0 gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section className="min-w-0">
              <div className="border-b border-[#dce3dd] pb-4"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F4C5C]">Product details</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">About this product</h2></div>
              <div className="mt-5 break-words whitespace-pre-wrap text-sm leading-7 text-[#536159] sm:text-base">{product.description}</div>

              {features.length > 0 && <section className="mt-8"><h3 className="text-lg font-semibold">Features</h3><ul className="mt-3 grid gap-3 sm:grid-cols-2">{features.map((feature, index) => <li key={`${index}-${feature}`} className="flex items-start gap-3 rounded-xl border border-[#e3e9e3] bg-white p-4 text-sm leading-6 text-[#3c4c42] shadow-sm"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#e8f4ee]"><Check className="h-3.5 w-3.5 text-[#20826e]" /></span><span className="min-w-0 whitespace-pre-wrap break-words">{feature}</span></li>)}</ul></section>}

              {requirements.length > 0 && <section className="mt-8"><h3 className="text-lg font-semibold">Requirements</h3><ul className="mt-3 grid gap-2 sm:grid-cols-2">{requirements.map((requirement, index) => <li key={`${index}-${requirement}`} className="flex items-start gap-3 rounded-xl bg-[#f4f7f3] px-4 py-3 text-sm leading-6 text-[#536159]"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#35D0BA]" /><span className="min-w-0 whitespace-pre-wrap break-words">{requirement}</span></li>)}</ul></section>}

              <section className="mt-8 rounded-2xl border border-[#dce3dd] bg-white p-5 sm:p-6">
                <div className="flex items-center gap-2"><PackageCheck className="h-5 w-5 text-[#0F4C5C]" /><h3 className="text-lg font-semibold">Product information</h3></div>
                <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Info label="Product type" value={label(product.productType)} />
                  {subtypeLabel && <Info label="Subtype" value={subtypeLabel} />}
                  <Info label="License" value={label(product.licenseType)} />
                  <Info label="Version" value={product.version} />
                  <Info label="Last updated" value={product.updatedAt.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })} />
                  <Info label="Digital files included" value={String(product._count.assets)} />
                  {product.framework && <Info label="Framework" value={product.framework} />}
                  {product.technologies.length > 0 && <Info label="Technologies" value={product.technologies.join(", ")} />}
                  {attributeEntries.map((entry) => <Info key={entry.key} label={entry.label} value={entry.value} />)}
                  {product.supportPeriod && <Info label="Support period" value={product.supportPeriod} />}
                </dl>
                {product.supportInformation && <div className="mt-5 border-t border-[#e7ece7] pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-[#748077]">Support information</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#536159]">{product.supportInformation}</p></div>}
                {product.changelog && <div className="mt-5 border-t border-[#e7ece7] pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-[#748077]">Changelog</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#536159]">{product.changelog}</p></div>}
                {product.documentationSummary && <div className="mt-5 border-t border-[#e7ece7] pt-4"><h4 className="text-sm font-semibold">Documentation summary</h4><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#536159]">{product.documentationSummary}</p></div>}
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 border-t border-[#e7ece7] pt-4"><ExternalTextLink href={docsUrl}><BookOpen className="h-4 w-4" /> Documentation</ExternalTextLink><ExternalTextLink href={githubUrl}><Code2 className="h-4 w-4" /> Source repository</ExternalTextLink></div>
                {product.tags.length > 0 && <div className="mt-5 flex flex-wrap gap-2 border-t border-[#e7ece7] pt-4">{product.tags.map((tag) => <Link key={tag} href={`/marketplace?tag=${encodeURIComponent(tag)}`} className="rounded-full bg-[#eef4e9] px-3 py-1.5 text-xs font-medium text-[#315d4a] transition hover:bg-[#dff0e4] hover:text-[#1d4b39]">#{tag}</Link>)}</div>}
              </section>

              <div className="mt-8"><ProductCompatibility slug={product.slug} documentationUrl={docsUrl} /></div>
              <ProductReviews
                averageRating={product.averageRating}
                reviewCount={product.reviewCount}
                reviews={reviews}
                ratingCounts={ratingCounts}
                productId={product.id}
                slug={product.slug}
                canReview={Boolean(ownedPurchase && !currentReview?.isDeleted)}
                isAuthenticated={user?.status === "ACTIVE"}
                existingReview={currentReview && !currentReview.isDeleted ? currentReview : null}
                reviewUnavailable={Boolean(currentReview?.isDeleted)}
              />
            </section>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#dce3dd] bg-white p-5">
                <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-[#0F4C5C]" /><h2 className="font-semibold">License &amp; support</h2></div>
                <p className="mt-3 text-sm leading-6 text-[#59675e]">This listing includes a {label(product.licenseType).toLowerCase()} license{product.supportPeriod ? ` with ${product.supportPeriod} support` : ""}.</p>
              </section>
              {videoUrl && <section className="rounded-2xl border border-[#dce3dd] bg-white p-5"><p className="text-xs font-semibold uppercase tracking-wide text-[#748077]">Product video</p><p className="mt-2 text-sm text-[#59675e]">The seller has provided a video walkthrough.</p><ExternalTextLink href={videoUrl}>Watch video</ExternalTextLink></section>}
            </aside>
          </div>

          <section className="mt-12 border-t border-[#dce3dd] pt-9">
            <div className="mb-5 flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F4C5C]">Keep exploring</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Related products</h2><p className="mt-1 text-sm text-[#66756b]">Published products in {product.category.name}{product.technologies.length ? " with similar technologies" : ""}.</p></div><Link href="/marketplace" className="hidden items-center gap-1 text-sm font-semibold text-[#0F4C5C] hover:underline sm:inline-flex">Browse marketplace <ArrowUpRight className="h-4 w-4" /></Link></div>
            {relatedProducts.length ? <div className="grid min-w-0 gap-5 sm:grid-cols-2 xl:grid-cols-4">{relatedProducts.map((item) => <ProductCard key={item.id} product={item} />)}</div> : <EmptyProducts message="No related published products yet." />}
          </section>

          <section className="mt-12 border-t border-[#dce3dd] pt-9">
            <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F4C5C]">From this seller</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">More from {product.seller.name}</h2></div>
            {sellerProducts.length ? <div className="grid min-w-0 gap-5 sm:grid-cols-2 xl:grid-cols-4">{sellerProducts.map((item) => <ProductCard key={item.id} product={item} />)}</div> : <EmptyProducts message="This seller has no other published products yet." />}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-xs font-medium text-[#748077]">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-[#263d34]">{value}</dd></div>;
}

function EmptyProducts({ message }: { message: string }) {
  return <div className="rounded-2xl border border-dashed border-[#cdd8ce] bg-white px-6 py-8 text-center text-sm text-[#66756b]"><FileArchive className="mx-auto h-6 w-6 text-[#0F4C5C]/60" /><p className="mt-2">{message}</p></div>;
}
