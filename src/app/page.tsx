import Link from "next/link";
import { Brand } from "@/components/brand";
import { FindMealsForm } from "./find-meals-form";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Brand />
          <Link href="/login" className="text-sm font-medium text-brand-800 hover:underline">
            Staff login
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-8 px-4 py-10 md:grid-cols-[1.1fr_1fr] md:items-center md:py-16">
        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-600">AVN Arogya Ayurvedic Hospital</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight text-brand-900 md:text-4xl">
            Satvik meals from our kitchen,
            <br />
            <span className="text-accent-600">chosen from your bed.</span>
          </h1>
          <p className="mt-4 max-w-md text-muted">
            Pick tomorrow&apos;s breakfast, lunch, dinner and snacks in English, தமிழ் or हिंदी. Every meal follows your
            diet plan and your doctor&apos;s instructions.
          </p>
          <ol className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              ["1", "Scan the QR", "on your bedside card, or use the link sent on WhatsApp"],
              ["2", "Choose meals", "one option per meal, or skip what you don't need"],
              ["3", "Get it served", "the kitchen prepares it as per your diet plan"],
            ].map(([n, title, text]) => (
              <li key={n} className="rounded-2xl bg-white p-4 ring-1 ring-line">
                <span className="grid size-7 place-items-center rounded-full bg-brand-800 text-xs font-semibold text-white">{n}</span>
                <p className="mt-2 text-sm font-semibold text-ink">{title}</p>
                <p className="text-xs text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-3xl bg-brand-800 p-6 text-white shadow-xl md:p-8">
          <h2 className="text-lg font-semibold">Find my meals</h2>
          <p className="mt-1 text-sm text-brand-100">No link handy? Enter your room and mobile number.</p>
          <FindMealsForm />
        </section>
      </main>

      <footer className="border-t border-line py-4 text-center text-xs text-muted">
        AVN Arogya Ayurvedic Hospital · Madurai · Kitchen: +91 95002 92220
      </footer>
    </div>
  );
}
