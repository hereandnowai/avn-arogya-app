#!/usr/bin/env bash
# Starts Arogya Dining for a demo.
#   ./run.sh         build and run (fast, best for demos)
#   ./run.sh dev     development mode (reloads on code changes)
#   ./run.sh --fresh fresh demo data dated today (old database is backed up, not deleted)
# Set PORT to use another port, e.g. PORT=4000 ./run.sh
set -euo pipefail

cd "$(dirname "$0")"
MODE="start"
FRESH=""
for arg in "$@"; do
  case "$arg" in
    dev) MODE="dev" ;;
    --fresh) FRESH=1 ;;
    *) echo "Unknown option: $arg (use: dev, --fresh)" >&2; exit 1 ;;
  esac
done
PORT="${PORT:-3000}"
URL="http://localhost:$PORT/login"

say() { printf '\n\033[1;32m==>\033[0m %s\n' "$1"; }
fail() { printf '\n\033[1;31mError:\033[0m %s\n' "$1" >&2; exit 1; }

# 1. Node.js 22.13+ (the app uses Node's built-in SQLite)
command -v node >/dev/null || fail "Node.js is not installed. Install Node 22.13 or newer from https://nodejs.org"
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=13)?0:1)' \
  || fail "Node $(node -v) is too old. Install Node 22.13 or newer from https://nodejs.org"

# 2. Packages (only when missing or package-lock.json changed)
if [ ! -d node_modules ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  say "Installing packages"
  npm install
fi

# 3. Settings file with demo login turned on
if [ ! -f .env.local ]; then
  say "Creating .env.local from .env.example"
  cp .env.example .env.local
fi
if ! grep -q '^DEMO_MODE=' .env.local; then
  if grep -q '^# *DEMO_MODE=' .env.local; then
    sed -i.bak 's/^# *DEMO_MODE=.*/DEMO_MODE=1/' .env.local && rm -f .env.local.bak
  else
    printf '\n# One-click demo login on /login. Remove or set to 0 before going live.\nDEMO_MODE=1\n' >> .env.local
  fi
  say "Turned on one-click demo login (DEMO_MODE=1 in .env.local)"
fi
if ! grep -q '^GOOGLE_API_KEY=.\+' .env.local; then
  printf '\n\033[1;33mNote:\033[0m GOOGLE_API_KEY is empty in .env.local, so the Interpreter will not connect.\n'
  printf '      Get a key at https://aistudio.google.com (API Keys), paste it in .env.local, then run this again.\n'
fi

# 4. Port check
if lsof -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  fail "Port $PORT is already in use. Stop the other app, or run: PORT=4000 ./run.sh"
fi

# 5. Fresh demo data: move the old database aside; the app re-creates it with today's sample orders
if [ -n "$FRESH" ]; then
  DB="$(grep '^DATABASE_PATH=' .env.local | cut -d= -f2- || true)"
  DB="${DB:-data/avn-arogya.db}"
  if [ -f "$DB" ]; then
    BACKUP="data/backup-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$BACKUP"
    mv "$DB"* "$BACKUP"/
    say "Old database moved to $BACKUP. Starting with fresh demo data."
  fi
fi

# 6. Open the browser once the app answers (Chrome preferred: best mic support for the Interpreter)
open_browser() {
  [ -n "${NO_OPEN:-}" ] && return
  for _ in $(seq 1 120); do
    if curl -s -o /dev/null "$URL"; then
      if [ "$(uname)" = "Darwin" ]; then
        open -a "Google Chrome" "$URL" 2>/dev/null || open "$URL"
      elif command -v xdg-open >/dev/null; then
        xdg-open "$URL" >/dev/null 2>&1
      fi
      return
    fi
    sleep 1
  done
}

if [ "$MODE" = "dev" ]; then
  say "Starting in development mode at $URL (Ctrl+C to stop)"
  open_browser &
  exec npx next dev -p "$PORT"
else
  say "Building the app (takes about a minute)"
  npm run build
  say "App is running at $URL (Ctrl+C to stop)"
  open_browser &
  exec npx next start -p "$PORT"
fi
