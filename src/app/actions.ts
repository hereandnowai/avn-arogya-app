"use server";

import { redirect } from "next/navigation";
import { endSession, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { findPatientByRoomAndPhone } from "@/lib/data";
import { isDemoMode } from "@/lib/demo";
import { verifyPassword } from "@/lib/password";

export type FormState = { error?: string; ok?: boolean; at?: number } | undefined;

/** Patients without their link: room number + last 4 digits of the phone on the admission. */
export async function findMyMeals(_prev: FormState, formData: FormData): Promise<FormState> {
  const room = String(formData.get("room") ?? "").trim();
  const last4 = String(formData.get("phone") ?? "").replace(/\D/g, "");
  if (!room || last4.length !== 4) return { error: "Enter your room number and the last 4 digits of your mobile number." };
  const patient = findPatientByRoomAndPhone(room, last4);
  if (!patient) return { error: "We couldn't find an admission with those details. Please check with the nursing station." };
  redirect(`/order/${patient.token}`);
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const row = db().prepare("SELECT id, password_hash FROM staff WHERE username = ?").get(username) as
    | { id: number; password_hash: string }
    | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) return { error: "Wrong username or password." };
  await startSession(row.id);
  redirect("/dashboard");
}

/** Demo mode only: signs in as the seeded admin or kitchen account without a password. */
export async function demoLogin(formData: FormData) {
  if (!isDemoMode()) redirect("/login");
  const username = formData.get("as") === "kitchen" ? "kitchen" : "admin";
  const row = db().prepare("SELECT id FROM staff WHERE username = ?").get(username) as { id: number } | undefined;
  if (!row) redirect("/login");
  await startSession(row.id);
  redirect("/dashboard");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
