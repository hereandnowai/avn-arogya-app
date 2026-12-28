// Cloudflare Worker for the standalone interpreter.
// Serves the page (static assets) and hands browsers single-use Gemini Live tokens.
// The Google API key never leaves the Worker.

interface Env {
  ASSETS: Fetcher;
  TOKEN_LIMITER: RateLimit;
  GOOGLE_API_KEY?: string;
  GEMINI_LIVE_MODEL?: string;
  GEMINI_VOICE?: string;
}

const NO_STORE = { "Cache-Control": "no-store" };

// Errors go to the page as short codes ("busy", "unavailable", ...). The page shows its own wording,
// so visitors never see which services the interpreter uses. Details are logged here instead.
type ErrorCode = "forbidden" | "limit" | "busy" | "unavailable";
const fail = (error: ErrorCode, status: number) => Response.json({ error }, { status, headers: NO_STORE });

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/interpreter/config" && request.method === "GET") {
      return Response.json({ hasKey: Boolean(env.GOOGLE_API_KEY) }, { headers: NO_STORE });
    }

    if (url.pathname === "/api/interpreter/token") {
      if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
      return token(request, env, url);
    }

    if (url.pathname.startsWith("/api/")) return Response.json({ error: "Not found" }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

async function token(request: Request, env: Env, url: URL): Promise<Response> {
  // Only this site's own page may ask for tokens.
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return fail("forbidden", 403);
  if (request.headers.get("Sec-Fetch-Site") === "cross-site") return fail("forbidden", 403);

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const { success } = await env.TOKEN_LIMITER.limit({ key: ip });
  if (!success) return fail("limit", 429);

  if (!env.GOOGLE_API_KEY) {
    console.error("Interpreter token failed: GOOGLE_API_KEY secret is not set.");
    return fail("unavailable", 503);
  }

  // A token for one Live API session: must be used within a minute, lasts 30 minutes.
  const now = Date.now();
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GOOGLE_API_KEY },
    body: JSON.stringify({
      uses: 1, // reconnects ask for a fresh token
      expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
      newSessionExpireTime: new Date(now + 60 * 1000).toISOString(),
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { name?: string; error?: { message?: string } };
  if (!res.ok || !body.name) {
    console.error("Interpreter token failed:", res.status, body.error?.message ?? "(no message)");
    // 429: quota or rate limit; 5xx: the upstream service is overloaded or down.
    return fail(res.status === 429 || res.status >= 500 ? "busy" : "unavailable", 502);
  }

  return Response.json({ token: body.name, model: model(env), voice: env.GEMINI_VOICE || "Kore" }, { headers: NO_STORE });
}

function model(env: Env) {
  return env.GEMINI_LIVE_MODEL || "gemini-3.8-live";
}
