<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg">
    <img src="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg" alt="TelemetryFlow Uptime" width="70%">
  </picture>

  <h2>TelemetryFlow Uptime — Documentation</h2>
  <p><em>AI-Powered Uptime Monitoring &amp; Status Page Platform · v2.6.0</em></p>

[![Version](https://img.shields.io/badge/Version-2.6.0-orange.svg)](../CHANGELOG.md)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](../LICENSE)
[![Docs](https://img.shields.io/badge/docs-wiki-success.svg)](./README.md)

</div>

---

Welcome to the **TelemetryFlow Uptime** documentation. The docs are organised into
an enterprise information architecture — one folder per concern, each with its own
index — so you can jump straight to what you need, from first install to deep
module internals.

> **TelemetryFlow Uptime** is a focused extraction of the TelemetryFlow Platform
> monolith, trimmed to exactly the modules an uptime / status-page product needs.
> It does **not** ingest OTLP telemetry — there is no collector, agent, tracing
> backend or gRPC ingest port. Monitors actively probe your endpoints and record
> the results. The backend uses the OpenTelemetry SDK for its own self-telemetry
> only.

## 🧭 Quick Navigation

| I want to…                              | Start here                                                      |
| --------------------------------------- | -------------------------------------------------------------- |
| Install and run it for the first time   | [Getting Started](./getting-started/)                          |
| Configure environment variables         | [Configuration](./getting-started/configuration.md)            |
| Deploy with Docker / Compose            | [Docker Setup](./getting-started/docker-setup.md) · [Operations](./operations/runbook.md) |
| Understand how the system fits together | [Architecture](./architecture/)                                |
| Learn what each backend module does     | [Modules](./modules/)                                          |
| Call the REST API                       | [API Reference](./api-reference/)                              |
| Understand the data model               | [Database Schema](./architecture/database-schema.md)           |
| Work on the frontend                    | [Frontend Guide](./architecture/frontend.md)                   |
| Review the security posture             | [Security](./security/)                                        |
| Fix a problem                           | [Troubleshooting](./operations/troubleshooting.md)             |
| Look up a term                          | [Glossary](./reference/glossary.md)                            |

## 📚 Documentation Map

### 1. [Getting Started](./getting-started/)

- **[Installation](./getting-started/installation.md)** — prerequisites, install from
  source, first-run (migrate + seed), and the Docker quick start.
- **[Configuration](./getting-started/configuration.md)** — every environment variable
  grouped by area (app, databases, cache/queue, auth/OAuth/SSO, reCAPTCHA, branding,
  logging), with defaults and fail-closed secret rules.
- **[Docker Setup](./getting-started/docker-setup.md)** — Compose profiles, service
  architecture, volumes, health checks, build and production checklist.

### 2. [Architecture](./architecture/)

- **[System Overview](./architecture/overview.md)** — high-level topology, monorepo
  layout, DDD layers, CQRS flow, uptime-check and status-page flows, multi-tenancy,
  and the technology stack.
- **[Database Schema](./architecture/database-schema.md)** — PostgreSQL ERD + table
  details and the ClickHouse analytics tables.
- **[Frontend Guide](./architecture/frontend.md)** — Vue 3 stack, routing, Pinia
  stores, API client layer, component architecture and styling.

### 3. [Modules](./modules/)

| Module                | Guide                                                                |
| --------------------- | -------------------------------------------------------------------- |
| Modules Overview      | [Modules index](./modules/)                                          |
| Uptime Monitoring     | [Uptime Monitoring](./modules/uptime-monitoring.md)                  |
| Status Pages          | [Status Pages](./modules/status-pages.md)                            |
| Alerting              | [Alerting & Notifications](./modules/alerting.md)                    |
| Notifications / Email | [Email Templates](./modules/email-templates.md) · [Alerting](./modules/alerting.md) |
| AI Assistant (BYOLLM) | [Modules → AI Assistant](./modules/README.md#ai-assistant-llm)       |
| IAM / Tenancy / Audit | [Security](./security/) · [API Reference](./api-reference/)          |

### 4. [API Reference](./api-reference/)

- **[REST API](./api-reference/)** — authentication, response envelope, and endpoints
  for Uptime, Status Pages, IAM, Alerting and System.
- **[Postman collections](./postman/)** — importable collections + environments for
  the Uptime and Status-Page APIs (also used by the `pnpm test:bdd` suites).

### 5. [Operations](./operations/)

- **[Operations Runbook](./operations/runbook.md)** — Compose lifecycle, TLS / Certbot
  (Cloudflare DNS-01), Nginx, backups/restore, upgrades and health monitoring.
- **[Troubleshooting & FAQ](./operations/troubleshooting.md)** — common startup,
  database, auth and monitoring issues with fixes.
- **[UI Testing](./operations/ui-testing.md)** — visual walkthrough of the login,
  uptime, status-page admin and public status-page surfaces, with capture notes.

### 6. [Security](./security/)

- **[Security Architecture](./security/)** — auth flow, JWT, 5-tier RBAC, tenant
  isolation, encryption, CORS/CSP, rate limiting and URL validation.

### 7. [Reference](./reference/)

- **[Glossary](./reference/glossary.md)** — terms and acronyms used across the platform.

## 🗺️ System at a Glance

```mermaid
flowchart LR
  subgraph Client
    U[Browser / Status Page visitor]
  end
  subgraph Frontend["Frontend — Vue 3 SPA (Nginx)"]
    FE[Uptime · Status Pages · Alerts · AI · IAM]
  end
  subgraph Backend["Backend — NestJS (DDD/CQRS)"]
    M1[auth / iam / tenancy / audit]
    M2[monitoring: uptime + status-page]
    M3[alerting / notification]
    M4[llm — Ask TFO-Assistant]
  end
  subgraph Data
    PG[(PostgreSQL 18<br/>relational state)]
    CH[(ClickHouse<br/>checks · audit · LLM usage)]
    RD[(Redis 8<br/>cache/session)]
    VQ[(Valkey 9<br/>BullMQ queue)]
  end
  U --> FE -->|/api/v2| Backend
  Backend --> PG
  Backend --> CH
  Backend --> RD
  M3 --> VQ
  M2 -->|active probes| EXT[(Your monitored endpoints)]
```

## 🔗 Related

- Repository [README](../README.md) · [CHANGELOG](../CHANGELOG.md)
- [CONTRIBUTING](../CONTRIBUTING.md) · [SECURITY](../SECURITY.md) · [LICENSE](../LICENSE)
- Swagger UI (running backend): `http://localhost:3000/api`

---

<div align="center"><sub>TelemetryFlow Uptime v2.6.0 · © 2024–2026 Telemetri Data Indonesia · Apache-2.0</sub></div>
