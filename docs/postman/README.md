# TFO Uptime — Postman Collections (Uptime & Status Pages)

Postman collections for the **Uptime** and **Status Pages** API surfaces, each
with **positive and negative BDD scenarios** (Postman/Chai `pm.expect`).

- [`collections/TFO-uptime.postman_collection.json`](./collections/TFO-uptime.postman_collection.json)
  — monitors, checks, uptime queries.
- [`collections/TFO-status-pages.postman_collection.json`](./collections/TFO-status-pages.postman_collection.json)
  — status pages, public status, subscriptions.
- [`environments/`](./environments) — separate environment files
  `TFO-Uptime.Local`, `.Staging`, `.Production` `.postman_environment.json`
  (`baseUrl`, `email`, `password`, `accessToken`, `apiKey` — fill in your own creds;
  all ship with **placeholder** creds).

Each collection opens with a **TelemetryFlow banner** (in its description) carrying
the module, operation counts, and vendor/licence/support — mirroring the TFO-Agent
startup banner.

> These two collections are the Uptime/Status-Page slice of the TFO Platform API,
> mirrored here from `telemetryflow-platform-monolith/docs/postman`. They share the
> same codebase origin as the Uptime backend. If the Uptime API diverges,
> regenerate from the Uptime backend with the platform's
> `generate-openapi.ts` + `generate-postman.py` scripts.

## Collection layout

```
TFO-<module>.postman_collection.json
├─ 00 — Login (sets {{accessToken}})     ← run first; POST /api/v2/auth/login
├─ <resource folders>                     ← positive scenarios, one request per operation
│    └─ METHOD <op> — <summary>            (BDD: 2xx, response time, JSON shape, id capture)
└─ Negative Scenarios (BDD)
     ├─ 401 — <endpoint> without auth      (expects 401/403)
     ├─ 404 — <endpoint> with unknown id   (expects 404/400)
     └─ 400 — <endpoint> with empty body   (expects 400/422)
```

Auth is collection-level **Bearer** `{{accessToken}}`; v2 endpoints are prefixed
`/{{baseUrl}}/api/v2/...`.

## Quick start

1. Import `TFO-Uptime.postman_environment.json`, select it, set `baseUrl` + creds.
2. Import a collection from `collections/`.
3. Run **`00 — Login`** to populate `{{accessToken}}`, then the folders.

## Newman (CI)

```bash
npm i -g newman
newman run docs/postman/collections/TFO-uptime.postman_collection.json \
  -e docs/postman/environments/TFO-Uptime.Local.postman_environment.json
newman run docs/postman/collections/TFO-status-pages.postman_collection.json \
  -e docs/postman/environments/TFO-Uptime.Local.postman_environment.json
```

## BDD assertions

Tests use Postman's built-in **Chai `pm.expect`** style — the supported
replacement for the legacy `postman-bdd` package — so they run under current
Newman with no extra dependencies.
