"use client";

import { useActionState } from "react";
import type { MenuOption, Plan } from "@/lib/data";
import { SLOTS, SLOT_KEYS, type SlotKey } from "@/lib/slots";
import { saveOption, savePlan, saveSettings } from "../actions";

function Status({ state, pending }: { state: { error?: string; ok?: boolean } | undefined; pending: boolean }) {
  if (pending) return <span className="text-xs text-muted">Saving…</span>;
  if (state?.error) return <span role="alert" className="text-xs text-red-600">{state.error}</span>;
  if (state?.ok) return <span className="text-xs text-emerald-700">✓ Saved</span>;
  return null;
}

export function PlanForm({ plan }: { plan?: Plan }) {
  const [state, action, pending] = useActionState(savePlan, undefined);
  return (
    <form action={action} className="grid items-end gap-3 p-4 sm:grid-cols-[1.2fr_1.6fr_110px_auto_auto]">
      {plan && <input type="hidden" name="id" value={plan.id} />}
      <label>
        <span className="label">Plan name</span>
        <input name="name" required defaultValue={plan?.name} className="input mt-1" />
      </label>
      <label>
        <span className="label">Description</span>
        <input name="description" defaultValue={plan?.description} className="input mt-1" />
      </label>
      <label>
        <span className="label">₹ / day</span>
        <input name="price_per_day" type="number" min={0} required defaultValue={plan?.price_per_day} className="input mt-1" />
      </label>
      {plan ? (
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={plan.active} className="size-4 accent-brand-700" /> Active
        </label>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2 pb-0.5">
        <button className={plan ? "btn-secondary" : "btn-primary"}>{plan ? "Save" : "Add plan"}</button>
        <Status state={state} pending={pending} />
      </div>
    </form>
  );
}

export function OptionForm({
  option,
  plans,
  slot,
  audience,
}: {
  option?: MenuOption;
  plans: Plan[];
  slot?: SlotKey;
  audience: "patient" | "attender";
}) {
  const [state, action, pending] = useActionState(saveOption, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      {option && <input type="hidden" name="id" value={option.id} />}
      <input type="hidden" name="audience" value={audience} />
      <label>
        <span className="label">Meal</span>
        <select name="slot" defaultValue={option?.slot ?? slot} className="input mt-1">
          {SLOT_KEYS.map((s) => (
            <option key={s} value={s}>
              {SLOTS[s].label.en}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">Dish / option title</span>
        <input name="title" required defaultValue={option?.title} placeholder="South Indian" className="input mt-1" />
      </label>
      <label className="sm:col-span-2">
        <span className="label">Items (one per line)</span>
        <textarea name="items" rows={3} required defaultValue={option?.items.join("\n")} className="input mt-1" />
      </label>
      {audience === "patient" ? (
        <fieldset className="sm:col-span-2">
          <legend className="label">Available on plans (none ticked = all plans)</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {plans.map((p) => (
              <label key={p.id} className="flex items-center gap-1.5 rounded-full bg-cream px-3 py-1 text-xs ring-1 ring-line">
                <input type="checkbox" name="plan_ids" value={p.id} defaultChecked={option?.plan_ids.includes(p.id)} className="accent-brand-700" />
                {p.name}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <label>
          <span className="label">Price (₹ per serving)</span>
          <input name="price" type="number" min={1} required defaultValue={option?.price} className="input mt-1" />
        </label>
      )}
      <div className="flex items-center gap-3 sm:col-span-2">
        {option && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={option.active} className="size-4 accent-brand-700" /> On the menu
          </label>
        )}
        <button className={option ? "btn-secondary" : "btn-primary"}>{option ? "Save" : "Add to menu"}</button>
        <Status state={state} pending={pending} />
      </div>
    </form>
  );
}

export function SettingsForm({ cutoff, daysAhead, phone }: { cutoff: string; daysAhead: number; phone: string }) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  return (
    <form action={action} className="card grid gap-4 p-5 sm:grid-cols-3">
      <label>
        <span className="label">Ordering cut-off (day before)</span>
        <input name="cutoff_time" type="time" required defaultValue={cutoff} className="input mt-1" />
        <span className="mt-1 block text-xs text-muted">Patients can change the next day&apos;s order until this time.</span>
      </label>
      <label>
        <span className="label">Days patients can order ahead</span>
        <input name="days_ahead" type="number" min={1} max={7} required defaultValue={daysAhead} className="input mt-1" />
      </label>
      <label>
        <span className="label">Kitchen phone</span>
        <input name="kitchen_phone" defaultValue={phone} className="input mt-1" />
        <span className="mt-1 block text-xs text-muted">Shown to patients after the cut-off.</span>
      </label>
      <div className="flex items-center gap-3 sm:col-span-3">
        <button className="btn-primary">Save settings</button>
        <Status state={state} pending={pending} />
      </div>
    </form>
  );
}
