# Arogya Dining: patient meal ordering for AVN Arogya

Admitted patients at AVN Arogya Ayurvedic Hospital order their meals from the hospital kitchen on their phone. The kitchen sees what to cook and delivers room by room.

## What it does

**Patients** (phone-first, in English, Tamil or Hindi)
- Open a private link (sent on WhatsApp) or scan the QR card at the bedside. They can also use the home page with their room number and the last 4 digits of their phone.
- See their diet plan and the doctor's dietary instructions (shown in red).
- Pick one option, or skip, for each of the 6 meals: Bed Coffee/Tea, Breakfast, Mid-Morning Snack, Lunch, Evening Snack and Dinner. Only dishes allowed on their diet plan are shown.
- Add notes for the kitchen ("Extra portion", "Less salt" and so on).
- Order attender meals, which are billed per serving.
- Review the order, submit it, and get a confirmation page. They can change the order until the cut-off (default **8:00 PM the day before**) and see a "Delivered" tick for each meal.

**Staff** (`/login`)
- **Kitchen overview**: the day's production sheet, with dish counts per meal, room-wise notes, doctor's instructions, attender meal counts and billing, and a list of patients who haven't ordered yet (each with a WhatsApp reminder button).
- **Delivery rounds**: rooms for each meal with "Mark delivered" buttons, plus printable tray tickets.
- **Patients**: admit, edit or discharge patients; copy the meal link; print the bedside QR card; send the link on WhatsApp; order on a patient's behalf. Staff orders ignore the cut-off.
- **Menu & diet plans** (admin only): edit plans and prices, edit dishes per meal and which plans they appear on, and edit the attender menu.
- **Settings** (admin only): cut-off time, how many days ahead patients can order, and the kitchen phone number.
- **Interpreter**: live voice translation between a patient and their therapist, on one shared tablet. See below.

## Interpreter

Many patients come from other states, and therapists may not share their language. The interpreter listens to whoever is speaking and says it aloud in the other person's language, using Gemini Live (`gemini-3.8-live`).

- Open **Interpreter** in the staff dashboard, or the **Interpreter** button on a patient's row. The patient's language is filled in from their admission record.
- Supported languages: English, Hindi, Tamil, Telugu, Malayalam, Kannada, Bengali, Assamese and Nepali. Bhojpuri, Khasi and Garo (Meghalaya) are marked experimental.
- Each exchange shows the original and the translation. Patient lines are on the left (green) and therapist lines on the right (orange). Nothing is stored; the transcript is cleared at End.
- It speaks everyday spoken language, not textbook style: spoken Tamil (பேச்சுத் தமிழ்), everyday Hindustani rather than shuddh Hindi, and so on. English is spoken with an Indian accent. The style rules per language are in `SPOKEN_STYLE` in `src/lib/interpreter.ts`.
- The mic is off while a translation plays, so people take turns. A text box lets you type a sentence instead.
- Long sessions reconnect automatically and keep their context.

Setup: add `GOOGLE_API_KEY` (from [Google AI Studio](https://aistudio.google.com) > API Keys) to `.env.local` and restart. The key stays on the server. Signed-in staff get a single-use token from `/api/interpreter/token`. `GEMINI_LIVE_MODEL` and `GEMINI_VOICE` are optional.

The interpreter is also deployed on its own (no meal ordering or login) to Cloudflare at https://avnarogya.ruthranraghavan.com. See [interpreter-site/README.md](interpreter-site/README.md).

Microphones need HTTPS on tablets and phones; `localhost` works only on the same computer. The interpreter is a communication aid, not a certified medical interpreter.

## Run it

Needs **Node.js 22.13 or newer** (it uses Node's built-in SQLite).

The quickest way is the run script. It installs packages, creates `.env.local`, turns on the one-click demo login, builds the app and opens http://localhost:3000/login:

```bash
./run.sh            # build and run (best for demos)
./run.sh --fresh    # same, with fresh demo data dated today (old database is backed up to data/backup-*)
./run.sh dev        # development mode, reloads on code changes
PORT=4000 ./run.sh  # use another port
```

**Demo login**: with `DEMO_MODE=1` in `.env.local`, the login page shows **Enter as Hospital Admin** and **Enter as Kitchen Supervisor** buttons that sign in with one click, no password needed. Sample orders are dated from when the database was first created, so run `./run.sh --fresh` on the day of a demo.

To run it by hand:

```bash
npm install
cp .env.example .env.local   # then change the passwords
npm run dev                  # http://localhost:3000
```

The database (`data/avn-arogya.db`) is created and filled with demo data on first run. Delete the file to start fresh.

Staff logins come from `.env.local`. The local-testing defaults are listed in `.env.example`.

Demo patient links:

| Patient | Link |
| --- | --- |
| Lakshmi Narayanan (Weight Loss, Tamil, 1 attender) | `/order/Lk7mQ2xP9aRt` |
| Arun Prakash (General) | `/order/Ar4nP7kW2mQz` |
| Meena Sundaram (Diabetic) | `/order/Mn8sT3vB6cXy` |
| Fatima Begum (Panchakarma, Hindi, 2 attenders) | `/order/Ft2bG9hJ4kLd` |
| Rajesh Kumar (General) | `/order/Rj5kV8nM1pQs` |

## How it's built

- Next.js 16 (App Router, Cache Components) with React 19 and Tailwind CSS 4
- SQLite via `node:sqlite`, with no external database
- All times use India time (Asia/Kolkata), whatever timezone the server is in

```
src/
  app/
    page.tsx                 home: find my meals
    order/[token]/           patient ordering + confirmation
    order/actions.ts         submitOrder (validates everything server-side)
    login/                   staff login
    dashboard/               kitchen overview, delivery rounds, patients, interpreter, menu, settings
    api/interpreter/token/   single-use Gemini Live token for signed-in staff
  lib/
    db.ts, seed.ts           schema + demo data
    data.ts                  queries, ordering window and cut-off rules
    kitchen.ts               production-sheet summary
    i18n.ts, slots.ts        English/Tamil/Hindi text and meal slots
    auth.ts                  signed staff session cookie
    interpreter.ts, gemini.ts  interpreter languages + instructions; Gemini Live tokens
```

## Before going live

- **Hosting**: SQLite needs a server with a persistent disk, such as a VM or a Docker container with a volume. Serverless hosts like Vercel need a hosted database (Turso, Postgres) in place of `src/lib/db.ts`.
- Set `APP_URL` so QR codes and WhatsApp links point to the public address, and serve the app over HTTPS.
- Change both staff passwords before the database is first created.
- Turn off the demo login: remove `DEMO_MODE` from `.env.local` (or set it to `0`). Otherwise anyone can sign in as admin.
- Ask a native speaker to review the Tamil and Hindi text in `src/lib/i18n.ts`.
- Replace the placeholder leaf logo in `src/components/brand.tsx` with the official AVN Arogya logo.
- Menu items and prices in the seed data are samples. Update them from **Menu & diet plans**.
