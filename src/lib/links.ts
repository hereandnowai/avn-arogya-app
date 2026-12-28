import "server-only";
import { headers } from "next/headers";

/** Public base URL for patient links. Set APP_URL in production; otherwise use the request's host. */
export async function baseUrl(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export function orderLink(base: string, token: string) {
  return `${base}/order/${token}`;
}

/** WhatsApp click-to-chat link with a ready-made reminder message. */
export function whatsappLink(phone: string, name: string, link: string, cutoffLabel: string) {
  const digits = phone.replace(/\D/g, "");
  const intl = digits.length === 10 ? `91${digits}` : digits;
  const message = `Vanakkam ${name}! Please choose your meals for tomorrow from the AVN Arogya kitchen: ${link}\nOrders close at ${cutoffLabel}.`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}
