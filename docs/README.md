<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg">
    <img src="https://github.com/telemetryflow/.github/raw/main/docs/assets/tfo-logo-uptime-light.svg" alt="TelemetryFlow Uptime" width="70%">
  </picture>

  <h2>TelemetryFlow Uptime — Documentation Wiki</h2>
  <p><em>AI-Powered Uptime Monitoring &amp; Status Page Platform · v2.6.0</em></p>

[![Version](https://img.shields.io/badge/Version-2.6.0-orange.svg)](../CHANGELOG.md)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](../LICENSE)
[![Docs](https://img.shields.io/badge/docs-wiki-success.svg)](./README.md)

</div>

---

Welcome to the **TelemetryFlow Uptime** documentation. This wiki is the single,
organized entry point to every guide in this repository — grouped by what you are
trying to do, from first install to deep module internals.

> **TelemetryFlow Uptime** is a focused extraction of the TelemetryFlow Platform
> monolith, trimmed to exactly the modules an uptime / status-page product needs.
> It does **not** ingest OTLP telemetry — there is no collector, agent, tracing
> backend or gRPC ingest port. Monitors actively probe your endpoints and record
> the results. The backend uses the OpenTelemetry SDK for its own self-telemetry
> only.

## 🧭 Quick Navigation

| I want to…                                   | Start here                                             |
| -------------------------------------------- | ------------------------------------------------------ |
| Install and run it for the first time        | [Getting Started](./GETTING_STARTED.md)                |
| Configure environment variables              | [Configuration](./CONFIGURATION.md)                    |
| Deploy with Docker / Compose                 | [Docker Setup](./DOCKER_SETUP.md) · [Operations](./OPERATIONS.md) |
| Understand how the system fits together      | [Architecture](./ARCHITECTURE.md)                      |
| Learn what each backend module does          | [Modules Overview](./MODULES.md)                       |
| Call the REST API                            | [API Reference](./API_REFERENCE.md)                    |
| Understand the data model                    | [Database Schema](./DATABASE_SCHEMA.md)                |
| Work on the frontend                         | [Frontend Guide](./FRONTEND_GUIDE.md)                  |
| Review the security posture                  | [Security Architecture](./SECURITY_ARCHITECTURE.md)    |
| Fix a problem                                | [Troubleshooting](./TROUBLESHOOTING.md)                |
| Look up a term                               | [Glossary](./GLOSSARY.md)                              |

## 📚 Documentation Map

### 1. Getting Started

- **[Getting Started](./GETTING_STARTED.md)** — prerequisites, install from source,
  first-run (migrate + seed), and the Docker quick start.
- **[Configuration](./CONFIGURATION.md)** — every environment variable grouped by
  area (app, databases, cache/queue, auth/OAuth/SSO, reCAPTCHA, branding, logging),
  with defaults and fail-closed secret rules.

### 2. Architecture

- **[System Architecture](./ARCHITECTURE.md)** — high-level topology, monorepo
  layout, DDD layers, CQRS flow, uptime-check and status-page flows, multi-tenancy,
  and the technology stack.
- **[Modules Overview](./MODULES.md)** — the 8 backend modules at a glance, with
  links to each deep-dive.
- **[Database Schema](./DATABASE_SCHEMA.md)** — PostgreSQL ERD + table details and
  the ClickHouse analytics tables.

### 3. Modules

| Module                | Guide                                                         |
| --------------------- | ------------------------------------------------------------- |
| Uptime Monitoring     | [Uptime Module](./UPTIME_MODULE.md)                           |
| Status Pages          | [Status Page Module](./STATUS_PAGE_MODULE.md)                 |
| Alerting              | [Uptime Alerting & Notifications](./UPTIME_ALERTING.md)       |
| Notifications / Email | [Email Templates](./EMAIL_TEMPLATES.md) · [Alerting](./UPTIME_ALERTING.md) |
| AI Assistant (BYOLLM) | [Modules Overview → AI Assistant](./MODULES.md#ai-assistant-llm) |
| IAM / Tenancy / Audit | [Security Architecture](./SECURITY_ARCHITECTURE.md) · [API Reference](./API_REFERENCE.md) |

### 4. API & Frontend

- **[API Reference](./API_REFERENCE.md)** — authentication, response envelope, and
  endpoints for Uptime, Status Pages, IAM, Alerting and System.
- **[Frontend Guide](./FRONTEND_GUIDE.md)** — Vue 3 stack, routing, Pinia stores,
  API client layer, component architecture and styling.
- **[UI Testing](./UI_TESTING.md)** — visual walkthrough of the login, uptime,
  status-page admin and public status-page surfaces, with capture notes.

### 5. Operations & Security

- **[Docker Setup](./DOCKER_SETUP.md)** — profiles, service architecture, volumes,
  health checks, build and production checklist.
- **[Operations Runbook](./OPERATIONS.md)** — Compose lifecycle, TLS / Certbot
  (Cloudflare DNS-01), Nginx, backups/restore, upgrades and health monitoring.
- **[Security Architecture](./SECURITY_ARCHITECTURE.md)** — auth flow, JWT, 5-tier
  RBAC, tenant isolation, encryption, CORS/CSP, rate limiting and URL validation.

### 6. Reference

- **[Troubleshooting & FAQ](./TROUBLESHOOTING.md)** — common startup, database,
  auth and monitoring issues with fixes.
- **[Glossary](./GLOSSARY.md)** — terms and acronyms used across the platform.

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
