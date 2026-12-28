import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { seedDatabase } from "./seed";

// turbopackIgnore: otherwise the dev server watches the database file and reloads the page on every write.
const DB_PATH = process.env.DATABASE_PATH ?? path.join(/* turbopackIgnore: true */ process.cwd(), "data", "avn-arogya.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS staff (
  id INTEGER PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'kitchen')),
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS diet_plans (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_per_day INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0
);
-- audience 'patient': covered by the plan price; plan_ids [] means every plan.
-- audience 'attender': billed per serving at price.
CREATE TABLE IF NOT EXISTS menu_options (
  id INTEGER PRIMARY KEY,
  slot TEXT NOT NULL,
  audience TEXT NOT NULL DEFAULT 'patient' CHECK (audience IN ('patient', 'attender')),
  title TEXT NOT NULL,
  items TEXT NOT NULL DEFAULT '[]',
  plan_ids TEXT NOT NULL DEFAULT '[]',
  price INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS patients (
  id INTEGER PRIMARY KEY,
  token TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  uhid TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  room TEXT NOT NULL,
  block TEXT NOT NULL DEFAULT '',
  plan_id INTEGER NOT NULL REFERENCES diet_plans(id),
  dietary_notes TEXT NOT NULL DEFAULT '',
  attenders INTEGER NOT NULL DEFAULT 0,
  language TEXT NOT NULL DEFAULT 'en',
  admitted_on TEXT NOT NULL,
  discharged_at TEXT,
  created_at TEXT NOT NULL
);
-- Plan name/price and doctor's notes are copied onto the order so history stays accurate.
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  patient_id INTEGER NOT NULL REFERENCES patients(id),
  date TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  plan_price INTEGER NOT NULL,
  dietary_notes TEXT NOT NULL DEFAULT '',
  submitted_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  submitted_by TEXT NOT NULL DEFAULT 'patient',
  UNIQUE (patient_id, date)
);
CREATE TABLE IF NOT EXISTS order_meals (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  slot TEXT NOT NULL,
  option_id INTEGER,
  title TEXT NOT NULL DEFAULT '',
  items TEXT NOT NULL DEFAULT '[]',
  note TEXT NOT NULL DEFAULT '',
  delivered_at TEXT,
  UNIQUE (order_id, slot)
);
CREATE TABLE IF NOT EXISTS attender_meals (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  slot TEXT NOT NULL,
  option_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  qty INTEGER NOT NULL,
  price INTEGER NOT NULL,
  delivered_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(date);
CREATE INDEX IF NOT EXISTS idx_meals_order ON order_meals(order_id);
CREATE INDEX IF NOT EXISTS idx_att_order ON attender_meals(order_id);
`;

declare global {
  var __avnDb: DatabaseSync | undefined;
}

export function db(): DatabaseSync {
  if (!globalThis.__avnDb) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    const d = new DatabaseSync(DB_PATH);
    d.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
    d.exec(SCHEMA);
    const { n } = d.prepare("SELECT COUNT(*) AS n FROM diet_plans").get() as { n: number };
    if (n === 0) tx(d, () => seedDatabase(d));
    globalThis.__avnDb = d;
  }
  return globalThis.__avnDb;
}

export function tx<T>(d: DatabaseSync, fn: () => T): T {
  d.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    d.exec("COMMIT");
    return result;
  } catch (err) {
    d.exec("ROLLBACK");
    throw err;
  }
}
