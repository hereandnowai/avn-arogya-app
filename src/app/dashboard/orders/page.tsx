import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { listOrdersForDate } from "@/lib/data";
import { SLOTS, SLOT_KEYS, isSlotKey, type SlotKey } from "@/lib/slots";
import { formatDate, formatTime, istNow } from "@/lib/time";
import { setDelivered } from "../actions";
import { PrintButton } from "../client";
import { Badge, DashSkeleton, DateTabs, Empty, PageHeader, resolveDate } from "../ui";

export default function OrdersPage({ searchParams }: PageProps<"/dashboard/orders">) {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}

function slotMinutes(slot: SlotKey) {
  const [time, ampm] = SLOTS[slot].time.split(" ");
  const [h, m] = time.split(":").map(Number);
  return ((h % 12) + (ampm === "PM" ? 12 : 0)) * 60 + m;
}

/** On today's page, open the meal that's being served now or next. */
function defaultSlot(date: string): SlotKey | "all" {
  const now = istNow();
  if (date !== now.date) return "all";
  return SLOT_KEYS.find((s) => slotMinutes(s) + 60 >= now.minutes) ?? "all";
}

async function Orders({ searchParams }: Pick<PageProps<"/dashboard/orders">, "searchParams">) {
  await requireStaff();
  const sp = await searchParams;
  const date = resolveDate(sp.date);
  const slot: SlotKey | "all" = isSlotKey(sp.slot) ? sp.slot : sp.slot === "all" ? "all" : defaultSlot(date);
  const orders = listOrdersForDate(date);

  return (
    <>
      <PageHeader
        title="Delivery rounds"
        subtitle={<>Room-wise meals for <span className="font-medium text-ink">{formatDate(date)}</span></>}
        actions={<PrintButton label={slot === "all" ? "Print tray tickets" : "Print round sheet"} />}
      />
      <DateTabs base="/dashboard/orders" current={date} extra={`&slot=${slot}`} />

      <div className="no-print mb-5 flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 ring-1 ring-line">
        {(["all", ...SLOT_KEYS] as const).map((s) => {
          const active = s === slot;
          const delivered = s === "all" ? 0 : orders.filter((o) => o.meals.some((m) => m.slot === s && m.delivered_at)).length;
          const total = s === "all" ? orders.length : orders.filter((o) => o.meals.some((m) => m.slot === s && m.option_id != null)).length;
          return (
            <Link
              key={s}
              href={`/dashboard/orders?date=${date}&slot=${s}`}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 rounded-xl px-3 py-2 text-sm transition ${active ? "bg-brand-800 text-white" : "text-ink hover:bg-cream"}`}
            >
              <span className="font-medium">{s === "all" ? "All meals" : SLOTS[s].label.en}</span>
              <span className={`ml-1.5 text-xs ${active ? "text-brand-100" : "text-muted"}`}>
                {s === "all" ? `${total} rooms` : `${delivered}/${total}`}
              </span>
            </Link>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <Empty>No orders for this day.</Empty>
      ) : slot === "all" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map((o) => (
            <article key={o.id} className="card print-break p-4">
              <header className="flex items-start justify-between gap-2 border-b border-dashed border-line pb-2">
                <div>
                  <p className="text-lg font-semibold text-brand-900">Room {o.patient.room}</p>
                  <p className="whitespace-nowrap text-xs text-muted">{o.patient.block}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium uppercase">{o.patient.name}</p>
                  <p className="text-xs text-muted">{o.plan_name}</p>
                </div>
              </header>
              {o.dietary_notes && <p className="mt-2 rounded-lg bg-red-50 px-2 py-1 text-xs font-medium text-red-700">⚠ {o.dietary_notes}</p>}
              <ul className="mt-2 space-y-1.5 text-sm">
                {SLOT_KEYS.map((s) => {
                  const m = o.meals.find((x) => x.slot === s);
                  const att = o.attender.filter((a) => a.slot === s);
                  return (
                    <li key={s} className="flex gap-2">
                      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${m?.option_id ? SLOTS[s].tone.dot : "bg-gray-300"}`} />
                      <div className="min-w-0">
                        <span className="text-xs text-muted">{SLOTS[s].label.en}: </span>
                        {m?.option_id ? (
                          <>
                            <span className="font-medium">{m.title}</span>
                            {m.delivered_at && <span className="ml-1 text-xs text-emerald-700">✓</span>}
                            {m.note && <span className="block text-xs italic text-accent-700">“{m.note}”</span>}
                          </>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                        {att.map((a) => (
                          <span key={a.id} className="block text-xs text-blue-700">
                            + Attender: {a.title} × {a.qty}
                          </span>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </article>
          ))}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line bg-cream text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Room</th>
                <th className="px-4 py-2.5 font-medium">Patient</th>
                <th className="px-4 py-2.5 font-medium">{SLOTS[slot].label.en}</th>
                <th className="px-4 py-2.5 font-medium">Attender</th>
                <th className="no-print px-4 py-2.5 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((o) => {
                const m = o.meals.find((x) => x.slot === slot);
                const att = o.attender.filter((a) => a.slot === slot);
                const served = m?.option_id != null || att.length > 0;
                const deliveredAt = m?.delivered_at ?? att.find((a) => a.delivered_at)?.delivered_at ?? null;
                return (
                  <tr key={o.id} className={`align-top ${deliveredAt ? "bg-emerald-50/40" : ""}`}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-brand-900">{o.patient.room}</p>
                      <p className="whitespace-nowrap text-xs text-muted">{o.patient.block}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium uppercase">{o.patient.name}</p>
                      <p className="text-xs text-muted">{o.plan_name}</p>
                      {o.dietary_notes && <p className="mt-1 text-xs font-medium text-red-700">⚠ {o.dietary_notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {m?.option_id ? (
                        <>
                          <p className="font-medium">{m.title}</p>
                          <p className="text-xs text-muted">{m.items.join(" · ")}</p>
                          {m.note && <p className="mt-1 text-xs italic text-accent-700">“{m.note}”</p>}
                        </>
                      ) : (
                        <span className="text-muted">Skipped</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {att.length ? att.map((a) => <p key={a.id}>{a.title} × {a.qty}</p>) : <span className="text-muted">—</span>}
                    </td>
                    <td className="no-print px-4 py-3 text-right">
                      {served ? (
                        <form action={setDelivered} className="inline-flex flex-col items-end gap-1">
                          <input type="hidden" name="order_id" value={o.id} />
                          <input type="hidden" name="slot" value={slot} />
                          <input type="hidden" name="delivered" value={deliveredAt ? "0" : "1"} />
                          {deliveredAt ? (
                            <>
                              <Badge tone="green">Delivered {formatTime(deliveredAt)}</Badge>
                              <button className="text-xs text-muted underline hover:text-ink">Undo</button>
                            </>
                          ) : (
                            <button className="btn-primary whitespace-nowrap px-4 py-1.5 text-xs">Mark delivered</button>
                          )}
                        </form>
                      ) : (
                        <Badge tone="gray">Nothing to serve</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
