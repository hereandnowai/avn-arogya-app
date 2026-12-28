import "server-only";

/** One-click demo sign-in on the login page. Set DEMO_MODE=1 in .env.local; turn it off before going live. */
export function isDemoMode() {
  return ["1", "true", "yes", "on"].includes((process.env.DEMO_MODE ?? "").trim().toLowerCase());
}
