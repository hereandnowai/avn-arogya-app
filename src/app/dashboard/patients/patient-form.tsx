"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { Patient, Plan } from "@/lib/data";
import { savePatient } from "../actions";

export function PatientForm({ patient, plans, today }: { patient?: Patient; plans: Plan[]; today: string }) {
  const [state, action, pending] = useActionState(savePatient, undefined);
  return (
    <form action={action} className="card grid gap-4 p-5 sm:grid-cols-2">
      {patient && <input type="hidden" name="id" value={patient.id} />}
      <label className="sm:col-span-2">
        <span className="label">Patient name *</span>
        <input name="name" required defaultValue={patient?.name} className="input mt-1" />
      </label>
      <label>
        <span className="label">Room *</span>
        <input name="room" required defaultValue={patient?.room} placeholder="103-A" className="input mt-1" />
      </label>
      <label>
        <span className="label">Block / ward</span>
        <input name="block" defaultValue={patient?.block} placeholder="S Block" className="input mt-1" />
      </label>
      <label>
        <span className="label">UHID / IP number</span>
        <input name="uhid" defaultValue={patient?.uhid} className="input mt-1" />
      </label>
      <label>
        <span className="label">Mobile (for WhatsApp link)</span>
        <input name="phone" inputMode="tel" defaultValue={patient?.phone} placeholder="98765 43210" className="input mt-1" />
      </label>
      <label>
        <span className="label">Diet plan *</span>
        <select name="plan_id" required defaultValue={patient?.plan_id ?? ""} className="input mt-1">
          <option value="" disabled>
            Choose…
          </option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — ₹{p.price_per_day}/day
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">Attenders</span>
        <select name="attenders" defaultValue={patient?.attenders ?? 1} className="input mt-1">
          {[0, 1, 2, 3].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">Preferred language</span>
        <select name="language" defaultValue={patient?.language ?? "ta"} className="input mt-1">
          <option value="ta">Tamil</option>
          <option value="en">English</option>
          <option value="hi">Hindi</option>
        </select>
      </label>
      <label>
        <span className="label">Admitted on</span>
        <input name="admitted_on" type="date" defaultValue={patient?.admitted_on ?? today} className="input mt-1" />
      </label>
      <label className="sm:col-span-2">
        <span className="label">Doctor&apos;s dietary instructions</span>
        <textarea
          name="dietary_notes"
          rows={2}
          defaultValue={patient?.dietary_notes}
          placeholder="e.g. No wheat and no milk products"
          className="input mt-1"
        />
        <span className="mt-1 block text-xs text-muted">Shown in red to the patient and on every kitchen ticket.</span>
      </label>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-2">
          {state.error}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={pending} className="btn-primary">
          {pending ? "Saving…" : patient ? "Save changes" : "Add patient"}
        </button>
        <Link href="/dashboard/patients" className="btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
