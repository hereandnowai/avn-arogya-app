"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useLang } from "@/components/language";
import { NOTE_CHIPS } from "@/lib/i18n";
import { SLOTS, SLOT_KEYS, type SlotKey } from "@/lib/slots";
import { formatDate } from "@/lib/time";
import { submitOrder } from "./actions";
import type { PatientView } from "./load";
import { DayTabs, DietBanner, PatientCard, useDeadlineLabel } from "./patient-views";

// undefined = not answered yet, null = skipped, number = chosen option id
type Choice = Record<SlotKey, number | null | undefined>;

function initialState(view: PatientView) {
  const choice = {} as Choice;
  const notes = {} as Record<SlotKey, string>;
  for (const slot of SLOT_KEYS) {
    const options = view.options[slot];
    const meal = view.order?.meals.find((m) => m.slot === slot);
    notes[slot] = meal?.note ?? "";
    if (options.length === 0) choice[slot] = null;
    else if (meal && meal.option_id == null) choice[slot] = null;
    else if (meal && options.some((o) => o.id === meal.option_id)) choice[slot] = meal.option_id;
    else choice[slot] = undefined;
  }
  const attender: Record<number, number> = {};
  for (const a of view.order?.attender ?? []) attender[a.option_id] = a.qty;
  return { choice, notes, attender };
}

export function OrderForm({ view }: { view: PatientView }) {
  const { t, lang } = useLang();
  const router = useRouter();
  const deadline = useDeadlineLabel();
  const [init] = useState(() => initialState(view));
  const [choice, setChoice] = useState<Choice>(init.choice);
  const [notes, setNotes] = useState(init.notes);
  const [attender, setAttender] = useState(init.attender);
  const [step, setStep] = useState<"menu" | "review">("menu");
  const [missing, setMissing] = useState<SlotKey[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const answered = SLOT_KEYS.filter((s) => choice[s] !== undefined).length;
  const attenderTotal = view.attenderOptions.reduce((sum, o) => sum + (attender[o.id] ?? 0) * o.price, 0);
  const maxAttenderQty = Math.min(4, Math.max(1, view.patient.attenders * 2));

  function pick(slot: SlotKey, value: number | null) {
    setChoice((c) => ({ ...c, [slot]: value }));
    setMissing((m) => m.filter((s) => s !== slot));
  }

  function addChip(slot: SlotKey, text: string) {
    setNotes((n) => {
      const current = n[slot].trim();
      if (current.toLowerCase().includes(text.toLowerCase())) return n;
      return { ...n, [slot]: current ? `${current}, ${text}` : text };
    });
  }

  function goToReview() {
    const notAnswered = SLOT_KEYS.filter((s) => choice[s] === undefined);
    if (notAnswered.length) {
      setMissing(notAnswered);
      document.getElementById(`slot-${notAnswered[0]}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setStep("review");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await submitOrder(view.token, view.day.date, {
        meals: SLOT_KEYS.map((slot) => ({ slot, optionId: choice[slot] ?? null, note: notes[slot] })),
        attender: Object.entries(attender).map(([optionId, qty]) => ({ optionId: Number(optionId), qty })),
      });
      if (result.ok) {
        router.push(
          `/order/${view.token}/confirmation?date=${view.day.date}&s=${result.updated ? "updated" : "submitted"}`,
        );
      } else {
        setError(result.error);
      }
    });
  }

  const optionFor = (slot: SlotKey) => view.options[slot].find((o) => o.id === choice[slot]);

  return (
    <>
      {view.staffMode && (
        <p className="mb-3 rounded-xl bg-accent-50 px-3 py-2 text-xs font-medium text-accent-700 ring-1 ring-accent-100">
          {t("staffMode")}
        </p>
      )}
      <DayTabs view={view} />

      {step === "menu" ? (
        <>
          <div className="mb-4">
            <h1 className="text-xl font-bold text-ink">{t("chooseMeals")}</h1>
            <p className="text-sm text-muted">
              {t("mealsFor")} <span className="font-semibold text-accent-600">{formatDate(view.day.date, lang)}</span>
            </p>
          </div>

          <PatientCard view={view} />
          <DietBanner text={view.patient.dietary} />

          <p className="mt-5 text-sm text-muted">{t("chooseMealsHint")}</p>

          <div className="mt-3 space-y-4">
            {SLOT_KEYS.map((slot) => {
              const s = SLOTS[slot];
              const options = view.options[slot];
              const value = choice[slot];
              const isMissing = missing.includes(slot);
              const chosen = optionFor(slot);
              return (
                <section
                  key={slot}
                  id={`slot-${slot}`}
                  className={`scroll-mt-24 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ${
                    isMissing ? "ring-2 ring-accent-500" : "ring-line"
                  }`}
                >
                  <header className={`flex items-center justify-between gap-2 px-4 py-3 ${s.tone.card}`}>
                    <h2 className={`flex items-center gap-2 text-sm font-semibold ${s.tone.text}`}>
                      <span className={`size-2 rounded-full ${s.tone.dot}`} />
                      {s.label[lang]}
                    </h2>
                    <span className="text-xs text-muted">{s.time}</span>
                  </header>

                  <div role="radiogroup" aria-label={s.label[lang]} className="space-y-2 p-3">
                    {options.map((o) => {
                      const selected = value === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => pick(slot, o.id)}
                          className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                            selected
                              ? "border-brand-700 bg-brand-50 ring-1 ring-brand-700"
                              : "border-line hover:border-brand-200 hover:bg-cream"
                          }`}
                        >
                          <span
                            className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 ${
                              selected ? "border-brand-700 bg-brand-700" : "border-gray-300"
                            }`}
                          >
                            {selected && <span className="size-2 rounded-full bg-white" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block font-medium text-ink">{o.title}</span>
                            <span className="block text-sm text-muted">{o.items.join(" · ")}</span>
                          </span>
                        </button>
                      );
                    })}

                    {options.length > 0 && (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={value === null}
                        onClick={() => pick(slot, null)}
                        className={`w-full rounded-xl border border-dashed px-3 py-2.5 text-sm transition ${
                          value === null
                            ? "border-gray-500 bg-gray-100 font-medium text-gray-700"
                            : "border-gray-300 text-muted hover:bg-gray-50"
                        }`}
                      >
                        {value === null ? `✓ ${t("skipped")}` : t("skipMeal")}
                      </button>
                    )}

                    {chosen && (
                      <div className="pt-1">
                        <label htmlFor={`note-${slot}`} className="text-xs font-medium text-muted">
                          {t("addNote")}
                        </label>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {NOTE_CHIPS.map((chip) => (
                            <button
                              key={chip.key}
                              type="button"
                              onClick={() => addChip(slot, chip.text)}
                              className="rounded-full bg-cream px-2.5 py-1 text-xs text-ink ring-1 ring-line hover:ring-brand-200"
                            >
                              + {t(chip.key)}
                            </button>
                          ))}
                        </div>
                        <input
                          id={`note-${slot}`}
                          value={notes[slot]}
                          maxLength={200}
                          onChange={(e) => setNotes((n) => ({ ...n, [slot]: e.target.value }))}
                          placeholder={t("notePlaceholder")}
                          className="mt-2 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600"
                        />
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          {view.attenderOptions.length > 0 && (
            <section className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line">
              <header className="bg-blue-50 px-4 py-3">
                <h2 className="text-sm font-semibold text-blue-800">{t("attenderMeals")}</h2>
                <p className="text-xs text-blue-800/70">{t("attenderHint")}</p>
              </header>
              <ul className="divide-y divide-line">
                {view.attenderOptions.map((o) => {
                  const qty = attender[o.id] ?? 0;
                  const set = (n: number) =>
                    setAttender((a) => ({ ...a, [o.id]: Math.max(0, Math.min(maxAttenderQty, n)) }));
                  return (
                    <li key={o.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className={`text-xs font-medium ${SLOTS[o.slot].tone.text}`}>{SLOTS[o.slot].label[lang]}</p>
                        <p className="font-medium text-ink">{o.title}</p>
                        <p className="truncate text-xs text-muted">{o.items.join(" · ")}</p>
                        <p className="text-xs text-muted">
                          ₹{o.price} {t("each")}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-full bg-cream p-1 ring-1 ring-line">
                        <button
                          type="button"
                          aria-label={`− ${o.title}`}
                          onClick={() => set(qty - 1)}
                          disabled={qty === 0}
                          className="grid size-8 place-items-center rounded-full text-lg text-brand-800 hover:bg-white disabled:opacity-30"
                        >
                          −
                        </button>
                        <span className="w-5 text-center text-sm font-semibold tabular-nums" aria-live="polite">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`+ ${o.title}`}
                          onClick={() => set(qty + 1)}
                          disabled={qty >= maxAttenderQty}
                          className="grid size-8 place-items-center rounded-full text-lg text-brand-800 hover:bg-white disabled:opacity-30"
                        >
                          +
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <BottomBar>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">
                {answered}/{SLOT_KEYS.length} {t("mealsChosen")}
              </p>
              {attenderTotal > 0 && (
                <p className="text-xs text-muted">
                  {t("attenderMeals")}: ₹{attenderTotal}
                </p>
              )}
              {missing.length > 0 && (
                <p className="truncate text-xs text-accent-700">
                  {t("pleaseChoose")} {missing.map((s) => SLOTS[s].label[lang]).join(", ")}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={goToReview}
              className="rounded-full bg-accent-500 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-accent-600"
            >
              {t("review")} →
            </button>
          </BottomBar>
        </>
      ) : (
        <>
          <div className="mb-4">
            <h1 className="text-xl font-bold text-ink">{t("reviewTitle")}</h1>
            <p className="text-sm text-muted">
              {t("mealsFor")} <span className="font-semibold text-accent-600">{formatDate(view.day.date, lang)}</span>
            </p>
          </div>
          <PatientCard view={view} />
          <DietBanner text={view.patient.dietary} />

          <ul className="mt-3 space-y-2">
            {SLOT_KEYS.map((slot) => {
              const s = SLOTS[slot];
              const o = optionFor(slot);
              return (
                <li key={slot} className={`rounded-2xl p-4 ${o ? s.tone.card : "bg-white/60 ring-1 ring-line"}`}>
                  <p className={`flex items-center gap-2 text-sm font-semibold ${o ? s.tone.text : "text-muted"}`}>
                    <span className={`size-2 rounded-full ${o ? s.tone.dot : "bg-gray-300"}`} />
                    {s.label[lang]}
                  </p>
                  {o ? (
                    <div className="pl-4">
                      <p className="mt-0.5 font-medium text-ink">{o.title}</p>
                      <p className="text-sm text-muted">{o.items.join(" · ")}</p>
                      {notes[slot].trim() && <p className="mt-1 text-sm italic text-muted">“{notes[slot].trim()}”</p>}
                    </div>
                  ) : (
                    <p className="pl-4 text-sm text-muted">{t("skipped")}</p>
                  )}
                </li>
              );
            })}
          </ul>

          {view.attenderOptions.length > 0 && (
            <section className="mt-4 rounded-2xl bg-blue-50 p-4">
              <p className="text-sm font-semibold text-blue-800">{t("attenderMeals")}</p>
              {attenderTotal === 0 ? (
                <p className="mt-1 text-sm text-muted">{t("attenderNone")}</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {view.attenderOptions
                    .filter((o) => (attender[o.id] ?? 0) > 0)
                    .map((o) => (
                      <li key={o.id} className="flex justify-between gap-3">
                        <span>
                          <span className="text-muted">{SLOTS[o.slot].label[lang]} · </span>
                          {o.title} × {attender[o.id]}
                        </span>
                        <span>₹{attender[o.id] * o.price}</span>
                      </li>
                    ))}
                  <li className="flex justify-between border-t border-blue-100 pt-1 font-semibold">
                    <span>{t("total")}</span>
                    <span>₹{attenderTotal}</span>
                  </li>
                </ul>
              )}
            </section>
          )}

          {!view.staffMode && view.day.deadline && (
            <p className="mt-4 text-center text-xs text-muted">{t("editUntil", { time: deadline(view.day) })}</p>
          )}
          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
              {error}
            </p>
          )}

          <BottomBar>
            <button
              type="button"
              onClick={() => setStep("menu")}
              disabled={pending}
              className="rounded-full border border-line bg-white px-5 py-3 text-sm font-medium text-ink hover:bg-cream"
            >
              ← {t("back")}
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={pending}
              className="flex-1 rounded-full bg-brand-800 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-900 disabled:opacity-60"
            >
              {pending ? t("submitting") : t("confirm")}
            </button>
          </BottomBar>
        </>
      )}
    </>
  );
}

function BottomBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {children}
      </div>
    </div>
  );
}
