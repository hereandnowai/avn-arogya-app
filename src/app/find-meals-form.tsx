"use client";

import { useActionState } from "react";
import { findMyMeals } from "./actions";

export function FindMealsForm() {
  const [state, action, pending] = useActionState(findMyMeals, undefined);
  return (
    <form action={action} className="mt-5 space-y-3">
      <label className="block">
        <span className="text-xs font-medium text-brand-100">Room number</span>
        <input
          name="room"
          required
          placeholder="e.g. 103-A"
          autoComplete="off"
          className="mt-1 w-full rounded-xl border-0 bg-white/10 px-3 py-2.5 text-white placeholder:text-white/40 ring-1 ring-white/20 outline-none focus:ring-2 focus:ring-accent-500"
        />
      </label>
      <label className="block">
        <span className="text-xs font-medium text-brand-100">Last 4 digits of mobile number</span>
        <input
          name="phone"
          required
          inputMode="numeric"
          pattern="\d{4}"
          maxLength={4}
          placeholder="••••"
          autoComplete="off"
          className="mt-1 w-full rounded-xl border-0 bg-white/10 px-3 py-2.5 tracking-[0.4em] text-white placeholder:text-white/40 ring-1 ring-white/20 outline-none focus:ring-2 focus:ring-accent-500"
        />
      </label>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-white/10 px-3 py-2 text-sm text-accent-100">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-full bg-accent-500 px-5 py-3 text-sm font-semibold text-white shadow hover:bg-accent-600 disabled:opacity-60"
      >
        {pending ? "Finding…" : "Open my meals →"}
      </button>
    </form>
  );
}
