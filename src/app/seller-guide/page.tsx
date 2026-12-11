import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  CircleDollarSign,
  FileCheck2,
  Headphones,
  Mail,
  Play,
  ShieldCheck,
  Sparkles,
  Store,
  UploadCloud,
} from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { getCurrentUser } from "@/lib/auth/guards";

export const metadata: Metadata = {
  title: "Seller Guide | Devisima",
  description: "Learn how to become a Devisima seller, publish digital products, and request payouts.",
};

const roadmap = [
  {
    number: "01",
    title: "Apply to sell",
    description: "Tell us about your store, experience, and the digital products you plan to offer.",
    icon: Store,
  },
  {
    number: "02",
    title: "Prepare your listing",
    description: "Create clear product details, previews, licenses, requirements, and support information.",
    icon: FileCheck2,
  },
  {
    number: "03",
    title: "Upload and publish",
    description: "Add your files and submit the listing for review before it goes live.",
    icon: UploadCloud,
  },
  {
    number: "04",
    title: "Earn and grow",
    description: "Track sales, manage orders, support buyers, and request eligible payouts.",
    icon: CircleDollarSign,
  },
];

const checklist = [
  "Create and verify your Devisima account",
  "Prepare a clear store name and description",
  "Collect your portfolio or GitHub link",
  "Know the product type and license you will offer",
];

export default async function SellerGuidePage() {
  const user = await getCurrentUser();

  const content = (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
      {!user && (
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>
      )}

      <header className="relative isolate mb-10 overflow-hidden rounded-[2rem] border border-primary/10 bg-primary px-6 py-8 text-primary-foreground shadow-xl shadow-primary/10 sm:px-8 lg:grid lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:gap-8 lg:px-10 lg:py-10">
        <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-44 h-96 w-96 rounded-full border-[44px] border-primary-foreground/10" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-[-8rem] right-[28%] h-64 w-64 rounded-full bg-accent/10 blur-3xl" />

        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-accent">
            <Play className="h-3.5 w-3.5 fill-current" />
            Seller tutorial
          </p>
          <h1 className="mt-5 max-w-xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]">
            Start selling on Devisima
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-primary-foreground/75 sm:text-lg">
            Follow the video and this roadmap to build a strong store, publish your work, and start earning from digital products.
          </p>
          <Link
            href="/seller/apply"
            className="mt-7 inline-flex h-12 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-accent-foreground shadow-md transition hover:-translate-y-0.5 hover:bg-accent/90"
          >
            Start your application <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="relative mt-8 lg:mt-0">
          <div aria-hidden="true" className="absolute -inset-3 -z-10 rounded-[2rem] bg-accent/15 blur-2xl" />
          <div className="rounded-[1.5rem] border border-white/15 bg-white/[0.08] p-2 shadow-2xl">
            <div className="relative aspect-video overflow-hidden rounded-[1.1rem] bg-black">
              <iframe
                className="absolute inset-0 h-full w-full"
                src="https://www.youtube.com/embed/e4-qpsU0sn4"
                title="How to become a seller on Devisima"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </header>

      <section aria-labelledby="roadmap-heading" className="mb-10">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Your selling roadmap</p>
            <h2 id="roadmap-heading" className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              From application to first sale
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            Four practical stages, with every step documented.
          </p>
        </div>

        <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {roadmap.map((step) => {
            const Icon = step.icon;
            return (
              <article
                key={step.number}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 transition duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-lg hover:shadow-primary/5"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-bold tabular-nums text-primary/35">{step.number}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-foreground">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="border-b border-border px-6 py-5 sm:px-7">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/20 text-primary">
                  <BadgeCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Step 1</p>
                  <h2 className="text-xl font-semibold text-foreground">Create your seller application</h2>
                </div>
              </div>
            </div>
            <div className="px-6 py-6 sm:px-7">
              <ol className="space-y-4">
                {[
                  "Create and verify your Devisima account, then complete the seller application.",
                  "Describe your store and the digital products you plan to offer accurately.",
                  "Add product types and technologies that genuinely reflect your work.",
                  "Wait for the Devisima team to review your application. Rejected applications can be updated and resubmitted.",
                ].map((item, index) => (
                  <li key={item} className="flex gap-3 text-sm leading-6 text-muted-foreground">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/[0.08] text-xs font-bold text-primary">
                      {index + 1}
                    </span>
                    {item}
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="border-b border-border px-6 py-5 sm:px-7">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/20 text-primary">
                  <UploadCloud className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Step 2</p>
                  <h2 className="text-xl font-semibold text-foreground">Prepare and publish products</h2>
                </div>
              </div>
            </div>
            <div className="px-6 py-6 sm:px-7">
              <ul className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Strong presentation", "Use accurate descriptions, screenshots, versions, requirements, and support details."],
                  ["Clear delivery", "Upload the files buyers should receive and verify that every file works."],
                  ["Correct licensing", "Explain the selected license and any restrictions clearly."],
                  ["Review before launch", "Submitted products are not public until Devisima approves them."],
                ].map(([title, description]) => (
                  <li key={title} className="rounded-xl bg-muted/50 p-4">
                    <p className="text-sm font-semibold text-foreground">{title}</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <article className="rounded-2xl border border-border bg-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
                <CircleDollarSign className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-foreground">Sales and commission</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Verified payments record gross sales, commission, and net seller earnings. Review the earnings page for current configured rates and balances.
              </p>
              <Link href="/seller/earnings" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                View earnings <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
            <article className="rounded-2xl border border-border bg-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/20 text-primary">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-foreground">Payouts and support</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Configure a Nigerian bank account, wait for available earnings, and submit an eligible payout request. Contact support if you need help with an order or product issue.
              </p>
              <Link href="/seller/payouts" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
                Open payouts <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="mt-5 text-xl font-semibold text-foreground">Before you apply</h2>
            <ul className="mt-4 space-y-3">
              {checklist.map((item) => (
                <li key={item} className="flex gap-3 text-sm leading-6 text-muted-foreground">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {item}
                </li>
              ))}
            </ul>
            <Link
              href="/seller/apply"
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground transition hover:bg-primary/90"
            >
              Continue application <ArrowRight className="h-4 w-4" />
            </Link>
          </section>

          <section id="seller-help" className="scroll-mt-8 rounded-2xl border border-primary/15 bg-primary/[0.05] p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-primary">
              <Headphones className="h-5 w-5" />
            </div>
            <h2 className="mt-5 text-lg font-semibold text-foreground">Need help?</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Contact support with your store name and a product or payout reference. Never share passwords or banking credentials.
            </p>
            <Link
              href="/contact"
              className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-semibold text-foreground transition hover:bg-muted"
            >
              <Mail className="h-4 w-4" /> Contact support
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );

  if (user) {
    return (
      <DashboardShell
        user={{
          name: user.name,
          email: user.email,
          role: user.role,
          image: user.image,
        }}
      >
        {content}
      </DashboardShell>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 bg-gradient-to-b from-background to-muted/20">
        {content}
      </main>
      <Footer />
    </div>
  );
}
