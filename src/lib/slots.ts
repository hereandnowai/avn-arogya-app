// Meal slots served each day, in serving order. Shared by server and client.

export const SLOT_KEYS = [
  "bed_coffee",
  "breakfast",
  "mid_morning",
  "lunch",
  "evening",
  "dinner",
] as const;

export type SlotKey = (typeof SLOT_KEYS)[number];

export type Lang = "en" | "ta" | "hi";

export const SLOTS: Record<
  SlotKey,
  {
    time: string;
    label: Record<Lang, string>;
    // Tailwind classes for the slot's card, dot and heading colour.
    tone: { card: string; dot: string; text: string; ring: string };
  }
> = {
  bed_coffee: {
    time: "6:00 AM",
    label: { en: "Bed Coffee / Tea", ta: "படுக்கை காபி / டீ", hi: "बेड कॉफ़ी / चाय" },
    tone: { card: "bg-orange-50", dot: "bg-orange-500", text: "text-orange-700", ring: "ring-orange-400" },
  },
  breakfast: {
    time: "8:00 AM",
    label: { en: "Breakfast", ta: "காலை உணவு", hi: "नाश्ता" },
    tone: { card: "bg-amber-50", dot: "bg-amber-500", text: "text-amber-700", ring: "ring-amber-400" },
  },
  mid_morning: {
    time: "11:00 AM",
    label: { en: "Mid-Morning Snack", ta: "முற்பகல் சிற்றுண்டி", hi: "सुबह का स्नैक" },
    tone: { card: "bg-lime-50", dot: "bg-lime-500", text: "text-lime-700", ring: "ring-lime-500" },
  },
  lunch: {
    time: "12:30 PM",
    label: { en: "Lunch", ta: "மதிய உணவு", hi: "दोपहर का भोजन" },
    tone: { card: "bg-emerald-50", dot: "bg-emerald-500", text: "text-emerald-700", ring: "ring-emerald-500" },
  },
  evening: {
    time: "4:30 PM",
    label: { en: "Evening Snack", ta: "மாலை சிற்றுண்டி", hi: "शाम का नाश्ता" },
    tone: { card: "bg-purple-50", dot: "bg-purple-500", text: "text-purple-700", ring: "ring-purple-400" },
  },
  dinner: {
    time: "7:30 PM",
    label: { en: "Dinner", ta: "இரவு உணவு", hi: "रात का खाना" },
    tone: { card: "bg-sky-50", dot: "bg-sky-500", text: "text-sky-700", ring: "ring-sky-400" },
  },
};

export function isSlotKey(v: unknown): v is SlotKey {
  return typeof v === "string" && (SLOT_KEYS as readonly string[]).includes(v);
}
