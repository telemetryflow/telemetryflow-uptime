# TelemetryFlow Uptime — Modules Overview

> 📚 **[Documentation Home](./README.md)** · [Architecture](./ARCHITECTURE.md) · [API Reference](./API_REFERENCE.md)

The backend is a single NestJS monolith organized into **8 DDD/CQRS modules**
(`domain` / `application` / `infrastructure` / `presentation` layers each). This
page is the hub; follow the links for deep-dives.

```mermaid
flowchart TB
  subgraph Identity
    AUTH[auth]
    IAM[iam]
    TEN[tenancy]
    AUD[audit]
  end
  subgraph Monitoring
    UP[monitoring/uptime]
    SP[monitoring/status-page]
  end
  subgraph Signals
    AL[alerting]
    NO[notification]
  end
  AI[llm — Ask TFO-Assistant]
  AUTH --> IAM --> TEN
  UP --> AL --> NO
  SP --> NO
  AUD -.audits.-> Identity
  AUD -.audits.-> Monitoring
```

## auth

Authentication: login, token refresh, logout, `me`, email verification, password
reset, MFA (TOTP), and OAuth/SSO social login. Issues JWT access + refresh tokens
and manages sessions. SSO buttons are flag-gated (`TELEMETRYFLOW_SSO_*`).
→ [Security Architecture](./SECURITY_ARCHITECTURE.md#authentication-flow) ·
[API: Authentication](./API_REFERENCE.md#authentication)

## iam

Identity & Access Management: users, roles, permissions, groups — the **5-tier
RBAC** engine (Super Admin → Administrator → Developer → Viewer → Demo). Also owns
regions/tenants/workspaces value objects used across the platform.
→ [5-Tier RBAC](./SECURITY_ARCHITECTURE.md#5-tier-rbac-system) ·
[API: IAM](./API_REFERENCE.md#iam-identity-and-access-management)

## tenancy

Multi-tenancy hierarchy: **Organization → Region → Tenant → Workspace**. Enforces
per-organization data isolation; every scoped query is keyed by `organization_id`.
→ [Multi-Tenancy Isolation](./SECURITY_ARCHITECTURE.md#multi-tenancy-isolation)

## audit

Immutable audit trail of security- and state-changing actions, written to
**ClickHouse** for high-volume, queryable history.
→ [Audit Logging](./SECURITY_ARCHITECTURE.md#audit-logging) ·
[DB: ClickHouse Tables](./DATABASE_SCHEMA.md#clickhouse-tables)

## monitoring — uptime

Active **HTTP/port checks**: monitors, a check scheduler, the HTTP checker, and
per-monitor history (uptime %, latency, incidents). Results are stored in
ClickHouse. The TFQL-style query engine lives under `monitoring/shared/query`.
→ [Uptime Module (deep dive)](./UPTIME_MODULE.md)

## monitoring — status-page

Branded **public status pages** (`/status/:slug`): components, incidents,
maintenance windows, subscribers (reCAPTCHA-protected) and custom domains.
→ [Status Page Module (deep dive)](./STATUS_PAGE_MODULE.md)

## alerting

Condition-based **alert rules** and reusable **rule templates** scoped to uptime &
status-page signals. Produces alert instances and SVG alert snapshots delivered to
notification channels. Runs on the dedicated BullMQ queue.
→ [Uptime Alerting & Notifications](./UPTIME_ALERTING.md)

## notification

**Notification channels** (email / Slack / PagerDuty / webhook) and per-recipient
settings. Channel credentials are encrypted at rest
(`NOTIFICATION_ENCRYPTION_KEY`). Email uses customizable templates.
→ [Uptime Alerting](./UPTIME_ALERTING.md#4-notification-channels) ·
[Email Templates](./EMAIL_TEMPLATES.md)

## llm (AI Assistant)

**BYOLLM** AI assistant — "Ask TFO-Assistant" chat and AI-Agents backed by your
own LLM providers (per-org provider API keys encrypted at rest with
`LLM_ENCRYPTION_KEY`). LLM usage analytics are stored in ClickHouse.
→ [API: AI-Assistant](./API_REFERENCE.md) (`llm/chat`, `llm/insights`, `llm/providers`)

---

## Not in this edition

TelemetryFlow Uptime is a focused extraction and does **not** include the base
platform's OTLP telemetry ingestion or infrastructure-monitoring modules — there is
no `telemetry` (metrics/logs/traces ingest), `dashboard`, `reporting`, standalone
`api-keys`/`subscription`/`retention`/`cache` module, collector, agent, tracing
backend or gRPC ingest port. The query engine is folded into
`monitoring/shared/query`, and SSO/OAuth lives inside `auth`.
