import Link from "next/link";
import type { ReactNode } from "react";
import { addDays, formatDate, isIsoDate, istNow } from "@/lib/time";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-brand-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Picks the date from ?date=, defaulting to today (India time). */
export function resolveDate(raw: string | string[] | undefined): string {
  return typeof raw === "string" && isIsoDate(raw) ? raw : istNow().date;
}

export function DateTabs({ base, current, extra = "" }: { base: string; current: string; extra?: string }) {
  const today = istNow().date;
  const days = [-1, 0, 1, 2].map((i) => addDays(today, i));
  const label = (d: string) =>
    d === today ? "Today" : d === addDays(today, 1) ? "Tomorrow" : d === addDays(today, -1) ? "Yesterday" : formatDate(d, "en", "short");
  return (
    <div className="no-print mb-5 flex flex-wrap items-center gap-2">
      {days.map((d) => (
        <Link
          key={d}
          href={`${base}?date=${d}${extra}`}
          aria-current={d === current ? "page" : undefined}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition ${
            d === current ? "bg-brand-800 text-white ring-brand-800" : "bg-white text-ink ring-line hover:ring-brand-200"
          }`}
        >
          {label(d)}
          <span className={`ml-1.5 text-xs ${d === current ? "text-brand-100" : "text-muted"}`}>
            {formatDate(d, "en", "short").replace(/^\w+, /, "")}
          </span>
        </Link>
      ))}
    </div>
  );
}

export function Stat({ label, value, hint, tone = "default" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "warn" | "good" }) {
  const color = tone === "warn" ? "text-accent-600" : tone === "good" ? "text-brand-700" : "text-ink";
  return (
    <div className="card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${color}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Badge({ tone, children }: { tone: "green" | "gray" | "amber" | "red" | "blue"; children: ReactNode }) {
  const cls = {
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    gray: "bg-gray-100 text-gray-600 ring-gray-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    red: "bg-red-50 text-red-700 ring-red-200",
    blue: "bg-blue-50 text-blue-700 ring-blue-200",
  }[tone];
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${cls}`}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="card border-dashed p-8 text-center text-sm text-muted">{children}</div>;
}

export function DashSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true">
      <div className="h-8 w-56 rounded-lg bg-white" />
      <div className="grid gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-white" />
        ))}
      </div>
      <div className="h-72 rounded-2xl bg-white" />
    </div>
  );
}
