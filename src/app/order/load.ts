import "server-only";
import { connection } from "next/server";
import { getStaff } from "@/lib/auth";
import {
  getMenu,
  getOrder,
  getPatientByToken,
  getSettings,
  optionsForPlan,
  orderDays,
  orderedDates,
  type DayInfo,
  type Order,
} from "@/lib/data";
import { SLOT_KEYS, type Lang, type SlotKey } from "@/lib/slots";
import { isIsoDate } from "@/lib/time";

export type OptionView = { id: number; title: string; items: string[] };
export type AttenderOptionView = OptionView & { slot: SlotKey; price: number };
export type DayView = DayInfo & { hasOrder: boolean };

export type PatientView = {
  token: string;
  patient: {
    name: string;
    room: string;
    block: string;
    planName: string;
    planPrice: number;
    dietary: string;
    attenders: number;
    language: Lang;
  };
  kitchenPhone: string;
  days: DayView[];
  day: DayView;
  staffMode: boolean;
  order: Order | null;
  options: Record<SlotKey, OptionView[]>;
  attenderOptions: AttenderOptionView[];
};

export type LoadResult = { kind: "invalid" } | { kind: "discharged"; name: string } | { kind: "ok"; view: PatientView };

export async function loadPatientView(token: string, requestedDate?: string | string[]): Promise<LoadResult> {
  // Always render at request time: menus, orders and "today" all change.
  await connection();
  const patient = getPatientByToken(token);
  if (!patient) return { kind: "invalid" };
  if (patient.discharged_at) return { kind: "discharged", name: patient.name };

  const staff = await getStaff();
  const settings = getSettings();
  const baseDays = orderDays(settings, Boolean(staff));
  const withOrders = new Set(orderedDates(patient.id, baseDays[0].date, baseDays.at(-1)!.date));
  const days: DayView[] = baseDays.map((d) => ({ ...d, hasOrder: withOrders.has(d.date) }));

  const asked = typeof requestedDate === "string" && isIsoDate(requestedDate) ? requestedDate : null;
  const tomorrow = days[1];
  const day =
    days.find((d) => d.date === asked) ??
    // Default: tomorrow if it can still be ordered or already has an order, else the next open day.
    (tomorrow.editable || tomorrow.hasOrder ? tomorrow : (days.find((d) => d.editable && !d.isToday) ?? tomorrow));

  const menu = optionsForPlan(getMenu(), patient.plan_id);
  const options = Object.fromEntries(
    SLOT_KEYS.map((slot) => [
      slot,
      menu.filter((o) => o.slot === slot).map((o) => ({ id: o.id, title: o.title, items: o.items })),
    ]),
  ) as Record<SlotKey, OptionView[]>;

  const attenderOptions =
    patient.attenders > 0
      ? getMenu()
          .filter((o) => o.audience === "attender")
          .map((o) => ({ id: o.id, slot: o.slot, title: o.title, items: o.items, price: o.price }))
      : [];

  return {
    kind: "ok",
    view: {
      token,
      patient: {
        name: patient.name,
        room: patient.room,
        block: patient.block,
        planName: patient.plan_name,
        planPrice: patient.plan_price,
        dietary: patient.dietary_notes,
        attenders: patient.attenders,
        language: patient.language,
      },
      kitchenPhone: settings.kitchen_phone,
      days,
      day,
      staffMode: Boolean(staff),
      order: getOrder(patient.id, day.date),
      options,
      attenderOptions,
    },
  };
}
