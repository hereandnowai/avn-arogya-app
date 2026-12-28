import { connection } from "next/server";
import { isDemoMode } from "@/lib/demo";
import { demoLogin } from "../actions";

/** Shown only when DEMO_MODE=1. Read at request time so the setting can change without a rebuild. */
export async function DemoLogin() {
  await connection();
  if (!isDemoMode()) return null;
  return (
    <section className="mt-5 rounded-2xl border border-brand-200 bg-brand-50 p-4">
      <h2 className="text-sm font-semibold text-brand-900">Demo</h2>
      <p className="mt-0.5 text-xs text-muted">Sign in with one click. No password needed.</p>
      <form action={demoLogin} className="mt-3 space-y-2">
        <button name="as" value="admin" className="btn-primary w-full">
          Enter as Hospital Admin
        </button>
        <button name="as" value="kitchen" className="btn-secondary w-full">
          Enter as Kitchen Supervisor
        </button>
      </form>
      <p className="mt-3 text-xs text-muted">Admin sees everything, including Menu and Settings.</p>
    </section>
  );
}
