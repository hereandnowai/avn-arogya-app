import "server-only";
import type { DatabaseSync } from "node:sqlite";
import { hashPassword } from "./password";
import { addDays, istNow } from "./time";

// Demo data loaded the first time the database is created.
// Staff passwords come from .env.local; the fallbacks below are for local testing only
// (see .env.example). Change them before real use.
const DEFAULT_ADMIN_PASSWORD = "arogya-admin-2026";
const DEFAULT_KITCHEN_PASSWORD = "arogya-kitchen-2026";

export const DEMO_TOKENS = {
  lakshmi: "Lk7mQ2xP9aRt",
  arun: "Ar4nP7kW2mQz",
  meena: "Mn8sT3vB6cXy",
  fatima: "Ft2bG9hJ4kLd",
  rajesh: "Rj5kV8nM1pQs",
};

export function seedDatabase(d: DatabaseSync) {
  const setSetting = d.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
  setSetting.run("cutoff_time", "20:00");
  setSetting.run("days_ahead", "3");
  setSetting.run("kitchen_phone", "+91 95002 92220");
  setSetting.run("hospital_name", "AVN Arogya Ayurvedic Hospital, Madurai");

  const addStaff = d.prepare("INSERT INTO staff (username, name, role, password_hash) VALUES (?, ?, ?, ?)");
  addStaff.run("admin", "Hospital Admin", "admin", hashPassword(process.env.STAFF_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD));
  addStaff.run(
    "kitchen",
    "Kitchen Supervisor",
    "kitchen",
    hashPassword(process.env.STAFF_KITCHEN_PASSWORD || DEFAULT_KITCHEN_PASSWORD),
  );

  // ---- Diet plans ----
  const addPlan = d.prepare(
    "INSERT INTO diet_plans (name, description, price_per_day, sort) VALUES (?, ?, ?, ?) RETURNING id",
  );
  const plan = (name: string, desc: string, price: number, sort: number) =>
    (addPlan.get(name, desc, price, sort) as { id: number }).id;

  const general = plan("General Ayurvedic Diet", "Balanced satvik vegetarian meals", 450, 1);
  const weightLoss = plan("Weight Loss", "Low-calorie, high-fibre, brown rice & millets", 550, 2);
  const diabetic = plan("Diabetic Care", "Low glycaemic, no added sugar", 500, 3);
  const panchakarma = plan("Panchakarma Light Diet", "Easy-to-digest kanji and soups during therapy", 400, 4);

  // ---- Menu ----
  const addOption = d.prepare(
    "INSERT INTO menu_options (slot, audience, title, items, plan_ids, price, sort) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  let sort = 0;
  const opt = (slot: string, title: string, items: string[], plans: number[] = []) =>
    addOption.run(slot, "patient", title, JSON.stringify(items), JSON.stringify(plans), 0, sort++);
  const att = (slot: string, title: string, items: string[], price: number) =>
    addOption.run(slot, "attender", title, JSON.stringify(items), "[]", price, sort++);

  opt("bed_coffee", "Chukku Kaapi", ["Dry ginger herbal coffee"]);
  opt("bed_coffee", "Smoothie", ["Seasonal fruit smoothie"], [general, weightLoss]);
  opt("bed_coffee", "Herbal Tea", ["Tulsi & lemongrass tea, no sugar"]);
  opt("bed_coffee", "Coffee / Tea", ["Filter coffee or tea, less sugar"], [general, panchakarma]);

  opt("breakfast", "South Indian", ["Idli (3 Nos)", "Sambar of the Day", "Coconut Chutney"], [general]);
  opt("breakfast", "South Indian", ["B/Rice Uthappam", "Sambar of the Day", "Salad of the Day", "Tomato Chutney"], [weightLoss]);
  opt("breakfast", "Millet Breakfast", ["Ragi Dosa (2 Nos)", "Sambar of the Day", "Mint Chutney"], [diabetic, weightLoss]);
  opt("breakfast", "North Indian", ["Vegetable Poha", "Sprouts Salad"], [general, diabetic]);
  opt("breakfast", "Rice Kanji", ["Rice Kanji (Peya)", "Steamed Vegetables"], [panchakarma]);

  opt("mid_morning", "Fruit Bowl", ["Papaya & Guava slices"], [general, weightLoss, diabetic]);
  opt("mid_morning", "Spiced Buttermilk", ["Buttermilk with ginger & curry leaves"], [general, weightLoss, diabetic]);
  opt("mid_morning", "Green Gram Soup", ["Light moong soup"], [panchakarma]);
  opt("mid_morning", "Substitute", ["As advised by the dietitian"]);

  opt("lunch", "South Indian", ["Ponni Rice", "Sambar of the Day", "Vegetable Kootu", "Poriyal of the Day", "Rasam", "Buttermilk"], [general]);
  opt("lunch", "South Indian", ["Brown Rice", "Sambar of the Day", "Bottle Gourd Kootu", "Bitter Gourd Poriyal", "Salad of the Day", "Rasam"], [weightLoss, diabetic]);
  opt("lunch", "North Indian", ["Phulka (2 Nos)", "Dal Tadka", "Subji of the Day", "Jeera Rice", "Salad of the Day"], [general, weightLoss, diabetic]);
  opt("lunch", "Kanji Meal", ["Rice Kanji (Peya)", "Green Gram Soup", "Steamed Vegetables"], [panchakarma]);

  opt("evening", "Soup", ["Vegetable soup of the day"]);
  opt("evening", "Sundal", ["Chickpea sundal"], [general, weightLoss, diabetic]);
  opt("evening", "Herbal Tea", ["Tulsi & lemongrass tea, no sugar"]);

  opt("dinner", "North Indian", ["Phulka (2 Nos)", "Yellow Moong Dal", "Subji of the Day", "Salad of the Day"], [general, weightLoss, diabetic]);
  opt("dinner", "South Indian", ["Idiyappam (3 Nos)", "Vegetable Stew"], [general, diabetic]);
  opt("dinner", "Millet Dinner", ["Bajra Roti (2 Nos)", "Moong Dal", "Salad of the Day"], [weightLoss, diabetic]);
  opt("dinner", "Kanji", ["Rice Kanji (Peya)", "Steamed Vegetables"], [panchakarma]);

  att("bed_coffee", "Coffee / Tea", ["Filter coffee or tea"], 20);
  att("breakfast", "Tiffin", ["Idli / Dosa (of the day)", "Sambar", "Chutney"], 80);
  att("lunch", "South Indian Meals", ["Rice", "Sambar", "Rasam", "Kootu", "Poriyal", "Curd"], 140);
  att("evening", "Snack & Tea", ["Snack of the day", "Tea / Coffee"], 40);
  att("dinner", "Chapati Meal", ["Chapati (3 Nos)", "Kurma", "Curd Rice"], 100);

  // ---- Demo admissions ----
  const { date: today } = istNow();
  const now = new Date().toISOString();
  const addPatient = d.prepare(
    `INSERT INTO patients (token, name, uhid, phone, room, block, plan_id, dietary_notes, attenders, language, admitted_on, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  );
  const patient = (...args: (string | number)[]) => (addPatient.get(...args) as { id: number }).id;

  const lakshmi = patient(DEMO_TOKENS.lakshmi, "Lakshmi Narayanan", "AVN-24117", "9876543210", "103-A", "S Block", weightLoss, "No wheat and no milk products", 1, "ta", addDays(today, -4), now);
  const arun = patient(DEMO_TOKENS.arun, "Arun Prakash", "AVN-24131", "9876501234", "104", "S Block", general, "", 0, "en", addDays(today, -2), now);
  patient(DEMO_TOKENS.meena, "Meena Sundaram", "AVN-24138", "9840011223", "211", "A Block", diabetic, "Strictly no sugar. Low salt.", 1, "ta", addDays(today, -1), now);
  const fatima = patient(DEMO_TOKENS.fatima, "Fatima Begum", "AVN-24102", "9894455667", "215", "A Block", panchakarma, "Warm food only. Avoid curd and cold drinks during Virechana.", 2, "hi", addDays(today, -6), now);
  patient(DEMO_TOKENS.rajesh, "Rajesh Kumar", "AVN-24140", "9003344556", "118", "S Block", general, "", 1, "hi", today, now);

  // ---- Demo orders: today (partly delivered) and tomorrow ----
  const planInfo = d.prepare("SELECT name, price_per_day FROM diet_plans WHERE id = ?");
  const patientInfo = d.prepare("SELECT plan_id, dietary_notes FROM patients WHERE id = ?");
  const firstOption = d.prepare(
    `SELECT id, title, items, plan_ids FROM menu_options WHERE slot = ? AND audience = 'patient' ORDER BY sort`,
  );
  const addOrder = d.prepare(
    `INSERT INTO orders (patient_id, date, plan_name, plan_price, dietary_notes, submitted_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  );
  const addMeal = d.prepare(
    "INSERT INTO order_meals (order_id, slot, option_id, title, items, note, delivered_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  const slots = ["bed_coffee", "breakfast", "mid_morning", "lunch", "evening", "dinner"];

  const demoOrder = (patientId: number, date: string, notes: Record<string, string>, deliveredSlots: string[] = []) => {
    const p = patientInfo.get(patientId) as { plan_id: number; dietary_notes: string };
    const pl = planInfo.get(p.plan_id) as { name: string; price_per_day: number };
    const orderId = (addOrder.get(patientId, date, pl.name, pl.price_per_day, p.dietary_notes, now, now) as { id: number }).id;
    for (const slot of slots) {
      const options = firstOption.all(slot) as { id: number; title: string; items: string; plan_ids: string }[];
      const o = options.find((x) => {
        const ids = JSON.parse(x.plan_ids) as number[];
        return ids.length === 0 || ids.includes(p.plan_id);
      });
      if (!o) continue;
      addMeal.run(orderId, slot, o.id, o.title, o.items, notes[slot] ?? "", deliveredSlots.includes(slot) ? now : null);
    }
    return orderId;
  };

  demoOrder(lakshmi, today, { breakfast: "Extra portion" }, ["bed_coffee", "breakfast"]);
  demoOrder(arun, today, {}, ["bed_coffee"]);
  demoOrder(fatima, today, { lunch: "Serve warm" }, ["bed_coffee", "breakfast"]);
  const lakshmiTomorrow = demoOrder(lakshmi, addDays(today, 1), { lunch: "Extra portion", dinner: "Less salt" });
  d.prepare(
    "INSERT INTO attender_meals (order_id, slot, option_id, title, qty, price) SELECT ?, slot, id, title, 1, price FROM menu_options WHERE audience = 'attender' AND slot IN ('lunch', 'dinner')",
  ).run(lakshmiTomorrow);
}
