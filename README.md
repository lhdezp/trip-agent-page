# Trip Agent Page

Static frontend for the **Truck Load Analyzer** API (`trip-agent`).
Plain HTML, CSS and JavaScript — no framework, no build step. It can be hosted
anywhere static files can, and it talks to the API over HTTP.

## How it works

- `index.html` + `app.js` — the analysis UI (screenshot upload, location).
- `login.html` + `login.js` — entry screen. The API access key is stored in
  `localStorage` and sent as `Authorization: Bearer <key>` on `POST /analyze`.
  The API already supports bearer auth, so no server-side auth changes are needed.
- `config.js` — **the only file you edit before deploying** (see below).
- `styles.css`, `favicon.svg` — UI styles and brand mark.

## Installable web app (PWA)

- `manifest.webmanifest` + `icons/` — app identity, colors and icons
  (192/512, maskable and the iOS `apple-touch-icon`).
- `sw.js` — service worker for the offline app shell. Navigation is
  network-first so a new deploy shows up immediately; static assets use
  stale-while-revalidate. API calls are cross-origin and never intercepted.
- `pwa.js` — registers the service worker and wires the **"Instalar app"**
  button, shown both on the login page and in the main header:
  - Android/Chromium: triggers the native `beforeinstallprompt` dialog.
  - iOS Safari: opens a short guide (Share → "Add to Home Screen"), because
    iOS does not allow install prompts from code.
  - Hidden automatically when the app already runs in standalone mode.

App metadata (description, canonical, Open Graph, Twitter Card and JSON-LD
`WebApplication`) lives in the `<head>` of `index.html`.

## Configure before deploying

1. `API_BASE` in `config.js` already points to `https://104.168.46.117`.
   If the API moves, update it and the matching `connect-src` origin in the
   `Content-Security-Policy` meta tag of `index.html`.
2. On the **API** side, allow this page's origin via `ALLOWED_ORIGINS`
   (comma-separated list), e.g. `ALLOWED_ORIGINS=https://your-page.vercel.app`,
   and restart the service. Without this, the browser blocks every request (CORS).

## Deploy to Vercel

Option A — Vercel CLI:

```bash
npx vercel
# Framework preset: Other
```

Option B — import the repo at vercel.com. Vercel detects a static site:
no build command, output directory is the repo root.

## Notes

- The access key lives in the browser (`localStorage`), not on the server:
  anyone who can open the page can use the key they enter. For a personal
  tool that is the same trust model as the API's cookie sessions.
- Geolocation requires HTTPS, which Vercel provides. The manual
  city/state input still works as a fallback.
- Fuel efficiency is a fixed server-side setting (`assumed_mpg` in the API's
  config); the form no longer asks for MPG and the request body only sends
  `images_base64` and `location`. Price levels come from the server's
  per-mile rates plus extra-stop and liftgate fees.
- `GET /health` and `GET /info` on the API remain public; the UI calls
  `POST /analyze` plus `GET /history` and `GET /analyses/{id}` for the
  history section (bearer auth when `API_SECRET` is set on the server).
- The "Últimos análisis" section lists `GET /history` and re-renders
  `GET /analyses/{id}` through the same results pipeline; both calls reuse
  the stored bearer key. No extra origins, CSP or service-worker changes.
