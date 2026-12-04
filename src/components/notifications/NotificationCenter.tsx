"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, CheckCheck, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, CreditCard, Download, MessageSquareText, PackageCheck, ShoppingBag, Store, Wallet } from "lucide-react";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: Date | string;
};

const iconByType: Record<string, typeof Bell> = {
  ORDER_CREATED: ShoppingBag,
  ORDER_PAID: CreditCard,
  PAYMENT_FAILED: CircleAlert,
  PURCHASE_READY: Download,
  DOWNLOAD_AVAILABLE: Download,
  SELLER_APPLICATION_SUBMITTED: Store,
  SELLER_APPLICATION_APPROVED: Store,
  SELLER_APPLICATION_REJECTED: Store,
  PRODUCT_SUBMITTED: PackageCheck,
  PRODUCT_APPROVED: PackageCheck,
  PRODUCT_REJECTED: PackageCheck,
  PRODUCT_CHANGES_REQUESTED: PackageCheck,
  FOLLOWED_STORE_NEW_PRODUCT: Store,
  NEW_REVIEW: MessageSquareText,
  REVIEW_APPROVED: MessageSquareText,
  REVIEW_REJECTED: MessageSquareText,
  PAYOUT_REQUESTED: Wallet,
  PAYOUT_APPROVED: Wallet,
  PAYOUT_PROCESSING: Wallet,
  PAYOUT_COMPLETED: Wallet,
  PAYOUT_FAILED: Wallet,
  SELLER_SALE: Wallet,
  EARNINGS_AVAILABLE: Wallet,
  REFUND_REQUESTED: CreditCard,
  REFUND_APPROVED: CreditCard,
  REFUND_REJECTED: CreditCard,
  REFUND_COMPLETED: CreditCard,
};

export function NotificationCenter({ notifications, page, totalPages, total, unreadCount, unreadOnly }: {
  notifications: NotificationItem[];
  page: number;
  totalPages: number;
  total: number;
  unreadCount: number;
  unreadOnly: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(notifications);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [currentTotal, setCurrentTotal] = useState(total);
  const [currentUnreadCount, setCurrentUnreadCount] = useState(unreadCount);

  async function markAllRead() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/notifications", { method: "POST" });
      if (!response.ok) throw new Error("Notifications could not be marked as read. Try again.");
      setItems((current) => unreadOnly ? [] : current.map((item) => ({ ...item, isRead: true })));
      setCurrentUnreadCount(0);
      if (unreadOnly) setCurrentTotal(0);
      window.dispatchEvent(new Event("devisima:notifications-updated"));
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Notifications could not be marked as read.");
    } finally {
      setPending(false);
    }
  }

  async function openNotification(notification: NotificationItem) {
    if (!notification.isRead) {
      try {
        const response = await fetch(`/api/notifications/${encodeURIComponent(notification.id)}`, { method: "PATCH" });
        if (!response.ok) throw new Error("This notification could not be marked as read.");
        setItems((current) => unreadOnly
          ? current.filter((item) => item.id !== notification.id)
          : current.map((item) => item.id === notification.id ? { ...item, isRead: true } : item));
        setCurrentUnreadCount((current) => Math.max(0, current - 1));
        if (unreadOnly) setCurrentTotal((current) => Math.max(0, current - 1));
        window.dispatchEvent(new Event("devisima:notifications-updated"));
        router.refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "This notification could not be marked as read.");
        return;
      }
    }
    router.push(notification.link ?? "/notifications");
  }

  const previousHref = page > 1 ? notificationPageUrl(page - 1, unreadOnly) : null;
  const nextHref = page < totalPages ? notificationPageUrl(page + 1, unreadOnly) : null;

  return (
    <section aria-label="Notifications" className="space-y-4">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <nav aria-label="Notification filters" className="flex w-fit rounded-xl bg-muted p-1">
          <Link
            href="/notifications"
            aria-current={!unreadOnly ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              !unreadOnly ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            All activity
          </Link>
          <Link
            href="/notifications?filter=unread"
            aria-current={unreadOnly ? "page" : undefined}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              unreadOnly ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Unread
            <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] font-bold ${
              unreadOnly ? "bg-primary/10 text-primary" : "bg-background text-muted-foreground"
            }`}>{currentUnreadCount}</span>
          </Link>
        </nav>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          <p className="text-xs font-medium text-muted-foreground">
            {unreadOnly ? `${currentTotal} unread ${currentTotal === 1 ? "update" : "updates"}` : `${currentTotal} ${currentTotal === 1 ? "notification" : "notifications"}`}
          </p>
          {currentUnreadCount > 0 && (
            <button
              type="button"
              disabled={pending}
              onClick={() => void markAllRead()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary/30 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4 text-primary" />
              {pending ? "Marking as read…" : "Mark all as read"}
            </button>
          )}
        </div>
      </div>
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="font-semibold underline underline-offset-2">Dismiss</button>
        </div>
      )}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-6 py-14 text-center shadow-sm sm:py-16">
          <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary">
            {unreadOnly ? <CheckCircle2 className="h-7 w-7" /> : <Bell className="h-7 w-7" />}
            <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-card bg-accent" />
          </span>
          <h2 className="mt-5 text-xl font-semibold tracking-tight text-foreground">
            {unreadOnly ? "You’re all caught up" : "No notifications yet"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            {unreadOnly
              ? "There are no unread updates right now. You can still review your full notification history."
              : "Updates about your purchases, products, payments and account activity will appear here."}
          </p>
          <Link
            href={unreadOnly ? "/notifications" : "/settings/notifications"}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            {unreadOnly ? "View all activity" : "Manage notification settings"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {items.map((item) => {
              const Icon = iconByType[item.type] ?? Bell;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void openNotification(item)}
                    className={`group relative flex w-full items-start gap-4 overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:p-5 ${
                      item.isRead
                        ? "border-border bg-card hover:border-primary/25"
                        : "border-primary/20 bg-card shadow-sm hover:border-primary/40"
                    }`}
                  >
                    {!item.isRead && <span aria-hidden="true" className="absolute inset-y-4 left-0 w-1 rounded-r-full bg-primary" />}
                    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl transition-colors ${
                      item.isRead ? "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary" : "bg-primary/10 text-primary"
                    }`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground sm:text-base">{item.title}</span>
                          {!item.isRead && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                              New
                            </span>
                          )}
                        </span>
                        <time dateTime={new Date(item.createdAt).toISOString()} className="shrink-0 text-xs font-medium text-muted-foreground">
                          {relativeTime(item.createdAt)}
                        </time>
                      </span>
                      <span className="mt-1.5 block text-sm leading-6 text-muted-foreground">{item.message}</span>
                      <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                        View update
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {totalPages > 1 && (
            <nav aria-label="Notification pagination" className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm font-medium text-muted-foreground">Page <span className="font-semibold text-foreground">{page}</span> of {totalPages}</span>
              <div className="flex gap-2">
                {previousHref ? (
                  <Link href={previousHref} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-foreground transition hover:border-primary/30 hover:bg-muted">
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Link>
                ) : (
                  <span aria-disabled="true" className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-muted-foreground opacity-50">
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </span>
                )}
                {nextHref ? (
                  <Link href={nextHref} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90">
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <span aria-disabled="true" className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground opacity-40">
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </span>
                )}
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function notificationPageUrl(page: number, unreadOnly: boolean) {
  return `/notifications?page=${page}${unreadOnly ? "&filter=unread" : ""}`;
}

function relativeTime(value: Date | string) {
  const date = new Date(value);
  const elapsed = Math.max(0, Date.now() - date.getTime());
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return date.toLocaleDateString();
}
