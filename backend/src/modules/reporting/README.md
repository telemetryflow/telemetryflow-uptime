# Reporting Module

The Reporting module provides scheduled and on-demand report generation for TelemetryFlow, supporting 8 report types, multiple output formats (JSON, CSV), email delivery via SMTP, configurable sections, and a full execution history with lifecycle tracking.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [DDD Layer Structure](#ddd-layer-structure)
4. [Domain Model](#domain-model)
5. [Report Types](#report-types)
6. [Report Schedules](#report-schedules)
7. [Report Sections](#report-sections)
8. [Report Formats](#report-formats)
9. [Application Layer](#application-layer)
10. [Report Engine](#report-engine)
11. [Notification and Email Delivery](#notification-and-email-delivery)
12. [Generation Scheduler](#generation-scheduler)
13. [Database Schema](#database-schema)
14. [Migrations](#migrations)
15. [Seeds](#seeds)
16. [API Reference](#api-reference)
17. [Testing](#testing)
18. [Environment Variables](#environment-variables)
19. [Module Dependencies](#module-dependencies)

---

## Overview

The Reporting module enables platform operators and tenants to:

- Define report configurations (type, sections, schedule, recipients)
- Trigger on-demand report generation
- Schedule automatic report runs (daily, weekly, monthly)
- Generate report content from multiple data sections
- Export results as JSON or CSV
- Deliver reports via SMTP email with configurable recipients
- Route notifications through named notification channels
- Track all report executions with status and duration
- Query reporting statistics across the organization

---

## Architecture

The module follows DDD with CQRS across four strict layers:

```
reporting/
├── domain/           # Aggregates, value objects, events, repository interfaces
├── application/      # Commands, queries, handlers, report engine service, section services
├── infrastructure/   # TypeORM entities, repositories, migrations, seeds, scheduler
└── presentation/     # Controller, DTOs
```

---

## DDD Layer Structure

### domain/

| Path | Purpose |
|------|---------|
| `aggregates/ReportDefinition.ts` | Report definition root aggregate |
| `value-objects/ReportType.ts` | Enum of 8 report types with labels |
| `value-objects/ReportSchedule.ts` | Schedule enum, format enum, status enum, ScheduleConfig |
| `events/ReportGenerated.event.ts` | Emitted when a report completes |
| `events/ReportFailed.event.ts` | Emitted when a report generation fails |
| `repositories/IReportDefinitionRepository.ts` | Repository interface |
| `repositories/IReportExecutionRepository.ts` | Execution repository interface |

### application/

| Path | Purpose |
|------|---------|
| `commands/` | CreateReportDefinition, UpdateReportDefinition, DeleteReportDefinition, GenerateReport, DeleteReportExecution |
| `queries/` | GetReportDefinition, ListReportDefinitions, GetReportExecution, ListReportExecutions, GetReportStats |
| `handlers/` | One handler per command and query |
| `dto/` | ReportDefinitionResponseDto, ReportExecutionResponseDto |
| `services/ReportEngine.service.ts` | Orchestrates section collection and output formatting |
| `services/sections/` | Per-section data collection services |

### infrastructure/

| Path | Purpose |
|------|---------|
| `entities/ReportDefinition.entity.ts` | TypeORM entity for `report_definitions` |
| `entities/ReportExecution.entity.ts` | TypeORM entity for `report_executions` |
| `repositories/ReportDefinition.repository.ts` | Concrete implementation |
| `repositories/ReportExecution.repository.ts` | Concrete implementation |
| `schedulers/ReportGeneration.scheduler.ts` | Cron-triggered generation |
| `persistence/migrations/` | PostgreSQL migration files |
| `persistence/seeds/` | Default report definition seeds |

### presentation/

| Path | Purpose |
|------|---------|
| `controllers/Report.controller.ts` | All 11 REST endpoints |
| `dto/CreateReportDefinition.request.ts` | Create request DTO |
| `dto/UpdateReportDefinition.request.ts` | Update request DTO |
| `dto/ListReportDefinitions.query.ts` | Pagination and filter params |
| `dto/ListReportExecutions.query.ts` | Execution list filter params |

---

## Domain Model

### ReportDefinition Aggregate

The `ReportDefinition` aggregate owns the configuration of a report:

```typescript
class ReportDefinition {
  static create(params: CreateReportDefinitionParams): ReportDefinition
  static reconstitute(props: ReportDefinitionProps): ReportDefinition

  update(params: UpdateParams): void
  enable(): void
  disable(): void
  pullDomainEvents(): DomainEvent[]
}
```

**Properties:**
- `id` — UUID
- `organizationId` — Tenant scope
- `name` — Human-readable unique name
- `type` — ReportType enum value
- `sections` — List of `ReportSectionConfig` (type, enabled, title)
- `schedule` — ReportSchedule enum (daily / weekly / monthly / on_demand)
- `scheduleConfig` — Optional `ScheduleConfig` (hour, timezone, dayOfWeek/dayOfMonth)
- `format` — ReportFormat (json / csv)
- `recipients` — List of email addresses
- `notificationChannelIds` — UUIDs of notification channels
- `filters` — Arbitrary filter map passed to section services
- `enabled` — Whether the schedule is active
- `createdBy` — User UUID

**Invariants:**
- Report name must be unique within the organization
- `enabled` reports must have a non-`on_demand` schedule to be evaluated by the scheduler
- Recipients and notification channels are both optional but at least one is recommended

---

## Report Types

| Enum Value | Label | Description |
|-----------|-------|-------------|
| `utilization` | Utilization | CPU, memory, disk, and network resource consumption |
| `reliability` | Reliability | SLO/SLA compliance, error rates, availability |
| `alerting` | Alerting | Alert rule firing summary, severity breakdown |
| `uptime` | Uptime | Monitor check results, response time distribution |
| `user_management` | User Management | IAM activity, user creation, role assignments |
| `observability` | Observability | Metrics ingestion volume, trace throughput, log indexing |
| `executive` | Executive | High-level health summary for non-technical stakeholders |
| `comprehensive` | Comprehensive | All sections combined into a single report |

---

## Report Schedules

| Enum Value | Description | ScheduleConfig required fields |
|-----------|-------------|-------------------------------|
| `daily` | Every day at specified hour | `hour`, `timezone` |
| `weekly` | Every week on specified day | `hour`, `timezone`, `dayOfWeek` (0-6) |
| `monthly` | Every month on specified day | `hour`, `timezone`, `dayOfMonth` (1-28) |
| `on_demand` | Manual trigger only | None |

`ScheduleConfig` shape:
```typescript
interface ScheduleConfig {
  hour: number;         // 0-23 UTC or in specified timezone
  timezone: string;     // IANA timezone e.g. "Asia/Jakarta"
  dayOfWeek?: number;   // 0 = Sunday, 6 = Saturday
  dayOfMonth?: number;  // 1-28
}
```

---

## Report Sections

Sections are collected independently by dedicated service classes in `application/services/sections/`:

| Section Service | Type key | Data source |
|----------------|---------|-------------|
| `AlertingSection.service.ts` | `alerting` | PostgreSQL alert_instances |
| `ReliabilitySection.service.ts` | `reliability` | ClickHouse metrics (error rate, SLO) |
| `UptimeSection.service.ts` | `uptime` | PostgreSQL uptime check results |
| `UserManagementSection.service.ts` | `user_management` | PostgreSQL IAM tables |
| `UtilizationSection.service.ts` | `utilization` | ClickHouse CPU/memory/disk metrics |

Each section service returns a typed object that is assembled by `ReportEngine.service.ts`.

### ReportSectionConfig

```typescript
interface ReportSectionConfig {
  type: string;       // matches the section key above
  enabled: boolean;   // whether this section is collected in this report
  title: string;      // display title for the section header
}
```

---

## Report Formats

| Format | MIME type | Description |
|--------|-----------|-------------|
| `json` | `application/json` | Full nested structure with all section data |
| `csv` | `text/csv` | Flattened rows for spreadsheet consumption |

Format is determined at report definition level. All executions of a definition use the same format.

---

## Application Layer

### Commands

| Command | Handler | Purpose |
|---------|---------|---------|
| `CreateReportDefinitionCommand` | `CreateReportDefinitionHandler` | Create report definition |
| `UpdateReportDefinitionCommand` | `UpdateReportDefinitionHandler` | Update configuration |
| `DeleteReportDefinitionCommand` | `DeleteReportDefinitionHandler` | Delete definition |
| `GenerateReportCommand` | `GenerateReportHandler` | Trigger generation immediately |
| `DeleteReportExecutionCommand` | `DeleteReportExecutionHandler` | Remove execution record |

### Queries

| Query | Handler | Purpose |
|-------|---------|---------|
| `GetReportDefinitionQuery` | `GetReportDefinitionHandler` | Get single definition |
| `ListReportDefinitionsQuery` | `ListReportDefinitionsHandler` | Paginated list |
| `GetReportExecutionQuery` | `GetReportExecutionHandler` | Get single execution |
| `ListReportExecutionsQuery` | `ListReportExecutionsHandler` | Paginated execution history |
| `GetReportStatsQuery` | `GetReportStatsHandler` | Statistics summary |

---

## Report Engine

`ReportEngine.service.ts` orchestrates report generation:

1. Load the `ReportDefinition` by ID
2. Create a `ReportExecution` record with `status = pending`
3. Collect data from each enabled section service concurrently
4. Merge section results into the report payload
5. Serialize to the specified format (JSON or CSV)
6. Update execution record with `status = completed` and `outputPath`
7. Publish `ReportGeneratedEvent`
8. Dispatch email via `EmailService` to all recipients

On any error:
- Update execution record with `status = failed` and error message
- Publish `ReportFailedEvent`

---

## Notification and Email Delivery

Report execution results are sent via email using the `EmailService` from the Notification module:

- Email is sent to all addresses in `recipients`
- Notification channels in `notificationChannelIds` are also triggered
- The email template includes:
  - Report period range
  - Key metrics summary table
  - Per-section highlights
  - Link to the full report in the platform

SMTP test endpoint: `POST /api/v2/reports/test-smtp`

This endpoint:
1. Verifies SMTP connectivity
2. Optionally sends a test email to the authenticated user's address
3. Returns `{ ok: boolean, connected: boolean, message: string }`

---

## Generation Scheduler

`ReportGeneration.scheduler.ts` evaluates enabled report definitions on a cron schedule:

- Runs once per hour
- Checks each `enabled = true` definition with a non-`on_demand` schedule
- Calculates whether the current time matches the schedule (hour, dayOfWeek/dayOfMonth, timezone)
- If matched, issues a `GenerateReportCommand` with `triggerType = 'scheduled'`
- Skips definitions that already have an execution in `pending` or `running` state

---

## Database Schema

### report_definitions

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | Primary key |
| organization_id | UUID | FK to organizations |
| workspace_id | UUID | Optional |
| name | VARCHAR(255) | Unique per org |
| description | TEXT | |
| type | VARCHAR | ReportType enum value |
| sections | JSONB | Array of ReportSectionConfig |
| schedule | VARCHAR | ReportSchedule enum value |
| schedule_config | JSONB | Optional ScheduleConfig |
| format | VARCHAR | json / csv |
| recipients | TEXT[] | Email addresses |
| notification_channel_ids | UUID[] | Notification channel UUIDs |
| filters | JSONB | Section-specific filter params |
| enabled | BOOLEAN | Schedule active |
| created_by | UUID | FK to users |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |
| deleted_at | TIMESTAMP | Soft delete |

### report_executions

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | Primary key |
| report_definition_id | UUID | FK to report_definitions |
| organization_id | UUID | |
| status | VARCHAR | pending / running / completed / failed |
| trigger_type | VARCHAR | manual / scheduled |
| triggered_by | UUID | User ID (null if scheduled) |
| started_at | TIMESTAMP | |
| completed_at | TIMESTAMP | Nullable |
| duration_ms | INTEGER | Execution time in milliseconds |
| output_path | VARCHAR | Storage path of generated output |
| error_message | TEXT | Nullable |
| report_data | JSONB | Inline report payload (for JSON format) |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

---

## Migrations

| File | Description |
|------|-------------|
| `1722000000001-CreateReportingTables.ts` | report_definitions and report_executions tables |
| `1722000000002-AddNotificationChannelsToReports.ts` | notification_channel_ids column |

All migrations implement non-empty `up()` and `down()` methods.

---

## Seeds

**`1722000000010-seed-default-report-definitions.ts`** creates a set of default report definitions for the default organization:

- Weekly Utilization Report (every Monday at 08:00 Asia/Jakarta)
- Monthly Reliability Report (1st of month at 09:00)
- Daily Alerting Summary (every day at 07:00)
- On-demand Uptime Report
- Executive Monthly Report (1st of month at 10:00)

Seeds are idempotent — existing definitions are skipped.

---

## API Reference

All endpoints are under `/api/v2/reports/`. JWT authentication required via `@ApiBearerAuth`.

### Report Definitions

| Method | Path | Description |
|--------|------|-------------|
| GET | `/reports/definitions` | List definitions with pagination |
| POST | `/reports/definitions` | Create a report definition |
| GET | `/reports/definitions/:id` | Get definition by ID |
| PATCH | `/reports/definitions/:id` | Update definition |
| DELETE | `/reports/definitions/:id` | Delete definition |
| POST | `/reports/definitions/:id/generate` | Trigger immediate generation |
| POST | `/reports/definitions/:id/send-email` | Re-trigger email for latest execution |

### Report Executions

| Method | Path | Description |
|--------|------|-------------|
| GET | `/reports/executions` | List executions with pagination |
| GET | `/reports/executions/:id` | Get execution by ID |
| DELETE | `/reports/executions/:id` | Delete execution record |

### Statistics and Utilities

| Method | Path | Description |
|--------|------|-------------|
| GET | `/reports/stats` | Reporting statistics summary |
| POST | `/reports/test-smtp` | Test SMTP connection |

### Query Parameters for List Endpoints

**`GET /reports/definitions`**
- `page` — Page number (default: 1)
- `pageSize` — Items per page (default: 20)
- `type` — Filter by ReportType
- `schedule` — Filter by ReportSchedule
- `enabled` — Filter by enabled flag
- `search` — Text search on name

**`GET /reports/executions`**
- `page` — Page number (default: 1)
- `pageSize` — Items per page (default: 20)
- `status` — Filter by ReportStatus
- `definitionId` — Filter by parent definition UUID

---

## Testing

Test coverage requirements:
- Domain layer: 95%
- Application layer: 90%
- Infrastructure layer: 85%
- Presentation layer: 85%

Run tests:
```bash
pnpm test --testPathPattern=reporting
```

Spec files in `__tests__/`:
- `ReportDefinition.spec.ts` — Aggregate tests (create, disable, update, schedule, format defaults)
- `ReportType.spec.ts` — Enum completeness and label map
- `ReportSchedule.spec.ts` — Schedule/format/status enums and ScheduleConfig structure
- `CreateReportDefinition.handler.spec.ts` — Command handler: duplicate check, save, event publish
- `DeleteReportDefinition.handler.spec.ts` — Delete handler: not found, forbidden, success

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_HOST` | `localhost` | PostgreSQL host |
| `POSTGRES_DB` | `telemetryflow` | PostgreSQL database |
| `CLICKHOUSE_HOST` | `localhost` | ClickHouse host (for section services) |
| `CLICKHOUSE_DB` | `telemetryflow_db` | ClickHouse database |
| `SMTP_ENABLED` | `false` | Enable SMTP email delivery |
| `SMTP_HOST` | — | SMTP server hostname |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_USER` | — | SMTP username |
| `SMTP_PASS` | — | SMTP password |
| `SMTP_FROM` | — | Sender email address |
| `REPORT_STORAGE_PATH` | `/tmp/reports` | Local path for generated report files |

---

## Module Dependencies

| Module | Reason |
|--------|--------|
| `NotificationModule` | Email delivery and SMTP provider |
| `AlertingModule` | Alert section data |
| `ClickHouseModule` | Metric and uptime section data |
| `IAMModule` | User management section data |
| `CqrsModule` | Command/query bus |
| `ScheduleModule` | Cron-triggered generation |

Domain events published:

| Event | Consumer |
|-------|---------|
| `ReportGeneratedEvent` | `ReportGenerated.handler.ts` (sends email), audit log |
| `ReportFailedEvent` | Audit log, monitoring |

---

## Error Handling

All errors thrown by handlers and services use typed error classes:

| Scenario | Error type | HTTP status |
|----------|-----------|-------------|
| Definition not found | `NotFoundException` | 404 |
| Execution not found | `NotFoundException` | 404 |
| Organization mismatch | `ForbiddenException` | 403 |
| Duplicate definition name | `BadRequestException` | 400 |
| SMTP not configured | Returns `{ ok: false }` | 200 |
| Section collection failure | `ReportFailedEvent` emitted | — |

Errors in individual section services are isolated — a failure in one section does not abort other sections. The failed section is recorded with an error summary in the report output.

---

## Execution Status Lifecycle

```
[GenerateReport command received]
        |
   status = "pending"
        |
   Engine starts collecting sections
        |
   status = "running"
        |
   Sections complete?
      /       \
    YES         NO (error)
     |              |
status="completed"  status="failed"
ReportGeneratedEvent ReportFailedEvent
     |
 Email dispatched
```

---

## Permissions

Report endpoints use the `PermissionsGuard` with the following permission strings:

| Endpoint | Required permission |
|----------|---------------------|
| Create definition | `reporting:create` |
| Read definitions/executions | `reporting:read` |
| Update definition | `reporting:update` |
| Delete definition/execution | `reporting:delete` |
| Generate report | `reporting:generate` |
| View stats | `reporting:read` |
| Test SMTP | `reporting:update` |

Tier 4 (Viewer) users have `reporting:read` only. Tier 3 (Developer) and above can generate and manage definitions.
