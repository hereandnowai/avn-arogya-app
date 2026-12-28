import "server-only";
import { listOrdersForDate, listPatients, type OrderWithPatient, type Patient } from "./data";
import { SLOT_KEYS, type SlotKey } from "./slots";

export type DishCount = {
  optionId: number;
  title: string;
  items: string[];
  count: number;
  notes: { room: string; name: string; note: string }[];
};

export type SlotSummary = {
  slot: SlotKey;
  dishes: DishCount[];
  served: number;
  skipped: number;
  delivered: number;
  attender: { title: string; qty: number }[];
};

export type DaySummary = {
  orders: OrderWithPatient[];
  patients: Patient[];
  pending: Patient[];
  slots: SlotSummary[];
  attenderQty: number;
  attenderAmount: number;
  specialDiets: { room: string; name: string; text: string }[];
};

/** Everything the kitchen needs to cook and deliver one day's meals. */
export function summariseDay(date: string): DaySummary {
  const orders = listOrdersForDate(date);
  // Patients admitted on or before this day and not yet discharged.
  const patients = listPatients().filter((p) => p.admitted_on <= date);
  const orderedIds = new Set(orders.map((o) => o.patient_id));
  const pending = patients.filter((p) => !orderedIds.has(p.id));

  const slots: SlotSummary[] = SLOT_KEYS.map((slot) => {
    const dishes = new Map<number, DishCount>();
    let skipped = 0;
    let delivered = 0;
    const attender = new Map<string, number>();
    for (const o of orders) {
      const meal = o.meals.find((m) => m.slot === slot);
      if (!meal || meal.option_id == null) {
        skipped++;
      } else {
        const d = dishes.get(meal.option_id) ?? {
          optionId: meal.option_id,
          title: meal.title,
          items: meal.items,
          count: 0,
          notes: [],
        };
        d.count++;
        if (meal.note) d.notes.push({ room: o.patient.room, name: o.patient.name, note: meal.note });
        dishes.set(meal.option_id, d);
        if (meal.delivered_at) delivered++;
      }
      for (const a of o.attender.filter((x) => x.slot === slot)) attender.set(a.title, (attender.get(a.title) ?? 0) + a.qty);
    }
    const list = [...dishes.values()].sort((a, b) => b.count - a.count);
    return {
      slot,
      dishes: list,
      served: list.reduce((s, d) => s + d.count, 0),
      skipped,
      delivered,
      attender: [...attender.entries()].map(([title, qty]) => ({ title, qty })),
    };
  });

  let attenderQty = 0;
  let attenderAmount = 0;
  for (const o of orders)
    for (const a of o.attender) {
      attenderQty += a.qty;
      attenderAmount += a.qty * a.price;
    }

  const specialDiets = orders
    .filter((o) => o.dietary_notes.trim())
    .map((o) => ({ room: o.patient.room, name: o.patient.name, text: o.dietary_notes }));

  return { orders, patients, pending, slots, attenderQty, attenderAmount, specialDiets };
}
