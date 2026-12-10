# @telemetryflow/rum-web

Browser Real User Monitoring (RUM) SDK for the **TelemetryFlow Uptime**. Auto-instruments
page views, Core Web Vitals, JavaScript errors and resource/HTTP timing, then batches and
beacons them as **OTLP/JSON** to the TFO RUM ingestion edge.

- **Small & dependency-light** — zero runtime dependencies, ~5.5 KB gzipped (IIFE snippet).
- **Framework-agnostic** — vanilla core, optional Vue 3 plugin.
- **Privacy-first** — URL query strings and fragments are scrubbed client-side; an optional
  `mask` hook lets you redact anything else before it leaves the browser.
- **Consent-aware** — `consent: false` collects nothing, drops the queue, and clears the session.

> The `key` is a **public, origin-bound key** minted from a `rum_apps` row
> (`tfo_rum_pk_…`). It is non-secret by design and safe to embed in client bundles.
> Trust is enforced server-side by the origin allowlist + bot denylist + per-app rate limit.

## Install (workspace)

```ts
import { tfoRum } from '@telemetryflow/rum-web';

const rum = tfoRum({
  key: 'tfo_rum_pk_xxxxxxxxxxxx',
  endpoint: 'https://ingest.telemetryflow.id', // POSTs to /v1/rum/traces and /v1/rum/metrics
  sampleRate: 1.0,       // head-sampling 0..1 (default 1)
  app: 'tfo-viz',        // → service.name
  release: '2.6.0',      // → service.version (error attribution)
  debug: false,
});
```

## Script snippet (no build step)

```html
<script src="https://cdn.example.com/tfo-rum.iife.js"
        data-tfo-rum-key="tfo_rum_pk_xxxxxxxxxxxx"
        data-tfo-rum-endpoint="https://ingest.telemetryflow.id"
        data-tfo-rum-sample-rate="1"
        data-tfo-rum-app="marketing-site"
        data-tfo-rum-release="2025.09"></script>
```

The IIFE bundle auto-initializes from the `data-*` attributes and exposes
`window.TfoRum.init(config)` for manual setup.

## Vue 3

```ts
import { createTfoRum } from '@telemetryflow/rum-web/vue';
import router from './router';

app.use(createTfoRum({ key, endpoint }, router)); // route changes → page views
```

## What gets collected

| Signal          | How                                                              | Endpoint          |
| --------------- | --------------------------------------------------------------- | ----------------- |
| Page views      | initial load + History API (`pushState`/`replaceState`/pop)     | `/v1/rum/traces`  |
| Web vitals      | `PerformanceObserver` — LCP, INP, CLS, FCP, TTFB (flushed on hide) | `/v1/rum/metrics` |
| Errors          | `window.onerror` + `unhandledrejection` (fingerprinted server-side) | `/v1/rum/traces`  |
| Resources / HTTP | `fetch` + `XMLHttpRequest` wrap; injects W3C `traceparent` (same-origin) | `/v1/rum/traces`  |

## Auth contract

The public key is sent as the `?tfo_rum=<key>` query parameter (the only channel
`navigator.sendBeacon` supports) and, on `fetch` flushes, additionally as the
`X-TFO-RUM-Key` header — matching `RumIngestionAuthGuard`.

## Transport

- Batches up to **64 events / 5 s** (configurable), eager-flushes when full.
- `fetch` with `keepalive` for interval flushes, jittered retry on 5xx / network error.
- `navigator.sendBeacon` on `visibilitychange: hidden` / `pagehide` so the last batch
  survives unload.

## Runtime API

```ts
rum.trackView('/checkout');   // manual SPA view
rum.trackError(new Error()); // manual error
rum.setUser('anon-123');     // anonymized user ref
rum.setConsent(false);       // hard off: drop queue + clear session
rum.flush();                 // flush now
rum.getSessionId();          // current session id or null
rum.shutdown();              // remove all listeners/observers
```

## Config

| Option            | Default | Notes                                              |
| ----------------- | ------- | -------------------------------------------------- |
| `key`             | —       | **required** public RUM key                        |
| `endpoint`        | —       | **required** ingestion base URL                    |
| `sampleRate`      | `1`     | head-sampling, decided once per session            |
| `app` / `release` | `web` / `''` | `service.name` / `service.version`            |
| `batchSize`       | `64`    | events per batch                                   |
| `flushIntervalMs` | `5000`  | flush cadence                                      |
| `consent`         | `true`  | `false` = collect nothing                          |
| `debug` / `silent`| `false` | debug logs are off by default (no `console.log`)   |
| `mask(ctx)`       | —       | rewrite `{ urlPath, urlHost?, message? }` per event |
| `instrument.*`    | all on  | toggle `pageViews`/`webVitals`/`errors`/`resources`/`traceContext` |

## Build & test

```bash
node build.mjs          # ESM + CJS + minified IIFE (esbuild)
node build.mjs --types  # .d.ts declarations (tsc)
pnpm typecheck          # tsc --noEmit
pnpm test               # vitest (requires workspace install)
```

A local demo lives at [`examples/demo.html`](./examples/demo.html).
