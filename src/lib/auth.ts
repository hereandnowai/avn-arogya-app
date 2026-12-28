import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "./db";
import { newToken } from "./password";

const COOKIE = "avn_staff";
const MAX_AGE_SECONDS = 60 * 60 * 12; // one shift

export type Staff = { id: number; username: string; name: string; role: "admin" | "kitchen" };

function secret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const d = db();
  const row = d.prepare("SELECT value FROM settings WHERE key = 'session_secret'").get() as { value: string } | undefined;
  if (row) return row.value;
  const value = newToken(32);
  d.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('session_secret', ?)").run(value);
  return (d.prepare("SELECT value FROM settings WHERE key = 'session_secret'").get() as { value: string }).value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export async function startSession(staffId: number) {
  const expires = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  const payload = `${staffId}.${expires}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in staff member, or null. */
export async function getStaff(): Promise<Staff | null> {
  await connection(); // checks expiry against the clock, so never prerender
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, expires, sig] = raw.split(".");
  if (!id || !expires || !sig) return null;
  const expected = Buffer.from(sign(`${id}.${expires}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(expires) < Date.now() / 1000) return null;
  const row = db().prepare("SELECT id, username, name, role FROM staff WHERE id = ?").get(Number(id)) as
    | Staff
    | undefined;
  return row ? { ...row } : null;
}

/** For pages and actions: sends visitors without a session to the login page. */
export async function requireStaff(role?: Staff["role"]): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect("/login");
  if (role === "admin" && staff.role !== "admin") redirect("/dashboard?denied=1");
  return staff;
}
