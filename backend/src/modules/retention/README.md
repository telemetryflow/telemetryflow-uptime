# Retention Module

The Retention module manages data-lifecycle policies for all telemetry signal types stored in ClickHouse. It lets platform administrators configure per-data-type retention windows, enable S3-compatible archival, and enforce those policies on a schedule or on demand.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Domain Model](#domain-model)
4. [Data Types](#data-types)
5. [API Endpoints](#api-endpoints)
6. [Enforcement Cycle](#enforcement-cycle)
7. [Background Scheduler](#background-scheduler)
8. [ClickHouse TTL Enforcement](#clickhouse-ttl-enforcement)
9. [Archival](#archival)
10. [Configuration](#configuration)
11. [Database Schema](#database-schema)
12. [Module Structure (DDD Layers)](#module-structure-ddd-layers)
13. [Testing](#testing)
14. [Sequence Diagrams](#sequence-diagrams)
15. [Error Reference](#error-reference)

---

## Overview

TelemetryFlow stores multiple classes of time-series data in ClickHouse: raw metrics, logs, traces, exemplars, uptime check results, audit logs, Kubernetes metrics, LLM usage records, and more. Without active lifecycle management these tables grow unbounded, consuming disk and degrading query performance.

The Retention module solves this by providing:

- **Per-data-type retention policies** – configure independently for each signal type.
- **Organization-scoped policies** – organizations can override global defaults.
- **ClickHouse TTL enforcement** – issues `ALTER TABLE ... DELETE` (or `ALTER TABLE ... MODIFY TTL`) against the relevant ClickHouse tables.
- **S3 archival integration** – optionally archive data before deletion.
- **Background cron job** – runs daily at 02:00 UTC to enforce all active policies.
- **Dry-run mode** – preview what would be deleted without committing.
- **REST API** – CRUD for policies plus manual trigger.

---

## Architecture

The module follows the DDD/CQRS architecture used throughout the TelemetryFlow platform:

```
Presentation (REST)
    │
    ▼
Application (Commands / Queries / Handlers)
    │
    ▼
Domain (Aggregate / Events / Repository interface)
    │
    ▼
Infrastructure (TypeORM entity, PostgreSQL repository, ClickHouse enforcement, scheduler)
```

Cross-cutting concerns (ClickHouse client, cache) are provided by shared services injected via the NestJS DI container.

---

## Domain Model

### RetentionPolicy Aggregate

The central aggregate root is `RetentionPolicy`. It encapsulates the business rules for a single retention configuration.

```
RetentionPolicy
├── id: UUID
├── name: string
├── description?: string
├── dataType: DataType          ← which signal type this policy governs
├── retentionDays: number       ← data older than this is eligible for deletion
├── archiveEnabled: boolean
├── archiveDestination?: string ← S3 URI e.g. s3://bucket/prefix/
├── filters?: Record<string,string>
├── isDefault: boolean          ← global default, cannot be deleted or modified
├── isActive: boolean
├── organizationId?: string     ← null = global default
├── lastEnforcedAt?: Date
├── createdAt: Date
└── updatedAt: Date
```

Key business rules enforced in the aggregate:

| Rule | Location |
|---|---|
| `retentionDays` must be >= 1 | `validate()` |
| `name` must not be empty | `validate()` |
| Default policies cannot be deleted | `DeleteRetentionPolicyHandler` |
| Default policies cannot be modified | `UpdateRetentionPolicyHandler` |
| Cross-org access denied | `GetRetentionPolicyHandler`, `UpdateRetentionPolicyHandler` |

### Domain Events

| Event | Published when |
|---|---|
| `RetentionPolicyCreated` | A new policy is successfully persisted |
| `RetentionPolicyUpdated` | `retentionDays`, `archiveEnabled`, `isActive`, or other fields change |
| `RetentionPolicyDeleted` | A policy is removed |

---

## Data Types

The `DataType` union maps to specific ClickHouse tables:

| DataType | ClickHouse table | Default retention |
|---|---|---|
| `metrics` | `metrics` | 90 days |
| `logs` | `logs` | 30 days |
| `traces` | `traces` | 14 days |
| `exemplars` | `exemplars` | 7 days |
| `uptime` | `uptime_checks` | 90 days |
| `alerts` | (PostgreSQL `alert_history`) | 365 days |
| `audit_logs` | `audit_logs` | 365 days |
| `kubernetes_metrics` | `kubernetes_metrics` | 30 days |
| `llm_usage_raw` | `llm_usage_raw` | 90 days |
| `network_map_connection_metrics` | `network_map_connection_metrics` | 30 days |
| `network_map_traffic` | `network_map_traffic` | 30 days |
| `service_map_metrics` | `service_map_metrics` | 30 days |
| `signal_correlations` | `signal_correlations` | 30 days |
| `vm_metrics` | `vm_metrics` | 30 days |

---

## API Endpoints

All endpoints require a valid JWT. The controller is mounted at `/api/v2/retention/policies`.

### Create policy

```
POST /api/v2/retention/policies
Authorization: Bearer <token>

{
  "name": "Prod Traces – 30 days",
  "dataType": "traces",
  "retentionDays": 30,
  "description": "Short retention for traces in production",
  "archiveEnabled": false
}
```

Response `201`:
```json
{ "id": "uuid-...", "message": "Retention policy created successfully" }
```

### List policies

```
GET /api/v2/retention/policies?dataType=traces&includeDefaults=true
Authorization: Bearer <token>
```

Response `200`: array of `RetentionPolicyResponseDto`.

### Get policy by ID

```
GET /api/v2/retention/policies/:id
Authorization: Bearer <token>
```

Response `200`: single `RetentionPolicyResponseDto`.
Response `403`: cross-org access attempt.
Response `404`: policy not found.

### Update policy

```
PUT /api/v2/retention/policies/:id
Authorization: Bearer <token>

{
  "retentionDays": 60,
  "archiveEnabled": true,
  "archiveDestination": "s3://my-bucket/traces/"
}
```

Response `200`: `{ "message": "Retention policy updated successfully" }`

### Delete policy

```
DELETE /api/v2/retention/policies/:id
Authorization: Bearer <token>
```

Response `204`: no content.
Response `403`: attempt to delete a default policy.

### Activate / deactivate

```
POST /api/v2/retention/policies/:id/activate
POST /api/v2/retention/policies/:id/deactivate
```

### Get retention statistics

```
GET /api/v2/retention/policies/statistics?dataType=metrics
Authorization: Bearer <token>
```

Returns per-table row counts, estimated data sizes, and last enforcement timestamps pulled from ClickHouse system tables.

### Manual enforcement trigger

```
POST /api/v2/retention/policies/enforce
Authorization: Bearer <token>

{
  "dataType": "logs",
  "dryRun": true
}
```

Returns `EnforceRetentionResultDto` listing rows eligible for deletion (dry run) or rows actually deleted.

---

## Enforcement Cycle

The core enforcement logic lives in `RetentionEnforcementService`. When enforcement runs for a given `organizationId` and optional `dataType`:

1. Load all active policies matching the filter.
2. For each policy, resolve the effective retention threshold: `NOW() - retentionDays * 24h`.
3. If `dryRun=false`, execute against ClickHouse:
   ```sql
   ALTER TABLE {database}.{table}
   DELETE WHERE organization_id = '{orgId}'
     AND timestamp < toDateTime('{threshold}')
   ```
4. If `archiveEnabled=true`, stream matching rows to `archiveDestination` before deletion.
5. Update `lastEnforcedAt` on the policy aggregate and persist.
6. Return enforcement results: rows processed, rows deleted, duration.

---

## Background Scheduler

`RetentionEnforcementScheduler` runs at **02:00 UTC daily** using `@nestjs/schedule`. Controlled by:

```env
RETENTION_SCHEDULER_ENABLED=true   # default true
```

Sequence on each tick:

1. Load all active policies (global defaults + org-scoped).
2. Group by `organizationId`.
3. For each organization, call `enforceRetention(dataType, orgId, dryRun=false)`.
4. Log results per table.

---

## ClickHouse TTL Enforcement

ClickHouse natively supports TTL expressions on MergeTree tables. For tables with high-volume inserts, the platform also enforces deletion via `ALTER TABLE ... DELETE` to ensure data is removed promptly rather than waiting for background merges.

**Important constraint**: Key columns (`organization_id`, `timestamp`) cannot be updated with `ALTER TABLE ... UPDATE`. Enforcement therefore always uses `DELETE` — never `UPDATE`.

**DateTime64 parameter binding**: All timestamp comparisons wrap parameter strings in `parseDateTime64BestEffort({param:String}, 3)` to avoid `Cannot convert string to type DateTime64(3)` errors when the frontend sends ISO 8601 strings.

---

## Archival

When `archiveEnabled=true` on a policy:

- The enforcement service reads the rows scheduled for deletion from ClickHouse.
- Rows are written to `archiveDestination` (S3-compatible URI) in Parquet format.
- Only after a successful write does the `DELETE` proceed.
- On archive failure, the deletion is skipped and an error is logged. The policy's `lastEnforcedAt` is NOT updated.

S3 credentials are read from environment variables:

```env
S3_ARCHIVE_ACCESS_KEY_ID=
S3_ARCHIVE_SECRET_ACCESS_KEY=
S3_ARCHIVE_REGION=ap-southeast-1
```

---

## Configuration

| Variable | Default | Description |
|---|---|---|
| `RETENTION_SCHEDULER_ENABLED` | `true` | Toggle daily cron job |
| `RETENTION_DEFAULT_METRICS_DAYS` | `90` | Fallback if no org policy found |
| `RETENTION_DEFAULT_LOGS_DAYS` | `30` | Fallback if no org policy found |
| `RETENTION_DEFAULT_TRACES_DAYS` | `14` | Fallback if no org policy found |
| `S3_ARCHIVE_ACCESS_KEY_ID` | — | Required when any policy uses archival |
| `S3_ARCHIVE_SECRET_ACCESS_KEY` | — | Required when any policy uses archival |
| `S3_ARCHIVE_REGION` | `us-east-1` | S3 region |
| `CLICKHOUSE_DB` | `telemetryflow_db` | Database prefix for enforcement queries |

---

## Database Schema

### PostgreSQL – `retention_policies`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `name` | varchar(255) | |
| `description` | text nullable | |
| `data_type` | varchar(50) | matches `DataType` enum |
| `retention_days` | integer | >= 1 |
| `archive_enabled` | boolean | default false |
| `archive_destination` | varchar(500) nullable | S3 URI |
| `filters` | jsonb nullable | extra filter conditions |
| `is_default` | boolean | global default flag |
| `is_active` | boolean | default true |
| `organization_id` | uuid nullable | null = global |
| `last_enforced_at` | timestamptz nullable | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

Indexes:

- `IDX_retention_policies_organization_id`
- `IDX_retention_policies_org_data_type` (organization_id, data_type)
- `IDX_retention_policies_data_type_active` (data_type, is_active)
- `IDX_retention_policies_is_default` WHERE is_default = true

Migration ID range: `1717*`

---

## Module Structure (DDD Layers)

```
retention/
├── index.ts                               ← module barrel
├── retention.module.ts
├── domain/
│   ├── aggregates/
│   │   ├── RetentionPolicy.ts             ← aggregate root
│   │   └── index.ts
│   ├── events/
│   │   ├── RetentionPolicyCreated.event.ts
│   │   ├── RetentionPolicyUpdated.event.ts
│   │   ├── RetentionPolicyDeleted.event.ts
│   │   └── index.ts
│   ├── repositories/
│   │   ├── IRetentionPolicyRepository.ts  ← contract only
│   │   └── index.ts
│   └── value-objects/
│       └── index.ts
├── application/
│   ├── commands/
│   │   ├── CreateRetentionPolicy.command.ts
│   │   ├── UpdateRetentionPolicy.command.ts
│   │   ├── DeleteRetentionPolicy.command.ts
│   │   ├── EnforceRetention.command.ts
│   │   └── index.ts
│   ├── queries/
│   │   ├── GetRetentionPolicy.query.ts
│   │   ├── ListRetentionPolicies.query.ts
│   │   ├── GetRetentionStatistics.query.ts
│   │   └── index.ts
│   ├── handlers/
│   │   ├── CreateRetentionPolicy.handler.ts
│   │   ├── UpdateRetentionPolicy.handler.ts
│   │   ├── DeleteRetentionPolicy.handler.ts
│   │   ├── GetRetentionPolicy.handler.ts
│   │   ├── ListRetentionPolicies.handler.ts
│   │   └── index.ts
│   ├── dto/
│   │   ├── RetentionPolicyResponse.dto.ts
│   │   └── index.ts
│   └── services/
│       ├── RetentionEnforcement.service.ts
│       └── index.ts
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/
│   │   │   ├── RetentionPolicy.entity.ts
│   │   │   └── index.ts
│   │   ├── repositories/
│   │   │   ├── RetentionPolicy.repository.ts
│   │   │   └── index.ts
│   │   ├── migrations/
│   │   │   ├── 1717000000001-CreateRetentionPoliciesTable.ts
│   │   │   └── index.ts
│   │   ├── seeds/
│   │   │   └── index.ts
│   │   ├── RetentionPolicy.mapper.ts
│   │   └── index.ts
│   └── schedulers/
│       ├── RetentionEnforcement.scheduler.ts
│       └── index.ts
└── presentation/
    ├── controllers/
    │   ├── RetentionPolicy.controller.ts
    │   └── index.ts
    ├── dto/
    │   ├── CreateRetentionPolicy.dto.ts
    │   ├── UpdateRetentionPolicy.dto.ts
    │   ├── EnforceRetention.dto.ts
    │   └── index.ts
    └── index.ts
```

---

## Testing

### Unit Tests (Jest)

Run unit tests:
```bash
pnpm test -- --testPathPattern=retention
```

Coverage targets: domain layer >= 95%, application layer >= 90%.

Spec files:

| File | What it tests |
|---|---|
| `RetentionPolicy.spec.ts` | Aggregate create/update/validate/reconstitute |
| `CreateRetentionPolicy.spec.ts` | Handler: conflict detection, bad retention days |
| `UpdateRetentionPolicy.spec.ts` | Handler: not found, forbidden (default/cross-org) |
| `GetRetentionPolicy.spec.ts` | Handler: not found, forbidden, global policy access |
| `DeleteRetentionPolicy.spec.ts` | Handler: not found, forbidden on defaults |

### BDD / API Tests (Newman)

```bash
pnpm test:bdd:retention
```

Newman collections cover:
- Create policy → list → get → update → delete lifecycle.
- Default policy protection (expect 403).
- Manual enforcement trigger with dry-run.

---

## Sequence Diagrams

### Policy Enforcement Cycle (Scheduled)

```mermaid
sequenceDiagram
    participant Cron as RetentionEnforcementScheduler
    participant Svc as RetentionEnforcementService
    participant Repo as RetentionPolicyRepository (PG)
    participant CH as ClickHouseService

    Cron->>Svc: enforceRetention(dataType?, orgId?, dryRun=false)
    Svc->>Repo: findActivePolicies()
    Repo-->>Svc: [RetentionPolicy, ...]

    loop For each policy
        Svc->>Svc: computeThreshold(policy.retentionDays)
        alt archiveEnabled
            Svc->>CH: SELECT rows WHERE timestamp < threshold
            CH-->>Svc: rows[]
            Svc->>S3: writeParquet(rows, archiveDestination)
        end
        Svc->>CH: ALTER TABLE {db}.{table} DELETE WHERE timestamp < threshold AND organization_id = orgId
        CH-->>Svc: rows_deleted
        Svc->>Repo: save(policy with lastEnforcedAt = now)
    end

    Svc-->>Cron: EnforceRetentionResultDto[]
```

### Manual Enforcement via API

```mermaid
sequenceDiagram
    participant Client as API Client
    participant Ctrl as RetentionPolicyController
    participant Svc as RetentionEnforcementService
    participant CH as ClickHouseService

    Client->>Ctrl: POST /api/v2/retention/policies/enforce { dataType, dryRun }
    Ctrl->>Svc: enforceRetention(dataType, orgId, dryRun)
    Svc->>CH: Query ClickHouse tables
    CH-->>Svc: statistics / delete result
    Svc-->>Ctrl: EnforceRetentionResultDto
    Ctrl-->>Client: 200 { results }
```

### Create Policy Flow

```mermaid
sequenceDiagram
    participant Client as API Client
    participant Ctrl as RetentionPolicyController
    participant Bus as CommandBus
    participant Handler as CreateRetentionPolicyHandler
    participant Repo as IRetentionPolicyRepository
    participant DB as PostgreSQL

    Client->>Ctrl: POST /api/v2/retention/policies { name, dataType, retentionDays }
    Ctrl->>Bus: execute(CreateRetentionPolicyCommand)
    Bus->>Handler: execute(command)
    Handler->>Repo: existsByNameAndOrganization(name, orgId)
    Repo-->>Handler: false
    Handler->>Handler: RetentionPolicy.create(props)
    Handler->>Handler: policy.validate()
    Handler->>Repo: save(policy)
    Repo->>DB: INSERT INTO retention_policies
    Handler->>Bus: policy.commit() [publish events]
    Handler-->>Bus: policyId
    Bus-->>Ctrl: policyId
    Ctrl-->>Client: 201 { id, message }
```

---

## Error Reference

| HTTP status | When it occurs |
|---|---|
| `400 Bad Request` | `retentionDays` < 1, empty name, invalid `dataType` |
| `403 Forbidden` | Attempt to modify/delete a default policy, or cross-org access |
| `404 Not Found` | Policy ID does not exist |
| `409 Conflict` | Policy with same name already exists in the same org |
| `500 Internal Server Error` | ClickHouse unreachable during enforcement |
