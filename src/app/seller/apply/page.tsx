import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/guards";
import { db } from "@/lib/db/prisma";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SellerApplicationForm } from "@/components/seller/SellerApplicationForm";
import { RejectedSellerApplication } from "@/components/seller/RejectedSellerApplication";
import { Sparkles, ArrowUpRight, Clock, CheckCircle, CircleCheck, ClipboardCheck, Bell, Play } from "lucide-react";

export default async function SellerApplyPage({ searchParams }: { searchParams: Promise<{ submitted?: string; draftDeleted?: string }> }) {
  const user = await requireAuth("/seller/apply");
  if (user.role === "SELLER") redirect("/seller/dashboard");
  if (user.role === "ADMIN") redirect("/admin");

  const application = await db.sellerApplication.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      status: true,
      version: true,
      storeName: true,
      description: true,
      productTypes: true,
      technologies: true,
      portfolioUrl: true,
      githubUrl: true,
      whyJoin: true,
      rejectionReason: true,
      reviewedAt: true,
      createdAt: true,
      history: {
        orderBy: { createdAt: "desc" },
        select: { action: true, version: true, reason: true, createdAt: true },
      },
    },
  });
  if (user.isSellerSuspended) {
    return (
      <DashboardShell user={user}>
        <section className="mx-auto max-w-3xl rounded-2xl border border-amber-500/25 bg-card p-6 shadow-sm sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">Seller account access</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">Seller access is temporarily restricted</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Your Devisima account remains active for buyer features and access to your purchases. Seller tools and product listings are temporarily unavailable while the restriction is in place.
          </p>
          {user.sellerSuspensionReason && (
            <div className="mt-5 rounded-xl border border-border bg-muted/40 p-4">
              <h2 className="text-sm font-semibold text-foreground">Reason provided by the review team</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{user.sellerSuspensionReason}</p>
            </div>
          )}
          <Link href="/contact" className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            Contact support
          </Link>
        </section>
      </DashboardShell>
    );
  }
  if (application?.status === "REJECTED" || application?.status === "CHANGES_REQUESTED") {
    return (
      <DashboardShell user={user}>
        <RejectedSellerApplication application={{
          id: application.id,
          status: application.status,
          version: application.version,
          storeName: application.storeName,
          description: application.description,
          productTypes: application.productTypes,
          technologies: application.technologies,
          portfolioUrl: application.portfolioUrl,
          githubUrl: application.githubUrl,
          whyJoin: application.whyJoin,
          rejectionReason: application.rejectionReason,
          reviewedAt: application.reviewedAt?.toISOString() ?? null,
          history: application.history.map((event) => ({
            action: event.action,
            version: event.version,
            reason: event.reason,
            createdAt: event.createdAt.toISOString(),
          })),
        }} />
      </DashboardShell>
    );
  }
  if (application?.status === "PENDING") {
    return (
      <DashboardShell user={user}>
        <section className="relative isolate mb-8 overflow-hidden rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-20 -top-36 -z-10 h-80 w-80 rounded-full border-[40px] border-border/20" />
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-accent"><Sparkles className="h-4 w-4" /> Seller program</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Application under review</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-primary-foreground/70 sm:text-base">
            Thanks for applying to become a Devisima seller. Our team will review your application and notify you when a decision has been made.
          </p>
        </section>

        <div className="mx-auto grid max-w-6xl gap-5 xl:grid-cols-[1.45fr_0.85fr]">
          <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
            <div className="border-b border-border bg-gradient-to-br from-primary/[0.07] via-card to-accent/[0.08] p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                    <ClipboardCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Application status</p>
                    <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Review in progress</h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">Our team is taking a look at your seller application.</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                  Pending review
                </span>
              </div>

              <div aria-label="Application review progress" className="mt-8 grid grid-cols-3 gap-3 sm:gap-5">
                <div className="relative min-w-0">
                  <span aria-hidden="true" className="pointer-events-none absolute left-4 top-4 z-0 h-0.5 w-[calc(100%+0.75rem)] overflow-hidden rounded-full bg-primary/20">
                    <span className="seller-review-progress-sweep absolute inset-y-0 left-0 w-1/3 rounded-full bg-primary" />
                  </span>
                  <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <CheckCircle className="h-4 w-4" />
                  </span>
                  <p className="mt-2 text-xs font-semibold text-foreground sm:text-sm">Submitted</p>
                  <p className="mt-1 text-xs text-muted-foreground">Application received</p>
                </div>
                <div className="relative min-w-0">
                  <span aria-hidden="true" className="pointer-events-none absolute left-4 top-4 z-0 h-0.5 w-[calc(100%+0.75rem)] rounded-full bg-border" />
                  <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 border-primary bg-card text-primary">
                    <Clock className="h-4 w-4" />
                  </span>
                  <p className="mt-2 text-xs font-semibold text-primary sm:text-sm">In review</p>
                  <p className="mt-1 text-xs text-muted-foreground">With our team now</p>
                </div>
                <div className="relative min-w-0">
                  <span className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
                    <CircleCheck className="h-4 w-4" />
                  </span>
                  <p className="mt-2 text-xs font-semibold text-muted-foreground sm:text-sm">Decision</p>
                  <p className="mt-1 text-xs text-muted-foreground">We&apos;ll let you know</p>
                </div>
              </div>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2 sm:p-8">
              <div className="rounded-2xl border border-border bg-background/70 p-4">
                <p className="text-xs font-medium text-muted-foreground">Store name</p>
                <p className="mt-1 truncate text-sm font-semibold text-foreground">{application.storeName}</p>
              </div>
              <div className="rounded-2xl border border-border bg-background/70 p-4">
                <p className="text-xs font-medium text-muted-foreground">Submitted on</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {new Date(application.createdAt).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </p>
              </div>
            </div>
          </section>

          <aside className="flex flex-col rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/20 text-primary">
              <Bell className="h-5 w-5" />
            </div>
            <h2 className="mt-5 text-lg font-semibold tracking-tight text-foreground">What happens next?</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              We&apos;ll review your store details and the products you plan to offer. You can keep using Devisima while you wait.
            </p>
            <div className="mt-5 rounded-2xl bg-muted/60 p-4">
              <p className="text-sm font-semibold text-foreground">We&apos;ll keep you posted</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">We&apos;ll notify you when there&apos;s an update on your application.</p>
            </div>
            <Link
              href="/dashboard"
              className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
            >
              Return to dashboard <ArrowUpRight className="h-4 w-4" />
            </Link>
          </aside>
        </div>
      </DashboardShell>
    );
  }

  const params = await searchParams;
  const draftApplication = application?.status === "DRAFT" ? application : null;
  return (
    <DashboardShell user={user}>
      <section className="relative isolate mb-8 overflow-hidden rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-20 -top-36 -z-10 h-80 w-80 rounded-full border-[40px] border-border/20" />
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-accent"><Sparkles className="h-4 w-4" /> Seller program</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Apply to become a seller</h1>
        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <p className="max-w-xl text-sm leading-6 text-primary-foreground/70 sm:text-base">
            Tell us about your store and the digital products you plan to offer. Every application is reviewed by the Devisima team.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/seller-guide"
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-fit items-center gap-2 rounded-xl border border-primary-foreground/25 bg-primary-foreground/10 px-5 py-3 text-sm font-bold text-primary-foreground transition hover:bg-primary-foreground/15"
            >
              <Play className="h-4 w-4 fill-current" /> Watch seller tutorial
            </Link>
            <Link href="/marketplace" className="inline-flex w-fit items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-accent-foreground transition hover:bg-accent/90">
              Browse marketplace <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <div className="rounded-2xl border border-border bg-card p-8 sm:p-10">
        {params.submitted === "1" && (
          <div className="mb-6 flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-200 p-4">
            <CheckCircle className="h-5 w-5 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold text-emerald-900">Application submitted</p>
              <p className="text-xs text-emerald-700">Your application is pending review. We&apos;ll notify you when a decision has been made.</p>
            </div>
          </div>
        )}

        {params.draftDeleted === "1" && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <CheckCircle className="h-5 w-5 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold text-emerald-900">Draft deleted</p>
              <p className="text-xs text-emerald-700">Your unfinished application was deleted and was not sent for review.</p>
            </div>
          </div>
        )}

        <SellerApplicationForm
          key={draftApplication?.id ?? "new"}
          initialApplication={draftApplication ? {
            id: draftApplication.id,
            storeName: draftApplication.storeName,
            description: draftApplication.description,
            productTypes: draftApplication.productTypes,
            technologies: draftApplication.technologies,
            portfolioUrl: draftApplication.portfolioUrl,
            githubUrl: draftApplication.githubUrl,
            whyJoin: draftApplication.whyJoin,
          } : undefined}
        />
      </div>
    </DashboardShell>
  );
}
