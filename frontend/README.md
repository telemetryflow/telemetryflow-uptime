<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg">
    <img src="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg" alt="TelemetryFlow Uptime" width="80%">
  </picture>

  <h3>TelemetryFlow Uptime — Frontend</h3>
</div>

---

# TelemetryFlow Uptime — Frontend

[![Version](https://img.shields.io/badge/Version-2.6.0-orange.svg)](../CHANGELOG.md)
[![Vue 3](https://img.shields.io/badge/Vue%203-3.5-4FC08D?logo=vuedotjs)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Pinia](https://img.shields.io/badge/Pinia-3-FFD859?logo=vuedotjs)](https://pinia.vuejs.org/)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

The web client for **TelemetryFlow Uptime** (`@telemetryflow/uptime-viz`) — a Vue 3
single-page app for uptime monitoring, public status-page administration, alerting,
the AI assistant, and the 5-tier RBAC IAM surfaces. It talks to the backend over
`/api/v2`.

## 🧱 Tech stack

- **Framework**: Vue 3.5 (`<script setup lang="ts">`, Composition API)
- **Build**: Vite 6 + UnoCSS, with auto-imports and Naive UI component resolution
- **Language**: TypeScript 5.7
- **State**: Pinia 3 (setup stores) · **Routing**: Vue Router 4 (lazy routes)
- **UI**: Naive UI 2.43 wrapped by the in-house **TFO** design-system components (`Tfo*`)
- **Charts**: ECharts 5.6 (via the `TfoChart` family) · **Utils**: VueUse 12
- **i18n**: vue-i18n 11 — **10 locales**: `en` (default), `en-GB`, `id`, `ar` (RTL),
  `ko`, `ja`, `zh`, `zh-TW`, `de`, `ru`

## 🚀 Quick Start

> Run from the **repository root** unless noted — it is a pnpm + Turborepo monorepo.
> Prerequisites: Node.js ≥ 22.23.4 (`<23`) or ≥ 24.22.1, pnpm 10+.

```bash
# From the repository root
pnpm install

# Start the frontend dev server (Vite)
pnpm dev:frontend
# …or the whole stack (backend + frontend)
pnpm dev
```

The dev server runs on **<http://localhost:3100>** and proxies:

| Path    | Proxied to                        |
| ------- | --------------------------------- |
| `/api`  | backend `http://localhost:3000`   |
| `/ws`   | `ws://localhost:4319`             |

### Mock mode (no backend required)

```bash
# From frontend/ — serve fully-mocked data (TELEMETRYFLOW_USE_MOCK=true)
pnpm --filter @telemetryflow/uptime-viz dev:mock
```

Mock mode is driven by `TELEMETRYFLOW_USE_MOCK`; mock data mirrors the backend seed
catalogs so the UI renders without a live API.

## 🛠️ Scripts

```bash
pnpm --filter @telemetryflow/uptime-viz <script>
```

| Script       | Purpose                                             |
| ------------ | --------------------------------------------------- |
| `dev`        | Vite dev server (development mode)                  |
| `dev:mock`   | Dev server with fully-mocked API data               |
| `build`      | Type-check (`vue-tsc`) + production bundle          |
| `build:prod` | Production build (explicit prod mode)               |
| `preview`    | Preview the built bundle locally                    |
| `type-check` | `vue-tsc --noEmit` (SFC + TS type check)            |
| `lint`       | ESLint (`eslint-plugin-vue`)                        |
| `test`       | Unit tests (Vitest)                                 |
| `test:e2e`   | End-to-end tests (Playwright)                       |

> Build runs the **type-check**; `vite build` alone skips it, so always build (or run
> `type-check`) before trusting a green bundle.

## 🗂️ Project structure

```
frontend/src/
├── views/            # Pages (thin orchestrators + section components)
├── platform/         # TFO design system — components, styles, i18n
│   ├── components/    # Tfo* components (cards, tables, charts, filters, …)
│   ├── styles/        # SCSS (no <style> blocks inside .vue files)
│   └── i18n/locales/  # 10 locale bundles
├── composables/      # useXxx reusable logic
├── stores/           # Pinia stores
├── constants/        # Graph / stat-panel / datatable registries
├── api/              # Endpoint constants + mock data + config.useMock branching
└── types/            # Shared TypeScript types
```

## 🎨 Conventions

- **Everything visual is a `Tfo*` component** — no raw Naive UI in views where a TFO
  equivalent exists, and **no `<style>` blocks inside `.vue` files** (styling lives in
  `platform/styles/**`).
- **Fully i18n** — every user-facing string flows through `t()`, with a matching key in
  all 10 locales.
- **Pages are decomposed** — a thin `index.vue` orchestrator + a `useXxxData` composable
  + self-contained section components; a stat-panel row is the mandatory first block.

> Full details — routing, stores, the API client layer, component and chart standards —
> in **[../docs/architecture/frontend.md](../docs/architecture/frontend.md)**.

## 📚 Documentation

- **[Documentation Home](../docs/README.md)**
- [Architecture](../docs/architecture/overview.md) · [Frontend Guide](../docs/architecture/frontend.md)
- [UI Testing (screenshots)](../docs/operations/ui-testing.md) · [API Reference](../docs/api-reference/README.md)
- [CHANGELOG](../CHANGELOG.md) · [CONTRIBUTING](../CONTRIBUTING.md)

## 📄 License

Apache-2.0 — see [../LICENSE](../LICENSE).

---

<div align="center"><sub>TelemetryFlow Uptime v2.6.0 · © 2024–2026 Telemetri Data Indonesia · Apache-2.0</sub></div>
