import "server-only";
import { db } from "./db";
import { addDays, hmLabel, hmToMinutes, istNow } from "./time";
import type { SlotKey } from "./slots";

// ---------- Types ----------

export type Settings = {
  cutoff_time: string; // "HH:MM", orders for day D close at this time on D-1
  days_ahead: number;
  kitchen_phone: string;
  hospital_name: string;
};

export type Plan = {
  id: number;
  name: string;
  description: string;
  price_per_day: number;
  active: boolean;
  sort: number;
};

export type MenuOption = {
  id: number;
  slot: SlotKey;
  audience: "patient" | "attender";
  title: string;
  items: string[];
  plan_ids: number[];
  price: number;
  active: boolean;
  sort: number;
};

export type Patient = {
  id: number;
  token: string;
  name: string;
  uhid: string;
  phone: string;
  room: string;
  block: string;
  plan_id: number;
  plan_name: string;
  plan_price: number;
  dietary_notes: string;
  attenders: number;
  language: "en" | "ta" | "hi";
  admitted_on: string;
  discharged_at: string | null;
};

export type OrderMeal = {
  slot: SlotKey;
  option_id: number | null;
  title: string;
  items: string[];
  note: string;
  delivered_at: string | null;
};

export type AttenderMeal = {
  id: number;
  slot: SlotKey;
  option_id: number;
  title: string;
  qty: number;
  price: number;
  delivered_at: string | null;
};

export type Order = {
  id: number;
  patient_id: number;
  date: string;
  plan_name: string;
  plan_price: number;
  dietary_notes: string;
  submitted_at: string;
  updated_at: string;
  submitted_by: string;
  meals: OrderMeal[];
  attender: AttenderMeal[];
};

type Row = Record<string, unknown>;

// ---------- Mappers (copy into plain objects so they can be passed to client components) ----------

const toPlan = (r: Row): Plan => ({
  id: Number(r.id),
  name: String(r.name),
  description: String(r.description),
  price_per_day: Number(r.price_per_day),
  active: Boolean(r.active),
  sort: Number(r.sort),
});

const toOption = (r: Row): MenuOption => ({
  id: Number(r.id),
  slot: r.slot as SlotKey,
  audience: r.audience as MenuOption["audience"],
  title: String(r.title),
  items: JSON.parse(String(r.items)),
  plan_ids: JSON.parse(String(r.plan_ids)),
  price: Number(r.price),
  active: Boolean(r.active),
  sort: Number(r.sort),
});

const toPatient = (r: Row): Patient => ({
  id: Number(r.id),
  token: String(r.token),
  name: String(r.name),
  uhid: String(r.uhid),
  phone: String(r.phone),
  room: String(r.room),
  block: String(r.block),
  plan_id: Number(r.plan_id),
  plan_name: String(r.plan_name ?? ""),
  plan_price: Number(r.plan_price ?? 0),
  dietary_notes: String(r.dietary_notes),
  attenders: Number(r.attenders),
  language: (["en", "ta", "hi"].includes(String(r.language)) ? r.language : "en") as Patient["language"],
  admitted_on: String(r.admitted_on),
  discharged_at: r.discharged_at ? String(r.discharged_at) : null,
});

const toMeal = (r: Row): OrderMeal => ({
  slot: r.slot as SlotKey,
  option_id: r.option_id == null ? null : Number(r.option_id),
  title: String(r.title),
  items: JSON.parse(String(r.items)),
  note: String(r.note),
  delivered_at: r.delivered_at ? String(r.delivered_at) : null,
});

const toAttender = (r: Row): AttenderMeal => ({
  id: Number(r.id),
  slot: r.slot as SlotKey,
  option_id: Number(r.option_id),
  title: String(r.title),
  qty: Number(r.qty),
  price: Number(r.price),
  delivered_at: r.delivered_at ? String(r.delivered_at) : null,
});

// ---------- Settings ----------

export function getSettings(): Settings {
  const rows = db().prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    cutoff_time: map.cutoff_time ?? "20:00",
    days_ahead: Number(map.days_ahead ?? 3),
    kitchen_phone: map.kitchen_phone ?? "",
    hospital_name: map.hospital_name ?? "AVN Arogya Ayurvedic Hospital",
  };
}

// ---------- Plans & menu ----------

export function getPlans(includeInactive = false): Plan[] {
  const sql = `SELECT * FROM diet_plans ${includeInactive ? "" : "WHERE active = 1"} ORDER BY sort, id`;
  return (db().prepare(sql).all() as Row[]).map(toPlan);
}

export function getMenu(includeInactive = false): MenuOption[] {
  const sql = `SELECT * FROM menu_options ${includeInactive ? "" : "WHERE active = 1"} ORDER BY sort, id`;
  return (db().prepare(sql).all() as Row[]).map(toOption);
}

export function getOption(id: number): MenuOption | null {
  const r = db().prepare("SELECT * FROM menu_options WHERE id = ?").get(id) as Row | undefined;
  return r ? toOption(r) : null;
}

/** Patient options available on a given diet plan. */
export function optionsForPlan(menu: MenuOption[], planId: number) {
  return menu.filter((o) => o.audience === "patient" && (o.plan_ids.length === 0 || o.plan_ids.includes(planId)));
}

// ---------- Patients ----------

const PATIENT_SELECT = `
  SELECT p.*, dp.name AS plan_name, dp.price_per_day AS plan_price
  FROM patients p JOIN diet_plans dp ON dp.id = p.plan_id`;

export function getPatientByToken(token: string): Patient | null {
  const r = db().prepare(`${PATIENT_SELECT} WHERE p.token = ?`).get(token) as Row | undefined;
  return r ? toPatient(r) : null;
}

export function getPatient(id: number): Patient | null {
  const r = db().prepare(`${PATIENT_SELECT} WHERE p.id = ?`).get(id) as Row | undefined;
  return r ? toPatient(r) : null;
}

export function listPatients(includeDischarged = false): Patient[] {
  const where = includeDischarged ? "" : "WHERE p.discharged_at IS NULL";
  return (db().prepare(`${PATIENT_SELECT} ${where} ORDER BY p.block, p.room`).all() as Row[]).map(toPatient);
}

/** Matches a patient by room number and the last 4 digits of their phone. */
export function findPatientByRoomAndPhone(room: string, last4: string): Patient | null {
  const rows = (
    db()
      .prepare(`${PATIENT_SELECT} WHERE p.discharged_at IS NULL AND lower(replace(p.room, ' ', '')) = lower(replace(?, ' ', ''))`)
      .all(room) as Row[]
  ).map(toPatient);
  return rows.find((p) => p.phone.replace(/\D/g, "").endsWith(last4)) ?? null;
}

// ---------- Orders ----------

function hydrateOrder(r: Row): Order {
  const d = db();
  const id = Number(r.id);
  return {
    id,
    patient_id: Number(r.patient_id),
    date: String(r.date),
    plan_name: String(r.plan_name),
    plan_price: Number(r.plan_price),
    dietary_notes: String(r.dietary_notes),
    submitted_at: String(r.submitted_at),
    updated_at: String(r.updated_at),
    submitted_by: String(r.submitted_by),
    meals: (d.prepare("SELECT * FROM order_meals WHERE order_id = ?").all(id) as Row[]).map(toMeal),
    attender: (d.prepare("SELECT * FROM attender_meals WHERE order_id = ? ORDER BY id").all(id) as Row[]).map(toAttender),
  };
}

export function getOrder(patientId: number, date: string): Order | null {
  const r = db().prepare("SELECT * FROM orders WHERE patient_id = ? AND date = ?").get(patientId, date) as
    | Row
    | undefined;
  return r ? hydrateOrder(r) : null;
}

export function orderedDates(patientId: number, from: string, to: string): string[] {
  return (
    db().prepare("SELECT date FROM orders WHERE patient_id = ? AND date BETWEEN ? AND ?").all(patientId, from, to) as {
      date: string;
    }[]
  ).map((r) => r.date);
}

export type OrderWithPatient = Order & { patient: Patient };

/** All orders for a day, room by room. */
export function listOrdersForDate(date: string): OrderWithPatient[] {
  const rows = db().prepare("SELECT * FROM orders WHERE date = ?").all(date) as Row[];
  return rows
    .map((r) => {
      const order = hydrateOrder(r);
      return { ...order, patient: getPatient(order.patient_id)! };
    })
    .sort((a, b) =>
      `${a.patient.block} ${a.patient.room}`.localeCompare(`${b.patient.block} ${b.patient.room}`, undefined, {
        numeric: true,
      }),
    );
}

// ---------- Ordering window ----------

export type DayInfo = { date: string; editable: boolean; deadline: string | null; isToday: boolean; isTomorrow: boolean };

/**
 * Days a patient can see. Orders for day D can be placed or changed until the cut-off time on D-1.
 * Staff can change any day from today onwards.
 */
export function orderDays(settings: Settings, staff: boolean, now = new Date()): DayInfo[] {
  const { date: today, minutes } = istNow(now);
  const cutoff = hmToMinutes(settings.cutoff_time);
  const days: DayInfo[] = [];
  for (let i = 0; i <= settings.days_ahead; i++) {
    const date = addDays(today, i);
    const patientEditable = i >= 2 || (i === 1 && minutes < cutoff);
    days.push({
      date,
      editable: staff || patientEditable,
      deadline: i >= 1 ? `${addDays(date, -1)}|${hmLabel(settings.cutoff_time)}` : null,
      isToday: i === 0,
      isTomorrow: i === 1,
    });
  }
  return days;
}
