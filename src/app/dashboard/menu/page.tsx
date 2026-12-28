import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { getMenu, getPlans } from "@/lib/data";
import { SLOTS, SLOT_KEYS } from "@/lib/slots";
import { Badge, DashSkeleton, PageHeader } from "../ui";
import { OptionForm, PlanForm } from "./forms";

export default function MenuPage() {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Menu />
    </Suspense>
  );
}

async function Menu() {
  await requireStaff("admin");
  const plans = getPlans(true);
  const menu = getMenu(true);
  const planName = new Map(plans.map((p) => [p.id, p.name]));

  return (
    <>
      <PageHeader title="Menu & diet plans" subtitle="Changes show up for patients straight away. Orders already placed keep the dishes they chose." />

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">Diet plans</h2>
        <div className="card divide-y divide-line">
          {plans.map((p) => (
            <PlanForm key={p.id} plan={p} />
          ))}
          <div className="bg-cream/60">
            <PlanForm />
          </div>
        </div>
      </section>

      {(["patient", "attender"] as const).map((audience) => (
        <section key={audience} className="mb-8">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-muted">
            {audience === "patient" ? "Patient menu" : "Attender menu (billed per serving)"}
          </h2>
          <p className="mb-3 text-xs text-muted">
            {audience === "patient"
              ? "Patients see only the options for their diet plan. Click an option to edit it."
              : "Shown only to patients with attenders."}
          </p>
          <div className="grid gap-3 lg:grid-cols-2">
            {SLOT_KEYS.map((slot) => {
              const options = menu.filter((o) => o.slot === slot && o.audience === audience);
              const meta = SLOTS[slot];
              return (
                <article key={slot} className="card overflow-hidden">
                  <header className={`flex items-center justify-between px-4 py-2.5 ${meta.tone.card}`}>
                    <h3 className={`flex items-center gap-2 text-sm font-semibold ${meta.tone.text}`}>
                      <span className={`size-2 rounded-full ${meta.tone.dot}`} />
                      {meta.label.en}
                    </h3>
                    <span className="text-xs text-muted">{meta.time}</span>
                  </header>
                  <ul className="divide-y divide-line">
                    {options.map((o) => (
                      <li key={o.id}>
                        <details className="group">
                          <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-2.5 hover:bg-cream">
                            <div className="min-w-0">
                              <p className={`font-medium ${o.active ? "text-ink" : "text-muted line-through"}`}>{o.title}</p>
                              <p className="truncate text-xs text-muted">{o.items.join(" · ")}</p>
                            </div>
                            <div className="flex shrink-0 flex-wrap justify-end gap-1">
                              {audience === "attender" ? (
                                <Badge tone="blue">₹{o.price}</Badge>
                              ) : o.plan_ids.length === 0 ? (
                                <Badge tone="gray">All plans</Badge>
                              ) : (
                                o.plan_ids.map((id) => (
                                  <Badge key={id} tone="green">
                                    {planName.get(id) ?? "?"}
                                  </Badge>
                                ))
                              )}
                              {!o.active && <Badge tone="amber">Hidden</Badge>}
                            </div>
                          </summary>
                          <div className="border-t border-line bg-cream/50 p-4">
                            <OptionForm option={o} plans={plans} audience={audience} />
                          </div>
                        </details>
                      </li>
                    ))}
                    <li>
                      <details>
                        <summary className="cursor-pointer list-none px-4 py-2.5 text-sm font-medium text-brand-700 hover:bg-cream">
                          + Add {audience === "attender" ? "attender item" : "option"}
                        </summary>
                        <div className="border-t border-line bg-cream/50 p-4">
                          <OptionForm plans={plans} slot={slot} audience={audience} />
                        </div>
                      </details>
                    </li>
                  </ul>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
