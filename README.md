# ShadowSpark Grounded RevOps & Eval Gate

Standalone Vite + React 18 console (AI Studio style scaffold) for the read-only Grounded RevOps & 1–5 Eval Gate, plus the 5-niche Revenue Concierge sandbox.

## Run locally

```bash
npm install
export GEMINI_API_KEY="your-gemini-api-key"   # optional; deterministic guardrails work without it
npm run dev
```

For a production-style local run:

```bash
npm run build
npm start   # serves dist/ + Gemini API proxy on http://localhost:3000
```

```bash
npm run lint   # tsc --noEmit
npm run build  # production build to dist/
```

## Architecture

- `server.mjs` — tiny dependency-free Node server: serves `dist/`, SPA fallback, health endpoint `/api/health`.
- `server/gemini.mjs` — server-side Gemini proxy (`/api/gemini/audit`, `/api/gemini/concierge`) with retry/backoff, per-IP rate limiting, request-size caps, and server-enforced deterministic guardrails. The API key never ships to the browser bundle.
- `shared/niches.mjs` — single source of truth for the 5 concierge niches, shared by the browser and server.
- `vite.config.ts` — mounts the same API handler as dev middleware so `npm run dev` works with `/api/*`.
- `railway.toml` — Railway build/start/healthcheck config.

### Environment

- `GEMINI_API_KEY` (or `API_KEY`) — server-side only. Without it, Gemini actions return a clear `503` message while deterministic guardrails and the eval pipeline keep working.
- `GEMINI_MODEL` — optional model override (default `gemini-3.5-flash-lite`; `gemini-2.5-flash` is no longer available to new API users).
- `PORT` — server port (default `3000`; Railway injects it automatically).

## Guardrails

- Read-only contract unchanged: `mode: "READ_ONLY_DELTA_EXPORT"`, `hub_mutation_permitted: false`, `auto_apply: false`, no external write calls.
- `lo2` maps strictly to `Morontowonderz/lodgist-app#2`; `Morontowonderz/lodgist#132` hard-fails.
- Missing Drive/Gmail evidence yields `UNVERIFIED_EXTERNAL_ABSENCE` and never marks internal review tasks incomplete.
- `lo2` and `web3` stay unconditionally behind `MANUAL_APPROVAL_REQUIRED`.

## Signed audit lead inbox

The production Node server accepts POST /api/leads. Leave forwarding disabled until the owner approves the database, retention policy and recipients. No lead is sent to Gemini or exposed through a listing API.

1. In an isolated PostgreSQL database, apply server/leads.sql as the owner. Give the receiver a dedicated role with schema usage, INSERT and SELECT(event_id) only. Use a verified TLS connection for LEAD_DATABASE_URL.
2. Set SHADOWSPARK_LEAD_WEBHOOK_SECRET on both servers through their secret stores. Use at least 32 random bytes encoded as hex. Never put the key in the URL or Vite variables.
3. Run node --test server/leads.test.mjs. Test with a synthetic submission on staging before setting the website's SHADOWSPARK_LEAD_WEBHOOK_URL to the reviewed HTTPS endpoint. Disable by removing the sender URL.
4. Sign exact JSON bytes with HMAC-SHA256 in X-ShadowSpark-Signature as lowercase hex. The signed submittedAt timestamp must be within five minutes. The maximum body is 8192 bytes. Only 204 acknowledges persistence. Retries must reuse the original bytes for deduplication. Re-created events count as separate submissions.
5. The website keeps its own database save path. There is no background retry or operator inbox UI in this change.
