import { ArrowUpRight, LucideIcon } from "lucide-react";
import Link from "next/link";

interface DashboardStatCardProps {
  title: string;
  value: number | string;
  icon: LucideIcon;
  href: string;
  description?: string;
}

export function DashboardStatCard({ title, value, icon: Icon, href, description }: DashboardStatCardProps) {
  return (
    <Link
      href={href}
      className="group relative block overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 sm:p-5"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full bg-accent/10 transition-transform duration-300 group-hover:scale-125" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="mt-3 break-words text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{value}</p>
          {description && <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>}
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-primary transition-colors group-hover:bg-accent">
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <ArrowUpRight aria-hidden="true" className="absolute bottom-4 right-4 h-4 w-4 text-primary opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
    </Link>
  );
}
