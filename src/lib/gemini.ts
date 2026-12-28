import "server-only";
import { GoogleGenAI } from "@google/genai";

// The Google API key stays on the server. Browsers get a single-use token instead.

export function liveSettings() {
  return {
    model: process.env.GEMINI_LIVE_MODEL || "gemini-3.8-live",
    voice: process.env.GEMINI_VOICE || "Kore",
    hasKey: Boolean(apiKey()),
  };
}

function apiKey() {
  return process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || "";
}

let client: GoogleGenAI | null = null;

/** A token for one Live API session. It must be used within a minute and lasts 30 minutes. */
export async function createLiveToken(): Promise<string> {
  const key = apiKey();
  if (!key) throw new Error("No Google API key. Add GOOGLE_API_KEY to .env.local and restart the app.");
  client ??= new GoogleGenAI({ apiKey: key });
  const now = Date.now();
  const token = await client.authTokens.create({
    config: {
      uses: 1, // reconnects ask for a fresh token
      expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
      newSessionExpireTime: new Date(now + 60 * 1000).toISOString(),
    },
  });
  if (!token.name) throw new Error("Google returned an empty token.");
  return token.name;
}
