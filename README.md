# Health Dashboard

Static dashboard for Vercel. Numbers come from an Apps Script feed on the "Health Business Dashboard - Live" Google Sheet.

## Setup
1. Open the sheet → Extensions → Apps Script → paste `Code.gs` → Save → run `testFeed` once and approve.
2. Deploy → New deployment → Web app → Execute as **Me**, Who has access **Anyone** → copy the `/exec` URL.
3. Paste that URL into `config.js`, commit.
4. In Vercel: Add New → Project → import this repo → Framework preset **Other** → Deploy. Name the project `health-dashboard`.

The feed returns summary totals only (no partner-level rows) and is cached for 5 minutes. The page refreshes every 5 minutes.
