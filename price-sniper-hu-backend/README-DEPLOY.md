# Price Sniper HU — Cloudflare Worker deploy pack

This is an optional backend aggregator. The bundled GVH dataset is a **dated snapshot captured 2026-12-25**, not a live feed. The official feed URL is intentionally configurable; no URL is guessed or embedded. Nothing in this repository creates an account, deploys a Worker, claims a project, or contains a claim token. Account creation and deployment are manual, user-controlled actions; this pack does not perform them.

## Cost and limits

Use Cloudflare’s **Free** plan. This pack is intended to cost **$0**; the free tier does not require a payment card and includes up to **100,000 Worker requests/day** (subject to Cloudflare’s current plan terms and limits). Optional third-party services may have separate quotas or terms. Do not add a paid plan or paid add-on for this setup.

A temporary dashboard preview is only for testing and is not a durable production endpoint. A deployed `workers.dev` Worker is the persistent free endpoint, subject to Cloudflare availability and free-tier limits. KV has its own separate free-tier storage, read, write, delete, and list quotas; those limits are independent of the Worker request allowance and can change under Cloudflare’s terms. This backend degrades to the bundled snapshot when KV reads fail, but ingestion/caching persistence is not reliable when KV is unavailable or quota-limited.

## Wael’s setup steps

### Dashboard setup caveat

The dashboard can be used for Worker settings and bindings, but this pack imports a JSON module (`data/gvh-snapshot-2026-12-25.json`). Cloudflare’s dashboard editor/upload flow may not support that module/bundled-data shape, so this README does not claim a reliable tap-only route to upload and deploy the complete pack. If the editor cannot bundle the JSON module, use the Wrangler/local development path; no dashboard-only workaround is included. The numbered steps below describe available paths and how to load the dated snapshot.

1. **Create a free Cloudflare account** in the Cloudflare dashboard. Select the Free plan. This is Wael’s tap only; this pack does not create or claim anything.

2. **Create the Worker draft using one of these paths.**
   - **Dashboard:** you may create a Worker draft and configure supported settings there, but dashboard upload support for this pack’s JSON module is not assumed. If it cannot bundle `data/gvh-snapshot-2026-12-25.json` as imported by `src/worker.js`, use Wrangler; this is not a reliably tap-only complete deployment.
   - **Deploy to Cloudflare button:** if you choose a Cloudflare “Deploy to Cloudflare” flow, review the files and permissions shown by Cloudflare, then tap deploy yourself. No deploy button or claim token is embedded in this repo. Bind KV and configure secrets in the dashboard afterward.
   - **Wrangler:** on Wael’s computer, open a terminal in this folder and run `npx wrangler login`. Follow the browser sign-in prompt. Do not run deploy until the KV placeholder has been replaced in step 3. These commands are instructions only; the pack has not run them.

3. **Create and bind KV.** In **Workers & Pages → KV**, create a namespace named `PRICE_CACHE`. Copy its namespace ID and replace `REPLACE_WITH_YOUR_KV_NAMESPACE_ID` in `wrangler.toml`. In the dashboard, add the KV binding with variable name **`PRICE_CACHE`**. The binding backs both catalog storage and query caching. With Wrangler, deploy after this replacement using `npx wrangler deploy`; that creates the persistent Worker with the KV binding.

4. **Add the Cron Trigger.** In the Worker’s **Settings → Triggers → Cron Triggers**, add `0 4 * * *` (daily at 04:00 UTC). The trigger refreshes data only if `GVH_FEED_URL` is configured. Without a feed URL it logs that refresh is skipped and leaves the catalog unchanged.

5. **Optional: add SerpApi as an encrypted secret.** Only if Wael has independently obtained a key and accepts that service’s terms/quota, add the Worker secret named `SERPAPI_KEY` under **Settings → Variables and Secrets → Add secret**. It is read server-side only, never returned to the frontend. Leave it unset to disable SerpApi. No key is included here.

6. **Set the ingest secret.** Add an encrypted Worker secret named `INGEST_SECRET` under **Settings → Variables and Secrets → Add secret**. Choose a strong value privately and keep it out of source control and browser code. Requests to `/api/ingest` require this value in `x-ingest-secret`.

7. **Load the dated snapshot once, or configure a real feed.** After the Worker is deployed and the secret is set, run this from the backend pack directory. Replace only the placeholder locally; do not paste a real secret into this README or commit it:

   ```sh
   curl -X POST 'https://<YOUR-WORKER-URL>/api/ingest' \
     -H 'Content-Type: application/json' \
     -H 'x-ingest-secret: <YOUR_INGEST_SECRET>' \
     --data-binary @data/gvh-snapshot-2026-12-25.json
   ```

   Successful response includes the count, snapshot date, ingest time, and source. This snapshot is historical and remains dated `2026-12-25`; it is not refreshed by pretending otherwise. Alternatively, set a verified official `GVH_FEED_URL` yourself and wait for the next cron run (or call the protected no-body ingest route). This repository does **not** invent or assert an official feed URL.

8. **Connect the frontend later (not wired in this pack).** The current static frontend does not call a backend yet and does not read an API-base variable; setting a Worker URL or variable does not connect it. When Wael approves wiring, its fetch layer must be changed to call `https://<YOUR-WORKER-URL>` (the deployed `workers.dev` URL). This pack does not edit the static frontend. If restricting CORS, replace `ALLOWED_ORIGIN = "*"` with the exact frontend origin in `wrangler.toml` or the dashboard variable.

9. **Verify the live Worker.** Substitute your own URL:

   ```sh
   curl -i 'https://<YOUR-WORKER-URL>/api/health'
   curl -i 'https://<YOUR-WORKER-URL>/api/search?q=%D8%AD%D9%84%D9%8A%D8%A8&lang=ar'
   ```

   Health reports catalog count, snapshot date, cache statistics, and only a boolean `serpApiConfigured`; it never reveals a key. Search responses include `X-Cache: MISS` or `HIT`.

## API and data notes

- `GET /api/search?q=...&lang=ar|en|hu` searches the local snapshot first and presents every store for the best matching product. It may also show five editable online rule rows, but these are cost assumptions only: item price, tax amount, minimum-order gap, and total remain null until a seller price is supplied. It never copies a local shelf price into an online row. Relevant SerpApi/Google Shopping rows are dated **quoted item-only** prices; unknown shipping is null, total is null, and the listing is never presented as a verified cheapest landed price or recommendation. Search matching requires all recognized query concepts and remaining literal terms.
- `GET /api/product/:ean` returns a dated catalog entry. `GET /api/health` returns status and non-secret diagnostics. `POST /api/ingest` requires `x-ingest-secret` and accepts a JSON array or `{ "products": [...] }`; an empty body requires `GVH_FEED_URL`.
- Daily ingestion does not occur unless Wael provides a verified `GVH_FEED_URL`. The included `data/gvh-snapshot-2026-12-25.json` is a byte-for-byte copy of the frontend seed snapshot; it is not silently modified or represented as live.
- Source metadata distinguishes official GVH snapshot prices, metadata-only Open Food Facts/Open Beauty Facts, marketplaces without a public CORS-open price API, optional server-side SerpApi/Google Shopping, and the offline trilingual dictionary.

## Local checks only

From this folder, run:

```sh
npm test
npm run check
```

No Cloudflare login, account, claim, deployment, payment, API key, or secret is needed for these local checks.
