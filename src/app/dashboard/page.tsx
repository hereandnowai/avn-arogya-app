import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { summariseDay } from "@/lib/kitchen";
import { baseUrl, orderLink, whatsappLink } from "@/lib/links";
import { SLOTS } from "@/lib/slots";
import { addDays, formatDate, hmLabel, istNow } from "@/lib/time";
import { CopyButton, PrintButton } from "./client";
import { Badge, DashSkeleton, DateTabs, Empty, PageHeader, Stat, resolveDate } from "./ui";

export default function OverviewPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}

async function Overview({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  await requireStaff();
  const sp = await searchParams;
  const date = resolveDate(sp.date);
  const settings = getSettings();
  const summary = summariseDay(date);
  const base = await baseUrl();
  const { date: today } = istNow();
  const cutoffLabel = hmLabel(settings.cutoff_time);
  const isTomorrow = date === addDays(today, 1);

  return (
    <>
      {sp.denied && (
        <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">
          That page is for admins only.
        </p>
      )}
      <PageHeader
        title="Kitchen overview"
        subtitle={
          <>
            Production sheet for <span className="font-medium text-ink">{formatDate(date)}</span>
            {isTomorrow && ` · patient ordering closes at ${cutoffLabel} today`}
          </>
        }
        actions={<PrintButton label="Print production sheet" />}
      />
      <DateTabs base="/dashboard" current={date} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Patients in" value={summary.patients.length} hint="admitted on this day" />
        <Stat
          label="Orders placed"
          value={`${summary.orders.length}/${summary.patients.length}`}
          tone={summary.pending.length ? "default" : "good"}
          hint={summary.pending.length ? `${summary.pending.length} still to order` : "everyone has ordered"}
        />
        <Stat label="Special diets" value={summary.specialDiets.length} hint="with doctor's instructions" tone={summary.specialDiets.length ? "warn" : "default"} />
        <Stat label="Attender meals" value={summary.attenderQty} hint={`₹${summary.attenderAmount.toLocaleString("en-IN")} to bill`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">What to cook</h2>
          {summary.orders.length === 0 ? (
            <Empty>No orders for this day yet.</Empty>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {summary.slots.map((s) => {
                const meta = SLOTS[s.slot];
                return (
                  <article key={s.slot} className="card print-break overflow-hidden">
                    <header className={`flex items-center justify-between px-4 py-2.5 ${meta.tone.card}`}>
                      <h3 className={`flex items-center gap-2 text-sm font-semibold ${meta.tone.text}`}>
                        <span className={`size-2 rounded-full ${meta.tone.dot}`} />
                        {meta.label.en}
                        <span className="font-normal text-muted">· {meta.time}</span>
                      </h3>
                      <span className="text-xs text-muted">
                        {s.served} plates{s.delivered ? ` · ${s.delivered} delivered` : ""}
                      </span>
                    </header>
                    <ul className="divide-y divide-line">
                      {s.dishes.map((d) => (
                        <li key={d.optionId} className="px-4 py-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-medium text-ink">{d.title}</p>
                              <p className="text-xs text-muted">{d.items.join(" · ")}</p>
                            </div>
                            <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-lg font-semibold tabular-nums text-brand-800">
                              {d.count}
                            </span>
                          </div>
                          {d.notes.length > 0 && (
                            <ul className="mt-1.5 space-y-0.5">
                              {d.notes.map((n, i) => (
                                <li key={i} className="text-xs text-accent-700">
                                  <span className="font-semibold">Rm {n.room}</span> — {n.note}
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                      {s.attender.map((a) => (
                        <li key={a.title} className="flex items-center justify-between bg-blue-50/50 px-4 py-2 text-sm">
                          <span>
                            <Badge tone="blue">Attender</Badge> <span className="ml-1">{a.title}</span>
                          </span>
                          <span className="font-semibold tabular-nums text-blue-800">{a.qty}</span>
                        </li>
                      ))}
                      {s.skipped > 0 && <li className="px-4 py-2 text-xs text-muted">{s.skipped} skipped</li>}
                    </ul>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Doctor&apos;s instructions</h2>
            {summary.specialDiets.length === 0 ? (
              <Empty>None for this day.</Empty>
            ) : (
              <ul className="card divide-y divide-line">
                {summary.specialDiets.map((s) => (
                  <li key={s.room + s.name} className="px-4 py-2.5 text-sm">
                    <p className="font-medium text-ink">
                      Rm {s.room} · {s.name}
                    </p>
                    <p className="text-red-700">{s.text}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="no-print">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
              Not ordered yet {summary.pending.length > 0 && <span className="text-accent-600">({summary.pending.length})</span>}
            </h2>
            {summary.pending.length === 0 ? (
              <Empty>Everyone has ordered. 🎉</Empty>
            ) : (
              <ul className="card divide-y divide-line">
                {summary.pending.map((p) => {
                  const link = orderLink(base, p.token);
                  return (
                    <li key={p.id} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-ink">
                          Rm {p.room} · {p.name}
                        </p>
                        <span className="text-xs text-muted">{p.plan_name}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Link href={`/order/${p.token}?date=${date}`} className="btn-small" target="_blank">
                          Order for patient
                        </Link>
                        <CopyButton text={link} />
                        {p.phone && (
                          <a href={whatsappLink(p.phone, p.name, link, cutoffLabel)} target="_blank" rel="noreferrer" className="btn-small">
                            WhatsApp reminder
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
