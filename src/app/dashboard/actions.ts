"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db, tx } from "@/lib/db";
import { newToken } from "@/lib/password";
import { isSlotKey } from "@/lib/slots";
import { istNow } from "@/lib/time";
import type { FormState } from "../actions";

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const int = (f: FormData, k: string) => {
  const n = Math.floor(Number(f.get(k)));
  return Number.isFinite(n) ? n : NaN;
};

// ---------- Patients ----------

export async function savePatient(_prev: FormState, f: FormData): Promise<FormState> {
  await requireStaff();
  const id = int(f, "id");
  const name = str(f, "name", 80);
  const room = str(f, "room", 20);
  const block = str(f, "block", 40);
  const uhid = str(f, "uhid", 40);
  const phone = str(f, "phone", 20);
  const planId = int(f, "plan_id");
  const dietary = str(f, "dietary_notes", 300);
  const attenders = int(f, "attenders");
  const language = ["en", "ta", "hi"].includes(str(f, "language")) ? str(f, "language") : "en";
  const admittedOn = str(f, "admitted_on", 10) || istNow().date;

  if (!name || !room) return { error: "Name and room are required." };
  if (phone && phone.replace(/\D/g, "").length < 10) return { error: "Enter a 10-digit mobile number." };
  if (!(attenders >= 0 && attenders <= 3)) return { error: "Attenders must be between 0 and 3." };
  const plan = db().prepare("SELECT id FROM diet_plans WHERE id = ?").get(planId);
  if (!plan) return { error: "Choose a diet plan." };

  const d = db();
  if (Number.isFinite(id) && id > 0) {
    d.prepare(
      `UPDATE patients SET name = ?, room = ?, block = ?, uhid = ?, phone = ?, plan_id = ?, dietary_notes = ?,
       attenders = ?, language = ?, admitted_on = ? WHERE id = ?`,
    ).run(name, room, block, uhid, phone, planId, dietary, attenders, language, admittedOn, id);
  } else {
    d.prepare(
      `INSERT INTO patients (token, name, room, block, uhid, phone, plan_id, dietary_notes, attenders, language, admitted_on, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(newToken(), name, room, block, uhid, phone, planId, dietary, attenders, language, admittedOn, new Date().toISOString());
  }
  redirect("/dashboard/patients?saved=1");
}

export async function dischargePatient(f: FormData) {
  await requireStaff();
  db().prepare("UPDATE patients SET discharged_at = ? WHERE id = ?").run(new Date().toISOString(), int(f, "id"));
  redirect("/dashboard/patients");
}

export async function readmitPatient(f: FormData) {
  await requireStaff();
  db().prepare("UPDATE patients SET discharged_at = NULL WHERE id = ?").run(int(f, "id"));
  refresh();
}

/** Issues a new link/QR. The old link stops working immediately. */
export async function regenerateLink(f: FormData) {
  await requireStaff();
  db().prepare("UPDATE patients SET token = ? WHERE id = ?").run(newToken(), int(f, "id"));
  refresh();
}

// ---------- Deliveries ----------

/** Marks a room's meal for one slot (patient + attender servings) as delivered, or undoes it. */
export async function setDelivered(f: FormData) {
  await requireStaff();
  const orderId = int(f, "order_id");
  const slot = str(f, "slot");
  if (!isSlotKey(slot)) return;
  const value = f.get("delivered") === "1" ? new Date().toISOString() : null;
  const d = db();
  tx(d, () => {
    d.prepare("UPDATE order_meals SET delivered_at = ? WHERE order_id = ? AND slot = ? AND option_id IS NOT NULL").run(value, orderId, slot);
    d.prepare("UPDATE attender_meals SET delivered_at = ? WHERE order_id = ? AND slot = ?").run(value, orderId, slot);
  });
  refresh();
}

// ---------- Menu & plans (admin) ----------

export async function savePlan(_prev: FormState, f: FormData): Promise<FormState> {
  await requireStaff("admin");
  const id = int(f, "id");
  const name = str(f, "name", 60);
  const description = str(f, "description", 160);
  const price = int(f, "price_per_day");
  const active = f.get("active") === "on" ? 1 : 0;
  if (!name) return { error: "Plan name is required." };
  if (!(price >= 0 && price <= 100000)) return { error: "Enter a valid price." };
  const d = db();
  if (id > 0) {
    d.prepare("UPDATE diet_plans SET name = ?, description = ?, price_per_day = ?, active = ? WHERE id = ?").run(
      name,
      description,
      price,
      active,
      id,
    );
  } else {
    const { n } = d.prepare("SELECT COALESCE(MAX(sort), 0) + 1 AS n FROM diet_plans").get() as { n: number };
    d.prepare("INSERT INTO diet_plans (name, description, price_per_day, active, sort) VALUES (?, ?, ?, 1, ?)").run(
      name,
      description,
      price,
      n,
    );
  }
  refresh();
  return { ok: true, at: Date.now() };
}

export async function saveOption(_prev: FormState, f: FormData): Promise<FormState> {
  await requireStaff("admin");
  const id = int(f, "id");
  const slot = str(f, "slot");
  const audience = str(f, "audience") === "attender" ? "attender" : "patient";
  const title = str(f, "title", 60);
  const items = String(f.get("items") ?? "")
    .split("\n")
    .map((s) => s.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 12);
  const planIds = f
    .getAll("plan_ids")
    .map(Number)
    .filter((n) => n > 0);
  const price = audience === "attender" ? int(f, "price") : 0;
  const active = f.get("active") === "on" ? 1 : 0;

  if (!isSlotKey(slot)) return { error: "Choose a meal slot." };
  if (!title) return { error: "Dish title is required." };
  if (items.length === 0) return { error: "Add at least one item (one per line)." };
  if (audience === "attender" && !(price > 0 && price <= 10000)) return { error: "Attender items need a price." };

  const d = db();
  if (id > 0) {
    d.prepare(
      "UPDATE menu_options SET slot = ?, audience = ?, title = ?, items = ?, plan_ids = ?, price = ?, active = ? WHERE id = ?",
    ).run(slot, audience, title, JSON.stringify(items), JSON.stringify(planIds), price, active, id);
  } else {
    const { n } = d.prepare("SELECT COALESCE(MAX(sort), 0) + 1 AS n FROM menu_options").get() as { n: number };
    d.prepare(
      "INSERT INTO menu_options (slot, audience, title, items, plan_ids, price, active, sort) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
    ).run(slot, audience, title, JSON.stringify(items), JSON.stringify(planIds), price, n);
  }
  refresh();
  return { ok: true, at: Date.now() };
}

// ---------- Settings (admin) ----------

export async function saveSettings(_prev: FormState, f: FormData): Promise<FormState> {
  await requireStaff("admin");
  const cutoff = str(f, "cutoff_time", 5);
  const daysAhead = int(f, "days_ahead");
  const phone = str(f, "kitchen_phone", 20);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(cutoff)) return { error: "Cut-off must be a time like 20:00." };
  if (!(daysAhead >= 1 && daysAhead <= 7)) return { error: "Days ahead must be between 1 and 7." };
  const d = db();
  const set = d.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
  tx(d, () => {
    set.run("cutoff_time", cutoff);
    set.run("days_ahead", String(daysAhead));
    set.run("kitchen_phone", phone);
  });
  refresh();
  return { ok: true, at: Date.now() };
}
