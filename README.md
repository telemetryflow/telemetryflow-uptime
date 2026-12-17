<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg">
    <img src="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg" alt="TelemetryFlow Uptime" width="80%">
  </picture>

  <h3>TelemetryFlow Uptime — AI-Powered Uptime Monitoring & Status Page Platform</h3>

[![Version](https://img.shields.io/badge/Version-2.6.0-orange.svg)](CHANGELOG.md)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![NestJS](https://img.shields.io/badge/NestJS-11.x-E0234E?logo=nestjs)](https://nestjs.com/)
[![Vue 3](https://img.shields.io/badge/Vue%203-3.x-4FC08D?logo=vuedotjs)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9+-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![ClickHouse](https://img.shields.io/badge/ClickHouse-26.x-FFCC00?logo=clickhouse)](https://clickhouse.com/)
[![Redis](https://img.shields.io/badge/Redis-8-DC382D?logo=redis)](https://redis.io/)
[![Valkey](https://img.shields.io/badge/Valkey-9-2A6FDB?logo=valkey)](https://valkey.io/)
[![DDD](https://img.shields.io/badge/Architecture-DDD%2FCQRS-blueviolet)](backend/src/modules/iam/)
[![RBAC](https://img.shields.io/badge/Security-5--Tier%20RBAC-red)](README.md#5-tier-rbac-system)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=flat&logo=docker)](https://hub.docker.com/r/telemetryflow/telemetryflow-uptime)

</div>

---

## Overview

**TelemetryFlow Uptime** is a full-stack, production-ready platform for **uptime
monitoring** and **public status pages**, backed by a 5-tier RBAC IAM service and
multi-tenant workspace management. It is a focused extraction of the TelemetryFlow
Platform — trimmed to exactly the modules an uptime/status-page product needs.

It pairs **PostgreSQL** (relational state: IAM, tenancy, monitors, status pages,
alert rules) with **ClickHouse** (high-volume time-series: uptime check results,
audit logs, LLM usage analytics), and uses **Valkey/Redis** for caching and
**BullMQ** (dedicated noeviction queue) for scheduling checks, alerts and
notifications.

> TelemetryFlow Uptime does **not** ingest OTLP telemetry. There is no collector,
> agent, tracing backend or gRPC ingest port — monitors actively probe your
> endpoints and record results.

## Screenshots

A quick look at the running app — sign-in, the uptime dashboard, the status-page
admin, and the public status page. Each thumbnail links to the full-page capture.
See **[docs/operations/ui-testing.md](docs/operations/ui-testing.md)** for the complete walkthrough — panel
shown **and** hidden — and how these were captured.

<table>
  <tr>
    <td align="center" width="50%">
      <a href="docs/screenshots/panel-expanded/01-login.png"><img src="docs/screenshots/thumbs/01-login.png" width="430" alt="Login"></a>
      <br /><sub><b>Login</b> — 5-tier RBAC · MFA · SSO-ready</sub>
    </td>
    <td align="center" width="50%">
      <a href="docs/screenshots/panel-expanded/02-uptime.png"><img src="docs/screenshots/thumbs/02-uptime.png" width="430" alt="Uptime Monitoring"></a>
      <br /><sub><b>Uptime Monitoring</b> — monitors, SSL, latency &amp; availability</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="docs/screenshots/panel-expanded/03-status-page.png"><img src="docs/screenshots/thumbs/03-status-page.png" width="430" alt="Status Pages"></a>
      <br /><sub><b>Status Pages</b> — manage branded public pages</sub>
    </td>
    <td align="center" width="50%">
      <a href="docs/screenshots/panel-expanded/04-status-page-public.png"><img src="docs/screenshots/thumbs/04-status-page-public.png" width="430" alt="Public Status Page"></a>
      <br /><sub><b>Public Status Page</b> (<code>/status/:slug</code>) — live uptime bars</sub>
    </td>
  </tr>
</table>

> Thumbnails are the same size (equal height) and link to the full-page image.
> Captured in the built-in demo-data mode — representative sample data, shipping layout.

## Features

- **Uptime Monitoring** — active HTTP/port checks with per-monitor history,
  uptime %, latency and incident timelines; results stored in ClickHouse.
- **Status Pages** — branded public status pages (`/status/:slug`) with
  subscriber-facing incident/maintenance communication and reCAPTCHA-protected
  subscribe.
- **Alerting** — condition-based alert rules and reusable rule templates scoped to
  uptime & status-page signals, with SVG alert snapshots delivered to channels.
- **Notifications** — notification channels (email/Slack/PagerDuty/webhook) and
  per-recipient notification settings; channel credentials encrypted at rest.
- **AI-Assistant (BYOLLM)** — "Ask TFO-Assistant" chat and AI-Agents backed by your
  own LLM providers; per-org provider API keys are encrypted at rest.
- **Identity & Access** — 5-tier RBAC IAM (users, roles, permissions, groups),
  multi-tenant Tenancy (organizations / regions / tenants / workspaces), Audit
  Logs, Accounts, and first-run Settings (Setup).
- **Secure by default** — fail-closed secrets (no weak built-in passwords),
  JWT + session auth, MFA, zero-trust default-deny route guard, strict CORS/CSP.

## Tech Stack

| Layer     | Technology                                               |
| --------- | -------------------------------------------------------- |
| Frontend  | Vue 3, Vite, TypeScript, UnoCSS, ECharts                 |
| Backend   | NestJS 11, TypeScript, DDD + CQRS                        |
| Relational| PostgreSQL 18 (TypeORM)                                  |
| Analytics | ClickHouse 26.x (uptime checks, audit logs, LLM usage)   |
| Cache     | Valkey 9 (L2) / Redis 8 (session)                        |
| Queue     | BullMQ on a dedicated noeviction Valkey                  |
| Runtime   | Node.js 24, Docker, Nginx (frontend)                     |

## Architecture

```mermaid
flowchart TB
    FE["Frontend — Vue 3 SPA (Nginx)"] -->|"/api/v2"| BE

    subgraph BE["Backend — NestJS (DDD / CQRS)"]
        direction TB
        M1["auth · iam · tenancy · audit"]
        M2["uptime · status-page · alerting"]
        M3["notification · llm (BYOLLM)"]
    end

    BE --> PG[("PostgreSQL<br/>IAM / relational state")]
    BE --> CH[("ClickHouse<br/>uptime_checks · audit_logs · llm_usage")]
    BE --> VK[("Valkey<br/>L2 cache")]
    BE --> QV[("queue-valkey<br/>BullMQ (noeviction)")]
```

The backend is a single NestJS monolith organized by DDD modules
(`domain` / `application` / `infrastructure` / `presentation`). See
[docs/architecture/overview.md](docs/architecture/overview.md).

## Quick Start

### Prerequisites

- Docker + Docker Compose
- Node.js 24 and pnpm 10 (for local development)

### 1. Generate secrets

```bash
# Append generated secrets to your local .env (gitignored)
cp .env.example .env
node scripts/generate-secrets.js --env >> .env
# Then edit .env: set SEED_DEFAULT_PASSWORD and review hosts/ports
```

### 2. Start the stack (Docker)

```bash
# Full application stack: postgres, clickhouse, redis, valkey, queue-valkey, backend, frontend
docker compose --profile core up -d

# Optional management UI (Portainer)
docker compose --profile core --profile tools up -d
```

- Frontend (Uptime): <http://localhost:8080>
- Backend API: <http://localhost:3000/api/v2>
- Swagger: <http://localhost:3000/api>

The frontend opens on the **Uptime** page by default; Status Pages, Alerts, AI and
the Core admin surfaces are reachable from the navigation.

### 3. Local development

```bash
pnpm install
make dev            # backend + frontend dev servers
# or individually:
make dev-backend
make dev-frontend
```

### Database setup

```bash
make db-migrate     # PostgreSQL + ClickHouse migrations
make db-seed        # seed IAM, tenancy and catalog data
# SEED_DEFAULT_PASSWORD must be set (>=12 chars) or the default-users seed is skipped
```

## Project Structure

```
telemetryflow-uptime-v2.6.0/
├── backend/                 # NestJS API (DDD/CQRS)
│   └── src/modules/
│       ├── auth/            # authentication, MFA, sessions
│       ├── iam/             # users, roles, permissions, groups (5-tier RBAC)
│       ├── tenancy/         # organizations, regions, tenants, workspaces
│       ├── audit/           # audit logs
│       ├── monitoring/
│       │   ├── uptime/      # uptime monitors + check results
│       │   └── status-page/ # public status pages
│       ├── alerting/        # alert rules + rule templates
│       ├── notification/    # channels + notification settings
│       └── llm/             # BYOLLM providers + Ask-TFO-Assistant
├── frontend/                # Vue 3 SPA (default route: Uptime)
├── config/                  # nginx, postgresql, clickhouse configs
├── scripts/                 # generate-secrets, db-* helpers
├── docs/                    # architecture, API, schema, module guides
├── docker-compose.yml       # core + tools profiles
├── Dockerfile.backend
└── Dockerfile.frontend
```

## 5-Tier RBAC System

| Tier | Role                | Scope             | Access                         |
| ---- | ------------------- | ----------------- | ------------------------------ |
| 1    | Super Administrator | Global            | All organizations, all perms   |
| 2    | Administrator       | Organization      | Full CRUD within the org       |
| 3    | Developer           | Organization      | Create/Read/Update (no delete) |
| 4    | Viewer              | Organization      | Read-only                      |
| 5    | Demo                | Demo org only     | Developer access, isolated     |

### Default Users

The seed creates one user per tier (`superadmin`, `administrator`, `developer`,
`viewer`, `demo` `@telemetryflow.id`). All of them share the password set in
**`SEED_DEFAULT_PASSWORD`** — there are no hardcoded default passwords. Set a strong
value (≥12 chars) in `.env` before seeding and rotate it per environment.

## API

Swagger UI: `http://localhost:3000/api` · Base path: `/api/v2`

| Area           | Endpoints                                                           |
| -------------- | ------------------------------------------------------------------- |
| Auth           | `auth/login`, `auth/refresh`, `auth/logout`, `auth/me`, `auth/{email,mfa,password}/*` |
| IAM            | `users`, `roles`, `permissions`, `iam/{groups,regions,tenants,workspaces}` |
| Tenancy        | `tenancy/{organizations,regions,tenants,workspaces}`                |
| Audit          | `audit`                                                             |
| Uptime         | `uptime/monitors`                                                   |
| Status Pages   | `status-pages`, `public/status` (public, unauthenticated)           |
| Alerts         | `alert-rules`, `alert-instances`                                    |
| Notifications  | `notification-channels`, `notifications`                            |
| AI-Assistant   | `llm/chat` (incl. `chat/conversations`), `llm/insights`, `llm/providers` |
| System         | `health`, `metrics`, `version`, `admin/queues`                      |

## Documentation

📚 **Start at the [Documentation Wiki](docs/README.md)** — the organized home with
navigation, a system diagram and a map of every guide.

**Getting started & operations**

- [Getting Started](docs/getting-started/installation.md) · [Configuration](docs/getting-started/configuration.md)
- [Docker Setup](docs/getting-started/docker-setup.md) · [Operations Runbook](docs/operations/runbook.md)
- [Troubleshooting & FAQ](docs/operations/troubleshooting.md) · [Glossary](docs/reference/glossary.md)

**Architecture & modules**

- [Architecture](docs/architecture/overview.md) · [Modules Overview](docs/modules/README.md) · [Database Schema](docs/architecture/database-schema.md)
- [Uptime Module](docs/modules/uptime-monitoring.md) · [Status Page Module](docs/modules/status-pages.md) · [Uptime Alerting](docs/modules/alerting.md)

**API, frontend & security**

- [API Reference](docs/api-reference/README.md) · [Frontend Guide](docs/architecture/frontend.md) · [UI Testing (screenshots)](docs/operations/ui-testing.md)
- [Security Architecture](docs/security/README.md) · [Email Templates](docs/modules/email-templates.md)

## Security

- Secrets are **fail-closed** and env-only — no weak built-in defaults. Generate
  with `node scripts/generate-secrets.js`.
- `.env` is gitignored; only `.env.example` (placeholders) is committed. Never
  commit real credentials.
- JWT + session auth, MFA, keyed-HMAC API-key hashing, zero-trust default-deny
  route guard, strict CORS and a production CSP.
- See [docs/security/README.md](docs/security/README.md) and
  [SECURITY.md](SECURITY.md).

## Known Limitations

- Chart "Run query" bars and monitor **groups** (`uptime/groups`) are mock-backed
  only in this release.
- SSO login buttons exist but are inert (hidden by default flags); the SSO backend
  is not part of the Uptime scope.

## License

Apache-2.0 — see [LICENSE](LICENSE). © 2024–2026 Telemetri Data Indonesia.
