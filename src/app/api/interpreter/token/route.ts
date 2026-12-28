import { getStaff } from "@/lib/auth";
import { createLiveToken, liveSettings } from "@/lib/gemini";

// Signed-in staff only, so the hospital's Gemini quota can't be used by anyone with the URL.
export async function POST() {
  const staff = await getStaff();
  if (!staff) return Response.json({ error: "Your session has ended. Please sign in again." }, { status: 401 });

  const { model, voice } = liveSettings();
  try {
    const token = await createLiveToken();
    return Response.json({ token, model, voice }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Interpreter token failed:", message);
    // A short code only: the page shows its own wording and never names the services behind it.
    const busy = /quota|exhaust|rate.?limit|overload|unavailable|\b(429|503)\b/i.test(message);
    return Response.json({ error: busy ? "busy" : "unavailable" }, { status: 502 });
  }
}
