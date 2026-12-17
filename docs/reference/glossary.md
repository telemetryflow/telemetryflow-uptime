# TelemetryFlow Uptime — Glossary

> 📚 **[Documentation Home](../README.md)**

Terms and acronyms used across TelemetryFlow Uptime.

| Term | Meaning |
| ---- | ------- |
| **TelemetryFlow Uptime** | AI-powered uptime-monitoring & status-page platform; a focused extraction of the TelemetryFlow Platform monolith. |
| **TFO** | TelemetryFlow (brand abbreviation). |
| **Monitor** | A configured target (HTTP/port) that the platform actively probes on a schedule. |
| **Check / Check result** | A single probe execution and its outcome (up/down, latency, status code); stored in ClickHouse. |
| **Status Page** | A branded public page (`/status/:slug`) showing component/service status, incidents and maintenance. |
| **Incident** | A tracked disruption surfaced on a status page with a lifecycle (investigating → resolved). |
| **Subscriber** | An end-user who opts in to status-page updates (reCAPTCHA-protected). |
| **Alert rule** | A condition that, when met, raises an alert instance. |
| **Rule template** | A reusable, parameterized alert-rule definition. |
| **Alert snapshot** | An SVG rendering of an alert's state delivered to channels. |
| **Notification channel** | A delivery target: email, Slack, PagerDuty or webhook (credentials encrypted at rest). |
| **BYOLLM** | "Bring Your Own LLM" — AI features backed by the customer's own LLM provider keys. |
| **Ask TFO-Assistant** | The in-app AI chat assistant (part of the `llm` module). |
| **RBAC** | Role-Based Access Control — here a 5-tier model (Super Admin → Administrator → Developer → Viewer → Demo). |
| **Tenant / Tenancy** | Multi-tenant hierarchy: Organization → Region → Tenant → Workspace, enforcing data isolation. |
| **Organization (org)** | The top scoping boundary for data isolation; every scoped query is keyed by `organization_id`. |
| **DDD** | Domain-Driven Design — each module is split into domain / application / infrastructure / presentation layers. |
| **CQRS** | Command Query Responsibility Segregation — commands mutate state, queries read it. |
| **Aggregate** | A DDD consistency boundary (e.g. User, Role, Monitor, StatusPage). |
| **TFQL** | TelemetryFlow Query Language — query layer under `monitoring/shared/query`. |
| **OTLP** | OpenTelemetry Protocol. **Not ingested** in this edition — there is no collector/agent/gRPC ingest; the backend only uses the OTEL SDK for its own self-telemetry. |
| **Audit log** | Immutable record of security/state-changing actions, stored in ClickHouse. |
| **MFA** | Multi-Factor Authentication (TOTP); secret encrypted with `MFA_ENCRYPTION_KEY`. |
| **SSO / OAuth** | Single Sign-On / social login via the `auth` module; flag-gated (`TELEMETRYFLOW_SSO_*`). |
| **BullMQ** | Redis/Valkey-backed job queue; runs on a dedicated `noeviction` Valkey (`queue-valkey`). |
| **DLQ** | Dead-Letter Queue for jobs that exhaust retries (`QUEUE_DLQ_ENABLED`). |
| **Valkey** | Redis-compatible data store; used here for the L2 cache and (separately) the BullMQ queue. |
| **Seed** | Initial data load (IAM/tenancy/catalog); default users require `SEED_DEFAULT_PASSWORD`. |
| **Fail-closed** | Default-secure behavior: the backend refuses to start with missing/placeholder secrets. |
| **TFO-Viz** | The Vue 3 frontend (image `telemetryflow/telemetryflow-uptime-viz`). |
