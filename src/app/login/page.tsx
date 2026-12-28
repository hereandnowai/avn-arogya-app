import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Suspense } from "react";
import { DemoLogin } from "./demo-login";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff login" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-3xl border border-line bg-white p-7 shadow-sm">
        <Brand subtitle="Kitchen & Staff" />
        <h1 className="mt-6 text-xl font-semibold text-ink">Staff login</h1>
        <p className="text-sm text-muted">Kitchen, dietary and nursing staff.</p>
        <Suspense fallback={null}>
          <DemoLogin />
        </Suspense>
        <LoginForm />
      </div>
      <Link href="/" className="mt-6 text-sm text-muted hover:text-brand-800">
        ← Patient page
      </Link>
    </main>
  );
}
