# TelemetryFlow Uptime — Backend Product Overview

The TelemetryFlow Uptime backend is a monolith, production-ready NestJS service for **uptime monitoring and public status pages**, backed by a 5-tier RBAC IAM service and multi-tenant workspace management. It is a focused extraction of the larger TelemetryFlow Platform — trimmed to the modules an uptime/status-page product needs, with all OTLP telemetry ingestion removed.

## Core Features

- **Uptime Monitoring**: active HTTP/port checks, per-monitor history, uptime % / latency, incident timelines (results in ClickHouse)
- **Status Pages**: branded public status pages with subscriber-facing incident/maintenance communication
- **Alerting**: condition-based alert rules + reusable rule templates (uptime & status-page scope), SVG alert snapshots
- **Notifications**: channels (email/Slack/PagerDuty/webhook) + per-recipient settings; channel credentials encrypted at rest
- **AI Assistant (BYOLLM)**: "Ask TFO-Assistant" + AI-Agents backed by your own LLM providers (per-org keys encrypted at rest)
- **5-Tier RBAC System**: Super Admin, Administrator, Developer, Viewer, Demo with hierarchical permissions
- **Multi-tenant Architecture**: Tenant → Organization → Workspace hierarchy for data isolation
- **Domain-Driven Design**: Clean architecture with DDD patterns and CQRS
- **Enterprise Security**: JWT authentication, Argon2 password hashing, role-based access control
- **Audit Logging**: complete audit trail stored in ClickHouse for compliance

## Modules (8)

`auth` (incl. OAuth/SSO), `iam`, `tenancy`, `audit`, `monitoring` (uptime + status-page, query engine under `monitoring/shared/query`), `alerting`, `notification`, `llm`. There is **no** telemetry/dashboard/reporting/api-keys/subscription/retention/cache top-level module and **no** OTLP collector/ingestion surface.

## Architecture

Each module follows Domain-Driven Design (DDD) with Clean Architecture:
- **Domain Layer**: aggregates, value objects, domain events, domain services
- **Application Layer**: CQRS — commands (writes) + queries (reads) + handlers
- **Infrastructure Layer**: TypeORM repositories, event processors
- **Presentation Layer**: REST controllers with Swagger-documented DTOs

## Technology Stack

- **Backend**: NestJS 11.x with TypeScript 5.9 (Node.js 22+)
- **Databases**: PostgreSQL 18 (relational state) + ClickHouse (check results, audit logs, LLM usage)
- **Cache / Queue**: Redis 8 (cache/session) + Valkey 9 (BullMQ noeviction queue)
- **Authentication**: JWT with Passport, Argon2 hashing
- **Observability**: OpenTelemetry SDK (self-telemetry only), Winston logging, Swagger API docs
- **Testing**: Jest (90%+ coverage target, 95% domain layer)

## Default Users

The seed creates one user per RBAC tier:
- Super Administrator: `superadmin.telemetryflow@telemetryflow.id`
- Administrator: `administrator.telemetryflow@telemetryflow.id`
- Developer: `developer.telemetryflow@telemetryflow.id`
- Viewer: `viewer.telemetryflow@telemetryflow.id`
- Demo: `demo.telemetryflow@telemetryflow.id`

All default users share the password set in the **`SEED_DEFAULT_PASSWORD`** environment variable (minimum 12 characters). There are **no hardcoded default passwords** — if `SEED_DEFAULT_PASSWORD` is unset or too short, the default-users seed is skipped.
