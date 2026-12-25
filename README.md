# Price Sniper HU / ÁrVadász

Working prototype for Hungary price comparison: trilingual Arabic/English/Hungarian search, price-first results, recommendation card first, every store price, online breakdown, honest "No verified price found" when no verified source exists.

## Folders
- `price-sniper-hu/` — frontend (static HTML/CSS/JS PWA, GVH Árfigyelő snapshot 2026-12-25)
- `price-sniper-hu-backend/` — optional Cloudflare Workers free-tier deploy pack (KV cache, daily GVH cron, server-side SerpApi adapter). Not deployed; no account created.
- `price-sniper-hu-android/` — Tauri 2 Android scaffold

## Run locally
Frontend: `python3 -m http.server 8080 --directory price-sniper-hu`
Backend checks: `cd price-sniper-hu-backend && npm test && npm run check`

## Deploy (manual, after approval)
Frontend temporary: `npx --yes wrangler@4.102.0 deploy --temporary --name price-sniper-hu --compatibility-date 2026-12-25 --assets price-sniper-hu`
Backend: `cd price-sniper-hu-backend && npx wrangler deploy` (requires Wael's Cloudflare account, KV binding, secrets set in dashboard — never committed)

## Secrets
Never commit tokens, API keys, `.env`, or Cloudflare claim URLs. Environment variable names only: `SERPAPI_KEY`, `GVH_FEED_URL`, `INGEST_SECRET`, `ALLOWED_ORIGIN`, KV binding `PRICE_CACHE`.
