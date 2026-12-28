# Interpreter site (Cloudflare)

The patient–therapist voice interpreter on its own, without meal ordering, staff login or the database.
Live at **https://avnarogya.ruthranraghavan.com**.

It reuses the main app's interpreter code (`../src/app/dashboard/interpreter/`, `../src/lib/interpreter.ts`
and `../public/interpreter-worklet.js`), so a fix there applies here after the next deploy.

- `src/main.tsx`: the page.
- `worker/index.ts`: Cloudflare Worker. It serves the page and gives browsers single-use Gemini Live tokens. The Google API key stays in the Worker.
- `wrangler.jsonc`: Worker name, custom domain, model and voice, rate limit.

## Commands

```bash
npm install
npm run deploy                          # build and publish to avnarogya.ruthranraghavan.com
npx wrangler secret put GOOGLE_API_KEY  # set or change the Gemini key (takes effect immediately)
npm run dev                             # local copy at http://localhost:8787 (key goes in .dev.vars)
```

Change the model or voice in `vars` in `wrangler.jsonc`, then deploy.

## Access

The site is open to anyone with the link; there is no login. Two limits keep it from being abused:
the token endpoint only answers the site's own page, and each IP address can start at most 10 sessions a minute.
To restrict it to approved people, put Cloudflare Access (Zero Trust > Access > Applications) in front of the domain.
