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
