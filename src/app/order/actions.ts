"use server";

import { refresh } from "next/cache";
import { getStaff } from "@/lib/auth";
import { db, tx } from "@/lib/db";
import { getMenu, getPatientByToken, getSettings, optionsForPlan, orderDays } from "@/lib/data";
import { SLOT_KEYS, isSlotKey } from "@/lib/slots";

export type OrderInput = {
  meals: { slot: string; optionId: number | null; note: string }[];
  attender: { optionId: number; qty: number }[];
};

export type SubmitResult = { ok: true; updated: boolean } | { ok: false; error: string };

const MAX_NOTE = 200;
const MAX_ATTENDER_QTY = 4;

/** Places or replaces a patient's order for one day. Everything is re-checked here, never trusted from the browser. */
export async function submitOrder(token: string, date: string, input: OrderInput): Promise<SubmitResult> {
  const patient = getPatientByToken(String(token));
  if (!patient || patient.discharged_at) return { ok: false, error: "This meal link is no longer active." };

  const staff = await getStaff();
  const day = orderDays(getSettings(), Boolean(staff)).find((d) => d.date === date);
  if (!day) return { ok: false, error: "That date can't be ordered." };
  if (!day.editable) return { ok: false, error: "Ordering for this day has closed. Please call the kitchen." };

  if (!input || !Array.isArray(input.meals) || !Array.isArray(input.attender)) {
    return { ok: false, error: "Something went wrong. Please try again." };
  }

  const menu = getMenu();
  const allowed = new Map(optionsForPlan(menu, patient.plan_id).map((o) => [o.id, o]));
  const attenderMenu = new Map(menu.filter((o) => o.audience === "attender").map((o) => [o.id, o]));

  // One entry per slot, every slot answered (an option or a skip).
  const meals = new Map<string, { optionId: number | null; note: string }>();
  for (const m of input.meals) {
    if (!isSlotKey(m?.slot)) return { ok: false, error: "Unknown meal." };
    const optionId = m.optionId == null ? null : Number(m.optionId);
    if (optionId != null) {
      const option = allowed.get(optionId);
      if (!option || option.slot !== m.slot) return { ok: false, error: "A chosen dish is no longer on the menu. Please refresh." };
    }
    meals.set(m.slot, { optionId, note: String(m.note ?? "").trim().slice(0, MAX_NOTE) });
  }
  const missing = SLOT_KEYS.filter((s) => !meals.has(s));
  if (missing.length) return { ok: false, error: "Please choose or skip every meal." };

  const attender: { optionId: number; qty: number }[] = [];
  if (patient.attenders > 0) {
    for (const a of input.attender) {
      const option = attenderMenu.get(Number(a?.optionId));
      const qty = Math.floor(Number(a?.qty));
      if (!option) return { ok: false, error: "An attender item is no longer on the menu. Please refresh." };
      if (!Number.isFinite(qty) || qty < 0 || qty > MAX_ATTENDER_QTY) return { ok: false, error: "Invalid attender quantity." };
      if (qty > 0) attender.push({ optionId: option.id, qty });
    }
  }

  const d = db();
  const now = new Date().toISOString();
  const updated = tx(d, () => {
    const existing = d.prepare("SELECT id FROM orders WHERE patient_id = ? AND date = ?").get(patient.id, date) as
      | { id: number }
      | undefined;

    let orderId: number;
    // Keep delivery ticks for meals that didn't change (only matters when staff edit today's order).
    const delivered = new Map<string, string | null>();
    if (existing) {
      orderId = existing.id;
      for (const r of d.prepare("SELECT slot, option_id, delivered_at FROM order_meals WHERE order_id = ?").all(orderId) as {
        slot: string;
        option_id: number | null;
        delivered_at: string | null;
      }[]) {
        delivered.set(`${r.slot}:${r.option_id}`, r.delivered_at);
      }
      d.prepare(
        "UPDATE orders SET plan_name = ?, plan_price = ?, dietary_notes = ?, updated_at = ?, submitted_by = ? WHERE id = ?",
      ).run(patient.plan_name, patient.plan_price, patient.dietary_notes, now, staff ? `staff:${staff.username}` : "patient", orderId);
      d.prepare("DELETE FROM order_meals WHERE order_id = ?").run(orderId);
      d.prepare("DELETE FROM attender_meals WHERE order_id = ?").run(orderId);
    } else {
      orderId = (
        d
          .prepare(
            `INSERT INTO orders (patient_id, date, plan_name, plan_price, dietary_notes, submitted_at, updated_at, submitted_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
          )
          .get(patient.id, date, patient.plan_name, patient.plan_price, patient.dietary_notes, now, now, staff ? `staff:${staff.username}` : "patient") as {
          id: number;
        }
      ).id;
    }

    const insertMeal = d.prepare(
      "INSERT INTO order_meals (order_id, slot, option_id, title, items, note, delivered_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    for (const slot of SLOT_KEYS) {
      const m = meals.get(slot)!;
      const option = m.optionId != null ? allowed.get(m.optionId)! : null;
      insertMeal.run(
        orderId,
        slot,
        option?.id ?? null,
        option?.title ?? "",
        JSON.stringify(option?.items ?? []),
        option ? m.note : "",
        delivered.get(`${slot}:${option?.id ?? null}`) ?? null,
      );
    }

    const insertAttender = d.prepare(
      "INSERT INTO attender_meals (order_id, slot, option_id, title, qty, price) VALUES (?, ?, ?, ?, ?, ?)",
    );
    for (const a of attender) {
      const option = attenderMenu.get(a.optionId)!;
      insertAttender.run(orderId, option.slot, option.id, option.title, a.qty, option.price);
    }
    return Boolean(existing);
  });

  refresh();
  return { ok: true, updated };
}
