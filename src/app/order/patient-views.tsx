"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { LanguageProvider, LanguageSwitch, useLang } from "@/components/language";
import { SLOTS, SLOT_KEYS, type Lang } from "@/lib/slots";
import { formatDate, formatDateTime, formatTime } from "@/lib/time";
import type { DayView, PatientView } from "./load";

// ---------- Layout ----------

export function PatientShell({ language, children }: { language: Lang; children: ReactNode }) {
  return (
    <LanguageProvider initial={language}>
      <PatientHeader />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-32 pt-5">{children}</main>
    </LanguageProvider>
  );
}

function PatientHeader() {
  const { t } = useLang();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3">
        <Brand subtitle={t("appName")} />
        <LanguageSwitch />
      </div>
    </header>
  );
}

// ---------- Pieces ----------

export function useDeadlineLabel() {
  const { lang } = useLang();
  return (day: DayView) => {
    if (!day.deadline) return "";
    const [date, time] = day.deadline.split("|");
    return `${time}, ${formatDate(date, lang, "short")}`;
  };
}

export function DayTabs({ view, path = "" }: { view: PatientView; path?: string }) {
  const { t, lang } = useLang();
  return (
    <nav aria-label="Choose day" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {view.days.map((d) => {
        const active = d.date === view.day.date;
        const label = d.isToday ? t("today") : d.isTomorrow ? t("tomorrow") : formatDate(d.date, lang, "short");
        const status = d.hasOrder ? t("ordered") : d.editable ? "" : t("closed");
        return (
          <Link
            key={d.date}
            href={`/order/${view.token}${path}?date=${d.date}`}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-2xl border px-3.5 py-2 text-left transition ${
              active
                ? "border-brand-800 bg-brand-800 text-white shadow-sm"
                : "border-line bg-white text-ink hover:border-brand-200"
            }`}
          >
            <div className="text-sm font-semibold">{label}</div>
            <div className={`text-[11px] ${active ? "text-brand-100" : d.hasOrder ? "text-brand-600" : "text-muted"}`}>
              {d.isToday || d.isTomorrow ? formatDate(d.date, lang, "short") : status || " "}
              {(d.isToday || d.isTomorrow) && status ? ` · ${status}` : ""}
            </div>
          </Link>
        );
      })}
    </nav>
  );
}

export function PatientCard({ view, badge }: { view: PatientView; badge?: ReactNode }) {
  const { t } = useLang();
  const p = view.patient;
  return (
    <section className="rounded-2xl border border-line bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold uppercase tracking-wide text-ink">{p.name}</h2>
          <p className="mt-0.5 text-sm text-muted">
            {t("room")} {p.room}
            {p.block ? ` · ${p.block}` : ""}
          </p>
          <p className="text-sm text-muted">
            {p.planName} — ₹{p.planPrice} {t("perDay")}
          </p>
        </div>
        {badge}
      </div>
    </section>
  );
}

export function DietBanner({ text }: { text: string }) {
  const { t } = useLang();
  if (!text.trim()) return null;
  return (
    <section className="mt-3 flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4" role="note">
      <svg viewBox="0 0 24 24" className="mt-0.5 size-5 shrink-0 text-red-600" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div>
        <p className="text-sm font-semibold text-red-700">{t("doctorsInstructions")}</p>
        <p className="text-sm text-red-700">{text}</p>
      </div>
    </section>
  );
}

function StatusBadge({ tone, children }: { tone: "green" | "gray" | "amber"; children: ReactNode }) {
  const cls = {
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    gray: "bg-gray-100 text-gray-600 ring-gray-200",
    amber: "bg-amber-50 text-amber-700 ring-amber-200",
  }[tone];
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${cls}`}>{children}</span>;
}

function KitchenCall({ phone }: { phone: string }) {
  const { t } = useLang();
  if (!phone) return null;
  return (
    <a
      href={`tel:${phone.replace(/\s/g, "")}`}
      className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-4 py-2 text-sm font-medium text-brand-800 hover:bg-brand-50"
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
      </svg>
      {t("callKitchen")}
    </a>
  );
}

// ---------- Confirmation ----------

export function ConfirmationView({ view, celebrate }: { view: PatientView; celebrate: "submitted" | "updated" | null }) {
  const { t, lang } = useLang();
  const deadline = useDeadlineLabel();
  const order = view.order!;
  const dateLabel = formatDate(view.day.date, lang);
  const [before, after] = t(celebrate ? "mealsConfirmed" : "yourMeals", { date: "§" }).split("§");
  const attenderTotal = order.attender.reduce((s, a) => s + a.qty * a.price, 0);

  return (
    <>
      <DayTabs view={view} />

      <div className="mb-5 text-center">
        {celebrate && (
          <div className="mx-auto mb-3 grid size-16 place-items-center rounded-full bg-emerald-100">
            <svg viewBox="0 0 24 24" className="size-8 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        )}
        {celebrate && (
          <h1 className="text-xl font-bold text-ink">{t(celebrate === "updated" ? "orderUpdated" : "orderSubmitted")}</h1>
        )}
        <p className={celebrate ? "mt-1 text-sm text-muted" : "text-base font-semibold text-ink"}>
          {before}
          <span className="font-semibold text-accent-600">{dateLabel}</span>
          {after}
        </p>
      </div>

      <PatientCard view={view} badge={<StatusBadge tone="green">{t("confirmed")}</StatusBadge>} />
      <DietBanner text={order.dietary_notes} />

      <div className="mt-3 space-y-3">
        {SLOT_KEYS.map((slot) => {
          const meal = order.meals.find((m) => m.slot === slot);
          const s = SLOTS[slot];
          const skipped = !meal || meal.option_id == null;
          return (
            <section key={slot} className={`rounded-2xl p-4 ${skipped ? "bg-white/60 ring-1 ring-line" : s.tone.card}`}>
              <div className="flex items-center justify-between gap-2">
                <p className={`flex items-center gap-2 text-sm font-semibold ${skipped ? "text-muted" : s.tone.text}`}>
                  <span className={`size-2 rounded-full ${skipped ? "bg-gray-300" : s.tone.dot}`} />
                  {s.label[lang]}
                  <span className="font-normal text-muted">· {s.time}</span>
                </p>
                {meal?.delivered_at && (
                  <StatusBadge tone="green">
                    {t("delivered")} {formatTime(meal.delivered_at, lang)}
                  </StatusBadge>
                )}
              </div>
              {skipped ? (
                <p className="mt-1 pl-4 text-sm text-muted">{t("skipped")}</p>
              ) : (
                <div className="pl-4">
                  <p className="mt-1 text-base font-medium text-ink">{meal.title}</p>
                  <ul className="mt-1 space-y-0.5 text-sm text-ink/75">
                    {meal.items.map((it, i) => (
                      <li key={i}>{it}</li>
                    ))}
                  </ul>
                  {meal.note && <p className="mt-1.5 text-sm italic text-muted">“{meal.note}”</p>}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {view.patient.attenders > 0 && (
        <section className="mt-5 rounded-2xl bg-blue-50 p-4">
          <p className="text-sm font-semibold text-blue-800">{t("attenderMeals")}</p>
          {order.attender.length === 0 ? (
            <div className="mt-2 flex items-center justify-between rounded-xl bg-white px-3 py-2.5 text-sm">
              <span>
                {t("attenderOf")} {view.patient.name}
              </span>
              <StatusBadge tone="gray">{t("attenderNone")}</StatusBadge>
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-blue-100 rounded-xl bg-white text-sm">
              {order.attender.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <span>
                    <span className="text-muted">{SLOTS[a.slot].label[lang]} · </span>
                    {a.title} × {a.qty}
                  </span>
                  <span className="font-medium">₹{a.qty * a.price}</span>
                </li>
              ))}
              <li className="flex justify-between px-3 py-2.5 font-semibold">
                <span>{t("total")}</span>
                <span>₹{attenderTotal}</span>
              </li>
            </ul>
          )}
        </section>
      )}

      <p className="mt-6 text-center text-xs text-muted">
        {t("submittedAt", { time: formatDateTime(order.submitted_at, lang) })}
        {order.updated_at !== order.submitted_at && (
          <>
            <br />
            {t("updatedAt", { time: formatDateTime(order.updated_at, lang) })}
          </>
        )}
      </p>

      <div className="mt-6 flex flex-col items-center gap-3">
        {view.day.editable ? (
          <>
            <Link
              href={`/order/${view.token}?date=${view.day.date}&edit=1`}
              className="rounded-full bg-brand-800 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-900"
            >
              {t("editOrder")}
            </Link>
            {!view.staffMode && view.day.deadline && (
              <p className="text-xs text-muted">{t("editUntil", { time: deadline(view.day) })}</p>
            )}
          </>
        ) : (
          <KitchenCall phone={view.kitchenPhone} />
        )}
      </div>
    </>
  );
}

// ---------- Closed day without an order ----------

export function ClosedView({ view }: { view: PatientView }) {
  const { t } = useLang();
  return (
    <>
      <DayTabs view={view} />
      <PatientCard view={view} badge={<StatusBadge tone="amber">{t("closed")}</StatusBadge>} />
      <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-6 text-center">
        <p className="font-semibold text-ink">{t("orderingClosed")}</p>
        <p className="mt-1 text-sm text-muted">{t("noOrderClosed")}</p>
        <div className="mt-4">
          <KitchenCall phone={view.kitchenPhone} />
        </div>
      </div>
    </>
  );
}

// ---------- Errors ----------

export function MessageCard({ titleKey, hintKey, name }: { titleKey: "linkInvalid" | "discharged"; hintKey?: "linkInvalidHint"; name?: string }) {
  const { t } = useLang();
  return (
    <div className="mt-10 rounded-2xl border border-line bg-white p-8 text-center shadow-sm">
      <div className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-accent-50 text-accent-600">!</div>
      {name && <p className="text-sm font-semibold uppercase text-muted">{name}</p>}
      <h1 className="text-lg font-semibold text-ink">{t(titleKey)}</h1>
      {hintKey && <p className="mt-1 text-sm text-muted">{t(hintKey)}</p>}
    </div>
  );
}
