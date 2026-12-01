# Trip Agent Page

Static frontend for the **Truck Load Analyzer** API (`trip-agent`).
Plain HTML, CSS and JavaScript — no framework, no build step. It can be hosted
anywhere static files can, and it talks to the API over HTTP.

## How it works

- `index.html` + `app.js` — the analysis UI (screenshot upload, MPG, location).
- `login.html` + `login.js` — entry screen. The API access key is stored in
  `localStorage` and sent as `Authorization: Bearer <key>` on `POST /analyze`.
  The API already supports bearer auth, so no server-side auth changes are needed.
- `config.js` — **the only file you edit before deploying** (see below).
- `styles.css`, `favicon.svg` — copied from the API's built-in UI.

## Configure before deploying

1. Set `API_BASE` in `config.js` to the public origin of your deployed API
   (no trailing slash), e.g. `https://api.truck-analyzer.com`.
2. In `index.html`, make the `connect-src` entry of the
   `Content-Security-Policy` meta tag match `API_BASE`.
3. On the **API** side, allow this page's origin via `ALLOWED_ORIGINS`
   (comma-separated list), e.g. `ALLOWED_ORIGINS=https://your-page.vercel.app`.
   Without this, the browser blocks every request (CORS).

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
- `GET /health` and `GET /info` on the API remain public; the UI only needs
  `POST /analyze` (plus bearer auth when `API_SECRET` is set on the server).
