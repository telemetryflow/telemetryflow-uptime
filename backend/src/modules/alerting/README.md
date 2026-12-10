# Alerting Module

The Alerting module provides rule-based alerting for TelemetryFlow, covering alert rule lifecycle management, multi-condition evaluation, severity classification, notification channel dispatch, silence and acknowledgement workflows, and a curated rules library spanning 14+ infrastructure categories.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [DDD Layer Structure](#ddd-layer-structure)
4. [Domain Model](#domain-model)
5. [Alert Rule Lifecycle](#alert-rule-lifecycle)
6. [Alert Instances](#alert-instances)
7. [Conditions and Severity](#conditions-and-severity)
8. [TFQL Query Support](#tfql-query-support)
9. [Notification Channels](#notification-channels)
10. [Rules Library](#rules-library)
11. [Evaluation Scheduler](#evaluation-scheduler)
12. [Database Schema](#database-schema)
13. [Migrations](#migrations)
14. [Seeds](#seeds)
15. [API Reference](#api-reference)
16. [Caching Strategy](#caching-strategy)
17. [Testing](#testing)
18. [Environment Variables](#environment-variables)
19. [Module Dependencies](#module-dependencies)

---

## Overview

The Alerting module enables platform operators and tenants to:

- Define alert rules with one or more metric conditions
- Evaluate rules on a configurable interval against ClickHouse metrics
- Fire alert instances with severity (CRITICAL, WARNING, INFO)
- Acknowledge, resolve, and silence active alert instances
- Route notifications to multiple channels (email, Slack, PagerDuty, webhook, etc.)
- Browse a built-in rules library covering Kubernetes, databases, queues, host hardware, and more
- Validate TFQL queries before saving them as alert conditions
- Query alert statistics (total, firing, acknowledged, resolved)

---

## Architecture

The module follows Domain-Driven Design (DDD) with CQRS:

```
alerting/
├── domain/           # Aggregates, value objects, events, repository interfaces, rules library
├── application/      # Commands, queries, handlers, application services
├── infrastructure/   # TypeORM entities, repositories, scheduler, notification sender
└── presentation/     # Controllers, DTOs
```

---

## DDD Layer Structure

### domain/

| Path | Purpose |
|------|---------|
| `aggregates/AlertRule.ts` | Alert rule root aggregate |
| `aggregates/AlertInstance.ts` | A single firing alert instance |
| `value-objects/AlertRuleId.ts` | UUID identity wrapper |
| `value-objects/AlertCondition.ts` | Immutable condition value object |
| `value-objects/QueryDefinition.ts` | TFQL/PromQL query definition |
| `events/AlertTriggered.event.ts` | Emitted when an alert fires |
| `events/AlertAcknowledged.event.ts` | Emitted when an alert is acknowledged |
| `events/AlertResolved.event.ts` | Emitted when an alert resolves |
| `repositories/IAlertRuleRepository.ts` | Rule repository contract |
| `repositories/IAlertInstanceRepository.ts` | Instance repository contract |
| `rules-library/` | Built-in alert rule catalogue |

### application/

| Path | Purpose |
|------|---------|
| `commands/` | Write-side command definitions |
| `queries/` | Read-side query definitions |
| `handlers/` | Command and query handlers |
| `dto/AlertRule.dto.ts` | AlertRule response DTO |
| `dto/AlertInstance.dto.ts` | AlertInstance response DTO |
| `services/NotificationChannel.service.ts` | Channel configuration service |
| `services/TfqlValidation.service.ts` | TFQL query validation |

### infrastructure/

| Path | Purpose |
|------|---------|
| `entities/AlertRule.entity.ts` | TypeORM entity for `alert_rules` |
| `entities/AlertInstance.entity.ts` | TypeORM entity for `alert_instances` |
| `entities/NotificationChannel.entity.ts` | TypeORM entity for `notification_channels` |
| `repositories/AlertRule.repository.ts` | Concrete TypeORM repository |
| `repositories/AlertInstance.repository.ts` | Concrete TypeORM repository |
| `schedulers/AlertEvaluation.scheduler.ts` | Cron-based rule evaluation |
| `services/NotificationSender.ts` | Dispatcher to external channels |
| `persistence/migrations/` | PostgreSQL migrations |
| `persistence/seeds/` | Seed data |

### presentation/

| Path | Purpose |
|------|---------|
| `controllers/AlertRules.controller.ts` | CRUD + enable/disable endpoints |
| `controllers/AlertInstances.controller.ts` | Alert instance actions |
| `controllers/NotificationChannels.controller.ts` | Channel CRUD |
| `dto/` | Request and response DTOs |

---

## Domain Model

### AlertRule Aggregate

The `AlertRule` aggregate manages the configuration of a single alert rule:

```typescript
class AlertRule {
  static create(params: CreateAlertRuleParams): AlertRule
  static reconstitute(props: AlertRuleProps): AlertRule

  enable(): void
  disable(): void
  update(params: UpdateAlertRuleParams): void
  trigger(instanceId: string, values: Record<string, number>): void
  pullDomainEvents(): DomainEvent[]
}
```

**Properties:**
- `id` — AlertRuleId (UUID wrapper)
- `organizationId` — Multi-tenant scope
- `name` — Human-readable name (unique per org)
- `severity` — CRITICAL | WARNING | INFO
- `conditions` — List of AlertCondition value objects
- `notificationChannels` — Channel references with `sendOnResolve` flag
- `enabled` — Active flag
- `state` — ok | pending | alerting | no_data | error
- `evaluationInterval` — Duration string e.g. `"1m"`, `"5m"`
- `forDuration` — Time the condition must be sustained before firing (e.g. `"5m"`)
- `queryLanguage` — `tfql` | `promql` | `clickhouse_sql`
- `queryString` — Raw TFQL query string (if using TFQL mode)
- `queryTarget` — metrics | logs | traces | etc.
- `sourceType` — ui_builder | tfql

### AlertInstance Aggregate

An `AlertInstance` represents a single firing event from an alert rule:

```typescript
class AlertInstance {
  acknowledge(userId: string, comment?: string): void
  resolve(userId: string, comment?: string): void
  silence(until: Date, userId: string): void
  pullDomainEvents(): DomainEvent[]
}
```

**Properties:**
- `id` — UUID
- `alertRuleId` — Parent rule
- `organizationId` — Tenant scope
- `severity` — Inherited from rule at firing time
- `status` — firing | acknowledged | resolved | silenced
- `firedAt` — When the condition first crossed the threshold
- `resolvedAt` — When the condition returned to normal
- `acknowledgedAt` — When a user acknowledged
- `acknowledgedBy` — User ID
- `silencedUntil` — Silence expiry

---

## Alert Rule Lifecycle

```
                    [Rule Created]
                          |
                     enabled = true
                     state = "ok"
                          |
                   Evaluation tick
                     /         \
             condition         condition
              normal             breached
                |                   |
           state = "ok"     pendingCount++
                              (for forDuration)
                                    |
                              pending >= threshold
                                    |
                            state = "alerting"
                            AlertInstance created
                            AlertTriggered event
                                    |
                            Notification dispatched
                                    |
                          [Acknowledged / Resolved / Silenced]
```

---

## Alert Instances

### Status Transitions

| From | To | Trigger |
|------|----|---------|
| `firing` | `acknowledged` | User calls acknowledge |
| `firing` / `acknowledged` | `resolved` | Condition no longer breached |
| `firing` | `silenced` | User silences until a future time |
| `silenced` | `firing` | Silence expires and condition still breached |

### Statistics

`GET /api/v2/alert-instances/stats` returns:
- `total` — all instances in the org
- `firing` — currently active
- `acknowledged` — user-acknowledged but not resolved
- `resolved` — auto or manually resolved
- `silenced` — temporarily suppressed

---

## Conditions and Severity

### AlertCondition Value Object

Each rule can have multiple conditions. All conditions must be met simultaneously for the rule to fire.

```typescript
interface AlertConditionProps {
  metric: string;           // e.g. "k8s.pod.cpu.usage"
  aggregation: ConditionAggregation; // avg | sum | min | max | count | rate | p50 | p90 | p95 | p99 | last
  operator: ConditionOperator;       // gt | gte | lt | lte | eq | neq | contains | regex | is_null | is_not_null
  threshold: number;
  duration: string;         // e.g. "5m"
  labels?: Record<string, string>;
}
```

### AlertSeverity

| Value | Meaning | Notification priority |
|-------|---------|----------------------|
| `critical` | Service outage or data loss risk | Immediate — PagerDuty, phone |
| `warning` | Degraded performance | Standard — email, Slack |
| `info` | Informational threshold | Low — Slack only |

---

## TFQL Query Support

Alert rules can use TFQL (TelemetryFlow Query Language) expressions instead of the UI condition builder:

```tfql
FETCH metrics WHERE metric_name = 'system.cpu.usage' AND organization_id = '{org}'
| AGGREGATE avg(value) BY instance_id
| FILTER avg > 85
```

Validation endpoint: `POST /api/v2/alert-rules/validate-tfql`

Supported `queryTarget` values:
- `metrics` — ClickHouse metrics table
- `logs` — ClickHouse logs table
- `traces` — ClickHouse traces table
- `exemplars` — ClickHouse exemplars table
- `correlations` — ClickHouse correlations table
- `agents` — PostgreSQL agent instances
- `kubernetes` — Kubernetes metrics
- `database` — Database monitoring metrics
- `cache` — Cache monitoring metrics
- `queue` — Queue monitoring metrics
- `uptime` — Uptime check results
- `network` — Network metrics

---

## Notification Channels

The module supports multiple channel types:

| Type | Protocol | Config fields |
|------|----------|---------------|
| `email` | SMTP | host, port, from, recipients |
| `slack` | Webhook | webhookUrl, channel |
| `pagerduty` | Events API v2 | integrationKey, severity mapping |
| `webhook` | HTTP POST | url, headers, method |
| `telegram` | Bot API | botToken, chatId |
| `opsgenie` | REST API | apiKey, region |
| `victorops` | REST API | apiKey, routingKey |
| `teams` | Webhook | webhookUrl |

Channels can be marked as `isDefault = true` to receive all org-level alerts without explicit rule assignment.

### Notification Routing

1. Alert rule fires → `AlertTriggeredEvent` published
2. `NotificationSender` loads channels from `notificationChannels` on the rule
3. Each channel type is dispatched concurrently
4. Failures are logged but do not block other channels
5. `sendOnResolve` flag controls whether a recovery notification is sent

---

## Rules Library

The built-in rules library provides pre-configured alert templates across 14 categories:

| Category | Path | Examples |
|----------|------|---------|
| Alertmanager | `categories/alertmanager/` | Alertmanager errors, silence expiry |
| ClickHouse | `categories/clickhouse/` | Replication lag, query errors |
| Containers | `categories/containers/` | Container CPU/memory limits |
| Databases | `categories/databases/` | Connection pool exhaustion, slow queries |
| Etcd | `categories/etcd/` | Leader election failures, latency |
| Host Hardware | `categories/host-hardware/` | CPU, memory, disk, temperature |
| Kubernetes | `categories/kubernetes/` | Pod crash loops, node pressure |
| Message Queues | `categories/message-queues/` | Consumer lag, dead letter queue |
| Network Security | `categories/network-security/` | Port scans, unusual egress |
| Observability | `categories/observability/` | Agent down, collector errors |
| Storage | `categories/storage/` | Disk fill rate, inode exhaustion |
| TFO-Agent | `categories/tfo-agent/` | Agent heartbeat, collection failures |
| TFO-Collector | `categories/tfo-collector/` | Collector dropped spans |
| Web Servers | `categories/web-servers/` | 5xx error rate, P99 latency |

Rules are accessible via the `/api/v2/alert-rules/library` endpoint with category filtering.

---

## Evaluation Scheduler

The `AlertEvaluationScheduler` runs on a configurable cron interval (default: every minute).

For each enabled alert rule:
1. Load the rule from the repository
2. Execute the query expression against ClickHouse (or the appropriate data source)
3. Evaluate all conditions against the aggregated value
4. If conditions are breached for `forDuration`, fire a new `AlertInstance`
5. If a previously firing instance is now resolved, mark it resolved
6. Publish domain events for any state changes

The scheduler is distributed-safe: each pod processes a subset of rules to avoid duplicate firing.

---

## Database Schema

### alert_rules

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | Primary key |
| organization_id | UUID | FK to organizations |
| workspace_id | UUID | Optional |
| name | VARCHAR(255) | Unique per org |
| description | TEXT | |
| severity | VARCHAR | critical / warning / info |
| conditions | JSONB | Array of AlertConditionProps |
| notification_channels | JSONB | Array of NotificationChannelRef |
| labels | JSONB | Key-value labels |
| annotations | JSONB | Key-value annotations |
| enabled | BOOLEAN | Active flag |
| state | VARCHAR | ok / pending / alerting / no_data / error |
| evaluation_interval | VARCHAR | Duration string |
| for_duration | VARCHAR | Sustained breach duration |
| mute_timings | TEXT[] | Mute window names |
| last_evaluated_at | TIMESTAMP | Last evaluation run |
| last_triggered_at | TIMESTAMP | Last firing time |
| created_by | UUID | FK to users |
| query_language | VARCHAR | tfql / promql / clickhouse_sql |
| query_string | TEXT | Raw TFQL expression |
| query_target | VARCHAR | metrics / logs / traces / etc. |
| source_type | VARCHAR | ui_builder / tfql |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |
| deleted_at | TIMESTAMP | Soft delete |

### alert_instances

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | Primary key |
| alert_rule_id | UUID | FK to alert_rules |
| organization_id | UUID | |
| severity | VARCHAR | Inherited from rule |
| status | VARCHAR | firing / acknowledged / resolved / silenced |
| fired_at | TIMESTAMP | |
| resolved_at | TIMESTAMP | Nullable |
| acknowledged_at | TIMESTAMP | Nullable |
| acknowledged_by | UUID | Nullable |
| acknowledgement_comment | TEXT | Nullable |
| silenced_until | TIMESTAMP | Nullable |
| labels | JSONB | Metric labels at firing time |
| values | JSONB | Metric values at firing time |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### notification_channels

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | Primary key |
| organization_id | UUID | |
| name | VARCHAR | Unique per org |
| type | VARCHAR | email / slack / pagerduty / etc. |
| config | JSONB | Channel-specific config |
| enabled | BOOLEAN | |
| is_default | BOOLEAN | Receive all org alerts |
| created_by | UUID | |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |
| deleted_at | TIMESTAMP | Soft delete |

---

## Migrations

| File | Description |
|------|-------------|
| `1710000000001-CreateAlertingTables.ts` | alert_rules, alert_instances, notification_channels |
| `1710000000010-AddTfqlToAlertRules.ts` | TFQL columns: query_language, query_string, query_target, source_type |
| `1710000000011-AddIsDefaultToNotificationChannels.ts` | is_default column |
| `1710000000012-ExtendAlertRulesQueryTarget.ts` | Expands CHECK constraint on query_target |

All migrations implement non-empty `up()` and `down()` methods.

---

## Seeds

| File | Content |
|------|---------|
| `01-AlertRulesSeed.ts` | Infrastructure and SSL certificate alert rules |
| `02-NotificationChannelsSeed.ts` | Default notification channels for all types |
| `03-AlertInstancesSeed.ts` | Sample firing alert instances for demo mode |

---

## API Reference

All endpoints are under `/api/v2/`. JWT authentication required.

### Alert Rules

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | `/alert-rules` | `alerting:rules:create` | Create alert rule |
| GET | `/alert-rules` | `alerting:rules:read` | List alert rules |
| GET | `/alert-rules/:id` | `alerting:rules:read` | Get rule by ID |
| PATCH | `/alert-rules/:id` | `alerting:rules:update` | Update rule |
| POST | `/alert-rules/:id/enable` | `alerting:rules:update` | Enable rule |
| POST | `/alert-rules/:id/disable` | `alerting:rules:update` | Disable rule |
| DELETE | `/alert-rules/:id` | `alerting:rules:delete` | Delete rule |
| GET | `/alert-rules/library` | `alerting:rules:read` | Browse rules library |
| POST | `/alert-rules/validate-tfql` | `alerting:rules:read` | Validate TFQL query |

### Alert Instances

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| GET | `/alert-instances` | `alerting:instances:read` | List instances |
| GET | `/alert-instances/stats` | `alerting:instances:read` | Statistics summary |
| GET | `/alert-instances/:id` | `alerting:instances:read` | Get instance |
| POST | `/alert-instances/:id/acknowledge` | `alerting:instances:update` | Acknowledge |
| POST | `/alert-instances/:id/resolve` | `alerting:instances:update` | Resolve |
| POST | `/alert-instances/:id/silence` | `alerting:instances:update` | Silence |

### Notification Channels

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | `/notification-channels` | `alerting:channels:create` | Create channel |
| GET | `/notification-channels` | `alerting:channels:read` | List channels |
| GET | `/notification-channels/defaults` | `alerting:channels:read` | Get default channel IDs |
| PUT | `/notification-channels/defaults` | `alerting:channels:update` | Set default channels |
| GET | `/notification-channels/:id` | `alerting:channels:read` | Get channel |
| PATCH | `/notification-channels/:id` | `alerting:channels:update` | Update channel |
| POST | `/notification-channels/:id/enable` | `alerting:channels:update` | Enable |
| POST | `/notification-channels/:id/disable` | `alerting:channels:update` | Disable |
| POST | `/notification-channels/:id/test` | `alerting:channels:update` | Send test notification |
| DELETE | `/notification-channels/:id` | `alerting:channels:delete` | Delete |

---

## Caching Strategy

Alert rule state is not cached (must be current for evaluation). Alert statistics are cached:

| Key | TTL | Invalidated by |
|-----|-----|---------------|
| `tf:cache:alerting:stats:{orgId}` | 30s | AlertTriggered, AlertResolved |
| `tf:cache:alerting:rules:{orgId}` | 60s | Rule create/update/delete |

---

## Testing

Test coverage requirements:
- Domain layer: 95%
- Application layer: 90%
- Infrastructure layer: 85%
- Presentation layer: 85%

Run tests:
```bash
pnpm test --testPathPattern=alerting
```

Spec files in `__tests__/`:
- `AlertRule.spec.ts` — Aggregate lifecycle (create, enable, disable)
- `AlertRuleId.spec.ts` — Value object tests
- `AlertCondition.spec.ts` — Condition value object with operator/aggregation variants
- `CreateAlertRule.handler.spec.ts` — Command handler with duplicate check and condition validation
- `AcknowledgeAlert.handler.spec.ts` — Acknowledge with org isolation checks

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_HOST` | `localhost` | PostgreSQL host |
| `POSTGRES_DB` | `telemetryflow` | PostgreSQL database |
| `CLICKHOUSE_HOST` | `localhost` | ClickHouse host for query evaluation |
| `CLICKHOUSE_DB` | `telemetryflow_db` | ClickHouse database |
| `ALERT_EVALUATION_INTERVAL` | `60000` | Evaluation cron interval in ms |
| `SMTP_HOST` | — | SMTP host for email notifications |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_USER` | — | SMTP username |
| `SMTP_PASS` | — | SMTP password |
| `SLACK_DEFAULT_WEBHOOK` | — | Default Slack webhook URL |

---

## Module Dependencies

| Module | Reason |
|--------|--------|
| `ClickHouseModule` | Metric query evaluation |
| `NotificationModule` | Email dispatch |
| `CacheModule` | Statistics caching |
| `CqrsModule` | Command/query bus |
| `ScheduleModule` | Cron evaluation |

Domain events published:

| Event | Consumer |
|-------|---------|
| `AlertTriggeredEvent` | NotificationSender, audit log |
| `AlertAcknowledgedEvent` | Audit log |
| `AlertResolvedEvent` | NotificationSender (if sendOnResolve), audit log |
