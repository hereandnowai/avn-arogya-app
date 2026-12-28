// Date helpers. The hospital runs on India time, whatever timezone the server is in.
// Calendar dates are plain "YYYY-MM-DD" strings.

export const TZ = "Asia/Kolkata";

const LOCALES = { en: "en-IN", ta: "ta-IN", hi: "hi-IN" } as const;
export type LocaleKey = keyof typeof LOCALES;

export function istNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function isIsoDate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
}

export function formatDate(date: string, lang: LocaleKey = "en", style: "long" | "short" = "long"): string {
  const opts: Intl.DateTimeFormatOptions =
    style === "long"
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
      : { weekday: "short", day: "numeric", month: "short" };
  return new Intl.DateTimeFormat(LOCALES[lang], { ...opts, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

export function formatDateTime(iso: string, lang: LocaleKey = "en"): string {
  return new Intl.DateTimeFormat(LOCALES[lang], {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatTime(iso: string, lang: LocaleKey = "en"): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(
    new Date(iso),
  );
}

/** "20:00" -> minutes after midnight */
export function hmToMinutes(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + (m || 0);
}

/** "20:00" -> "8:00 PM" */
export function hmLabel(hm: string): string {
  const mins = hmToMinutes(hm);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suffix}`;
}
