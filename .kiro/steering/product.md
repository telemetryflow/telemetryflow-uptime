# TelemetryFlow Uptime

TelemetryFlow Uptime (v2.6.0) is a full-stack, production-ready **AI-Powered Uptime Monitoring & Status Page Platform**. It is a focused extraction of the TelemetryFlow Platform monolith — trimmed to exactly the modules an uptime/status-page product needs, with **all OTLP telemetry ingestion and infrastructure-monitoring surfaces removed**. It combines:

- A **NestJS backend** providing IAM (Identity & Access Management), authentication, uptime monitoring, status pages, alerting, notifications and an AI assistant
- A **Vue 3 frontend** (TelemetryFlow-Viz) for the monitoring/status-page dashboards, IAM management and account/settings UIs

> TelemetryFlow Uptime does **not** ingest OTLP telemetry. There is no collector, agent, tracing backend or gRPC ingest port — monitors actively probe your endpoints and record the results. (The backend still uses the OpenTelemetry SDK for its own self-telemetry/logging only.)

## Core Capabilities

- **Uptime Monitoring**: active HTTP/port checks with per-monitor history, uptime %, latency and incident timelines; results stored in ClickHouse
- **Status Pages**: branded public status pages (`/status/:slug`) with subscriber-facing incident/maintenance communication and reCAPTCHA-protected subscribe
- **Alerting**: condition-based alert rules and reusable rule templates scoped to uptime & status-page signals, with SVG alert snapshots delivered to channels
- **Notifications**: channels (email/Slack/PagerDuty/webhook) and per-recipient settings; channel credentials encrypted at rest
- **AI-Assistant (BYOLLM)**: "Ask TFO-Assistant" chat and AI-Agents backed by your own LLM providers; per-org provider API keys encrypted at rest
- **5-Tier RBAC**: Super Admin → Administrator → Developer → Viewer → Demo
- **Multi-tenancy**: Tenant → Organization → Workspace hierarchy
- **IAM Management**: full CRUD for users, roles, permissions, groups, tenants, organizations, workspaces, regions
- **Audit Logging**: ClickHouse-backed audit trail
- **Accounts & Settings**: profile/security/account management and first-run Setup

## White-label Support

The platform supports full white-labeling via environment variables (`TELEMETRYFLOW_BRAND_*`, `TELEMETRYFLOW_LOGO_*`, `TELEMETRYFLOW_THEME_*`).

## API Base

- Backend REST API: `http://localhost:3000` — prefix `/api/v2/`
- Frontend dev server: `http://localhost:3100` (proxies `/api/v2` → backend)
- Swagger UI: `http://localhost:3000/api`

> There is no OTEL collector endpoint (`:4318` / `/v1`) in this edition.
