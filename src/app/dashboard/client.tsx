"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const NAV = [
  { href: "/dashboard", label: "Kitchen overview" },
  { href: "/dashboard/orders", label: "Delivery rounds" },
  { href: "/dashboard/patients", label: "Patients" },
  { href: "/dashboard/interpreter", label: "Interpreter" },
  { href: "/dashboard/menu", label: "Menu & diet plans" },
  { href: "/dashboard/settings", label: "Settings" },
];

export function DashNav() {
  return <NavLinks pathname={usePathname()} />;
}

/** Plain links; also used as the loading fallback before the URL is known. */
export function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Dashboard" className="no-print -mb-px flex gap-1 overflow-x-auto">
      {NAV.map((item) => {
        const active =
          pathname != null && (item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition ${
              active ? "border-accent-500 text-brand-900" : "border-transparent text-muted hover:text-brand-800"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function CopyButton({ text, label = "Copy link" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-small"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {}
      }}
    >
      {copied ? "✓ Copied" : label}
    </button>
  );
}

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button type="button" className="btn-secondary no-print" onClick={() => window.print()}>
      {label}
    </button>
  );
}
