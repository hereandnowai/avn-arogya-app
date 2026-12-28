import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { getStaff } from "@/lib/auth";
import { logout } from "../actions";
import { DashNav, NavLinks } from "./client";

export const metadata: Metadata = { title: "Kitchen dashboard", robots: { index: false } };

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex flex-1 flex-col bg-[#f7f6f1]">
      <header className="no-print border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-3">
          <Brand subtitle="Staff Dashboard" />
          <Suspense fallback={<div className="h-8 w-32 rounded-full bg-cream" />}>
            <StaffBadge />
          </Suspense>
        </div>
        <div className="mx-auto mt-2 max-w-6xl px-4">
          <Suspense fallback={<NavLinks pathname={null} />}>
            <DashNav />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}

async function StaffBadge() {
  const staff = await getStaff();
  if (!staff) return null;
  return (
    <form action={logout} className="flex items-center gap-3">
      <div className="hidden text-right leading-tight sm:block">
        <div className="text-sm font-medium text-ink">{staff.name}</div>
        <div className="text-xs capitalize text-muted">{staff.role}</div>
      </div>
      <button className="btn-small">Sign out</button>
    </form>
  );
}
