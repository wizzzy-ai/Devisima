import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BellRing, Sparkles } from "lucide-react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { requireAuth } from "@/lib/auth/guards";
import { getNotifications, getUnreadNotificationCount } from "@/lib/notifications";

export const metadata: Metadata = { title: "Notifications | Devisima", description: "Updates about your Devisima account activity.", robots: "noindex" };

export default async function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  const user = await requireAuth("/notifications");
  if (user.status !== "ACTIVE") redirect("/forbidden");
  const params = await searchParams;
  const pageValue = Number(params.page);
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 ? Math.min(pageValue, 100_000) : 1;
  const unreadOnly = params.filter === "unread";
  const [result, unreadCount] = await Promise.all([
    getNotifications(user.id, { page, limit: 20, unreadOnly }),
    getUnreadNotificationCount(user.id),
  ]);

  return (
    <DashboardShell user={user}>
      <div className="mx-auto max-w-6xl">
        <section className="relative isolate mb-8 overflow-hidden rounded-[2rem] bg-primary px-6 py-8 text-primary-foreground shadow-sm sm:px-10 sm:py-10">
          <div className="pointer-events-none absolute -right-16 -top-32 -z-10 h-72 w-72 rounded-full border-[36px] border-white/10" />
          <div className="pointer-events-none absolute -bottom-36 right-40 -z-10 h-64 w-64 rounded-full border-[28px] border-white/[0.07]" />
          <div className="relative flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-accent">
                <Sparkles className="h-4 w-4" />
                Your account
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Notifications</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-primary-foreground/75 sm:text-base">
                Important updates about your purchases, products, payments and account activity.
              </p>
            </div>
            <div className="flex w-fit items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent/20 text-accent">
                <BellRing className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-2xl font-bold leading-none">{unreadCount}</span>
                <span className="mt-1 block text-xs font-medium text-primary-foreground/70">unread updates</span>
              </span>
            </div>
          </div>
        </section>
        <NotificationCenter
          key={`${page}-${unreadOnly ? "unread" : "all"}`}
          notifications={result.notifications}
          page={result.page}
          totalPages={result.totalPages}
          total={result.total}
          unreadCount={unreadCount}
          unreadOnly={unreadOnly}
        />
      </div>
    </DashboardShell>
  );
}
