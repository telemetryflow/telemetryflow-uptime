<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg">
    <img src="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg" alt="TelemetryFlow Uptime" width="80%">
  </picture>

  <h3>TelemetryFlow Uptime — Backend</h3>
</div>

---

# TelemetryFlow Uptime — Backend

[![Version](https://img.shields.io/badge/Version-2.6.0-orange.svg)](CHANGELOG.md)
[![NestJS](https://img.shields.io/badge/NestJS-11.x-E0234E?logo=nestjs)](https://nestjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9+-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![ClickHouse](https://img.shields.io/badge/ClickHouse-26.x-FFCC00?logo=clickhouse)](https://clickhouse.com/)
[![Valkey](https://img.shields.io/badge/Valkey-9-2A6FDB?logo=valkey)](https://valkey.io/)
[![Architecture](https://img.shields.io/badge/Architecture-DDD%2FCQRS-blueviolet)](src/modules/iam/)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)

The backend service for **TelemetryFlow Uptime** — a NestJS 11 monolith built with
**Domain-Driven Design** and **CQRS**, backing an uptime-monitoring and public
status-page product with a 5-tier RBAC IAM service and multi-tenant workspaces.

> **No OTLP ingestion.** TelemetryFlow Uptime does **not** accept OpenTelemetry
> metrics/logs/traces — there is no collector, agent, tracing backend or gRPC
> ingest port. Monitors actively **probe** your endpoints and record the results.
> The backend uses the OpenTelemetry SDK only for its **own** self-telemetry.

## 📋 Overview

- **Uptime monitoring** — scheduled HTTP/TCP/… checks with latency, SSL-expiry and
  availability tracking, results persisted to ClickHouse.
- **Public status pages** — components, incidents and uptime history rendered for
  external visitors.
- **Alerting & notifications** — rule-based alerting with multi-channel delivery.
- **IAM / tenancy / audit** — 5-tier RBAC, organizations/workspaces isolation, and an
  immutable audit trail.
- **AI assistant (BYOLLM)** — "Ask TFO-Assistant" over your own LLM provider keys.

## 🏗️ Architecture

### DDD / CQRS modules

The backend is a single NestJS monolith organised into **8 DDD modules**. Each module
is self-contained with the four standard layers:

```
backend/src/modules/
├── auth/            # Authentication, sessions, MFA, SSO
├── iam/             # Users, roles, permissions (5-tier RBAC)
├── tenancy/         # Organizations & workspaces (multi-tenant isolation)
├── audit/           # Immutable audit logging (ClickHouse)
├── monitoring/      # Uptime checks + status pages
├── alerting/        # Alert rules & evaluation
├── notification/    # Multi-channel notification delivery + templates
└── llm/             # Ask TFO-Assistant (bring-your-own-LLM)
```

Each module:

- `domain/` — aggregates, entities, value objects, domain events (no framework deps)
- `application/` — commands, queries, handlers (CQRS)
- `infrastructure/` — TypeORM/ClickHouse persistence, messaging, external services
- `presentation/` — controllers, DTOs (`class-validator`), guards

> See the per-module deep-dives in **[../docs/modules/](../docs/modules/)** and the
> full architecture in **[../docs/architecture/overview.md](../docs/architecture/overview.md)**.

### Technology stack

- **Framework**: NestJS 11 · **Language**: TypeScript 5.9+
- **Databases**:
  - **PostgreSQL 18** — relational state (IAM, tenancy, monitors, status pages, alert rules)
  - **ClickHouse 26.x** — high-volume time-series (uptime check results, audit logs, LLM usage)
  - **Valkey 9 / Redis 8** — caching, sessions, and the BullMQ queue (Redis-compatible)
- **Queue**: BullMQ (dedicated `noeviction` instance) — scheduling checks, evaluating
  alerts, delivering notifications, generating reports, and processing domain events
- **Self-telemetry**: OpenTelemetry SDK (the service instruments itself only)

## 🚀 Quick Start

> The canonical first-run lives in **[../docs/getting-started/installation.md](../docs/getting-started/installation.md)**.
> Commands below are run from the **repository root** (a pnpm + Turborepo monorepo).

### Prerequisites

- Node.js **≥ 22.23.4** (`<23`) or **≥ 24.22.1**
- pnpm **10+**
- Docker & Docker Compose
- PostgreSQL 18 · ClickHouse 26.x · Redis 8 / Valkey 9 (provided by the Compose `core` profile)

### Install & run

```bash
# From the repository root
pnpm install

# Start infrastructure (PostgreSQL, ClickHouse, Redis, Valkey)
docker compose --profile core up -d postgres clickhouse redis valkey queue-valkey

# Generate local secrets (fail-closed — no insecure defaults)
pnpm generate:secrets

# Run migrations (PostgreSQL + ClickHouse) then seed
pnpm db:migrate
pnpm db:seed

# Start the dev servers (backend + frontend via Turborepo)
pnpm dev
# Backend only:
pnpm dev:backend
```

| Surface     | URL                              |
| ----------- | -------------------------------- |
| Backend API | <http://localhost:3000/api/v2>   |
| Swagger UI  | <http://localhost:3000/api>      |
| Health      | <http://localhost:3000/health>   |

### Build

```bash
pnpm build:backend     # turbo build for @telemetryflow/backend
# output in backend/dist/ ; run with: node backend/dist/main
```

### Test

```bash
pnpm test              # unit (Jest)
pnpm test:cov          # with coverage
pnpm test:e2e          # end-to-end
pnpm test:bdd          # Newman/Postman BDD collections (docs/postman/)
```

## 🔧 Configuration

Configuration is 100% environment-driven and **fail-closed** — required secrets have
no insecure defaults. Copy `.env.example`, then `pnpm generate:secrets`.

```env
# App
PORT=3000
NODE_ENV=development
API_PREFIX=/api/v2

# PostgreSQL
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=telemetryflow_uptime_db

# ClickHouse
CLICKHOUSE_HOST=localhost
CLICKHOUSE_PORT=8123
CLICKHOUSE_DB=telemetryflow_uptime

# Cache / queue (Valkey default, Redis-compatible)
VALKEY_HOST=localhost
VALKEY_PORT=6379

# Auth
JWT_SECRET=<generated>
JWT_EXPIRES_IN=7d
```

> Full reference — every variable grouped by area, with defaults and secret rules —
> in **[../docs/getting-started/configuration.md](../docs/getting-started/configuration.md)**.

## 📊 API

All platform endpoints are served under the `/api/v2` global prefix.

```http
# Health
GET  /health

# Authentication
POST /api/v2/auth/login
POST /api/v2/auth/logout
POST /api/v2/auth/refresh

# Uptime monitoring
GET  /api/v2/monitoring/uptime/monitors
POST /api/v2/monitoring/uptime/monitors

# Status pages
GET  /api/v2/monitoring/status-pages
```

- **Swagger UI**: `http://localhost:3000/api` · **OpenAPI JSON**: `http://localhost:3000/api-json`
- Full reference: **[../docs/api-reference/README.md](../docs/api-reference/README.md)**
- Importable collections: **[../docs/postman/](../docs/postman/)**

## 🗄️ Data model

- **PostgreSQL** — users, organizations, workspaces, API keys, roles & permissions,
  monitors, status pages, alert rules, notification channels & templates.
- **ClickHouse** — `uptime_checks` (results), `audit_logs` (immutable trail), and LLM
  usage analytics.

> ERD + table details: **[../docs/architecture/database-schema.md](../docs/architecture/database-schema.md)**.
> ClickHouse time columns are `DateTime64(3)` — always use `parseDateTime64BestEffort`
> for ISO-8601 params and `now64(3)` in time-window filters (see `CLAUDE.md`).

## 🗃️ Migrations & seeds

The dual-database migration/seed runners live under `src/database/`:

```bash
pnpm db:migrate:postgres          # PostgreSQL only
pnpm db:migrate:clickhouse        # ClickHouse only
pnpm db:migrate:postgres:show     # list pending
pnpm db:migrate:postgres:revert   # revert last (use with caution)
pnpm db:seed                      # seed PostgreSQL + ClickHouse
```

- Migration index files **must** export named arrays to be discovered by the runners.
- ClickHouse DDL **must** use the `${database}.` prefix.

## 🔐 Security

- JWT-based authentication (Argon2 password hashing) with MFA and SSO support
- **5-tier RBAC** (`@RequirePermissions` + `JwtAuthGuard` + `PermissionsGuard`)
- Multi-tenant isolation — every query scoped to `organization_id` / `workspace_id`
- Input validation with `class-validator` DTOs at every boundary
- SSRF allow-listing on outbound probes/webhooks; URL-scheme validation
- Helmet, CORS and rate limiting; secrets never logged or shipped to the client

> Full posture: **[../docs/security/README.md](../docs/security/README.md)**.

## 🧪 Testing

- **Unit** (`{Subject}.spec.ts`) — domain logic, Arrange-Act-Assert
- **Integration** (`{Subject}.integration.spec.ts`) — handlers + TypeORM
- **E2E** (`{Controller}.e2e.spec.ts`) — Supertest against the full HTTP app
- **BDD** — Newman/Postman collections (`docs/postman/`)

Coverage targets: **90% overall, 95% domain layer**.

## 📚 Documentation

- **[Documentation Home](../docs/README.md)** — the organised docs index
- [Architecture](../docs/architecture/overview.md) · [Database Schema](../docs/architecture/database-schema.md)
- [Modules](../docs/modules/) · [API Reference](../docs/api-reference/README.md) · [Security](../docs/security/README.md)
- [Operations Runbook](../docs/operations/runbook.md) · [CHANGELOG](CHANGELOG.md)

## 🤝 Contributing

1. Branch from `main`
2. Follow the DDD/CQRS patterns in each module (`domain` has no framework deps)
3. Add tests for new functionality (meet the coverage gate)
4. Ensure `pnpm build` + `pnpm lint` + `pnpm test` pass with zero errors
5. Update the matching page under `../docs/` as part of the change
6. Open a pull request

See **[../CONTRIBUTING.md](../CONTRIBUTING.md)**.

## 📄 License

Apache-2.0 — see [../LICENSE](../LICENSE).

---

<div align="center"><sub>TelemetryFlow Uptime v2.6.0 · © 2024–2026 Telemetri Data Indonesia · Apache-2.0</sub></div>
