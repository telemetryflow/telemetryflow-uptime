# Reporting Module - Entity Relationship Diagram

## Overview

This document describes the database schema and entity relationships for the Reporting module. The module uses two primary tables: `report_definitions` for storing report configurations and `report_executions` for tracking individual generation runs and their results.

## Entity Relationship Diagram

```mermaid
erDiagram
    ORGANIZATION ||--o{ REPORT_DEFINITION : "has many"
    USER ||--o{ REPORT_DEFINITION : "creates"
    REPORT_DEFINITION ||--o{ REPORT_EXECUTION : "generates"
    USER ||--o{ REPORT_EXECUTION : "triggers"

    REPORT_DEFINITION {
        uuid id PK
        uuid organization_id FK
        uuid created_by FK
        varchar(255) name
        text description "nullable"
        report_type type
        schedule_frequency schedule
        jsonb schedule_config
        jsonb sections
        jsonb recipients
        jsonb filters "nullable"
        boolean is_active
        varchar(50) timezone
        timestamptz last_executed_at "nullable"
        timestamptz next_execution_at "nullable"
        jsonb metadata "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    REPORT_EXECUTION {
        uuid id PK
        uuid report_definition_id FK
        uuid triggered_by FK "nullable"
        execution_status status
        schedule_frequency schedule
        timestamptz period_start
        timestamptz period_end
        jsonb result "nullable"
        jsonb summary "nullable"
        text error_message "nullable"
        integer duration_ms "nullable"
        integer retry_count
        timestamptz started_at "nullable"
        timestamptz completed_at "nullable"
        jsonb metadata "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    ORGANIZATION {
        uuid id PK
        varchar(255) name
    }

    USER {
        uuid id PK
        uuid organization_id FK
        varchar(255) email
        varchar(255) name
    }
```

## Table Descriptions

### report_definitions

The main table storing report configurations, including which sections to generate, the schedule, and who should receive the completed report.

| Column            | Type         | Description                                           |
| ----------------- | ------------ | ----------------------------------------------------- |
| id                | UUID         | Primary key                                           |
| organization_id   | UUID         | FK to `organizations.id` - owning organization        |
| created_by        | UUID         | FK to `users.id` - user who created the definition    |
| name              | VARCHAR(255) | Human-readable report name                            |
| description       | TEXT         | Optional description of the report purpose            |
| type              | ENUM         | Report type (see `report_type` enum below)            |
| schedule          | ENUM         | Schedule frequency (see `schedule_frequency` enum)    |
| schedule_config   | JSONB        | Detailed schedule configuration (see structure below) |
| sections          | JSONB        | Array of section configurations (see structure below) |
| recipients        | JSONB        | Array of email recipients (see structure below)       |
| filters           | JSONB        | Optional filters to scope report data                 |
| is_active         | BOOLEAN      | Whether scheduled generation is enabled               |
| timezone          | VARCHAR(50)  | Timezone for schedule evaluation (e.g., `UTC`)        |
| last_executed_at  | TIMESTAMPTZ  | Timestamp of the most recent execution                |
| next_execution_at | TIMESTAMPTZ  | Calculated next scheduled execution time              |
| metadata          | JSONB        | Additional metadata                                   |
| created_at        | TIMESTAMPTZ  | Record creation timestamp                             |
| updated_at        | TIMESTAMPTZ  | Record last update timestamp                          |

#### sections JSONB Structure

An array of section configurations specifying which data to include in the report.

```json
[
  {
    "sectionType": "utilization",
    "enabled": true,
    "config": {
      "includeHosts": ["host-a", "host-b"],
      "metrics": ["cpu", "memory", "disk", "network"],
      "topN": 10
    }
  },
  {
    "sectionType": "reliability",
    "enabled": true,
    "config": {
      "slaTarget": 99.9,
      "includeMonitorIds": ["uuid-1", "uuid-2"],
      "includeResponseTimes": true
    }
  },
  {
    "sectionType": "alerting",
    "enabled": true,
    "config": {
      "severityFilter": ["critical", "warning"],
      "includeEscalations": true,
      "topAlertRules": 10
    }
  },
  {
    "sectionType": "user_management",
    "enabled": false,
    "config": {
      "includeSessionAnalytics": true,
      "includeRoleDistribution": true,
      "topActiveUsers": 10
    }
  }
]
```

#### schedule_config JSONB Structure

Detailed schedule configuration extending the `schedule` enum value.

```json
{
  "frequency": "weekly",
  "dayOfWeek": 1,
  "hourUtc": 6,
  "minuteUtc": 0,
  "timezone": "UTC",
  "skipHolidays": false,
  "customCron": null
}
```

| Field        | Type        | Description                                              |
| ------------ | ----------- | -------------------------------------------------------- |
| frequency    | string      | `daily`, `weekly`, or `monthly`                          |
| dayOfWeek    | number/null | 0-6 (Sunday-Saturday), used for `weekly`                 |
| dayOfMonth   | number/null | 1-31, used for `monthly`                                 |
| hourUtc      | number      | Hour in UTC (0-23) when report should trigger            |
| minuteUtc    | number      | Minute (0-59) when report should trigger                 |
| timezone     | string      | IANA timezone identifier for display purposes            |
| skipHolidays | boolean     | Skip generation on configured holidays                   |
| customCron   | string/null | Override cron expression for advanced schedules          |

#### recipients JSONB Structure

An array of recipients who receive the completed report via email.

```json
[
  {
    "email": "ops-lead@telemetryflow.id",
    "name": "Operations Lead",
    "format": "pdf",
    "enabled": true
  },
  {
    "email": "cto@telemetryflow.id",
    "name": "CTO",
    "format": "html",
    "enabled": true
  },
  {
    "email": "team-dl@telemetryflow.id",
    "name": "Engineering Team",
    "format": "pdf",
    "enabled": false
  }
]
```

| Field   | Type    | Description                                     |
| ------- | ------- | ----------------------------------------------- |
| email   | string  | Recipient email address                         |
| name    | string  | Display name for the recipient                  |
| format  | string  | Delivery format: `pdf`, `html`, or `csv`        |
| enabled | boolean | Whether this recipient currently receives emails|

#### filters JSONB Structure

Optional filters to scope the data included in the report.

```json
{
  "workspaceIds": ["uuid-1", "uuid-2"],
  "hostIds": ["uuid-3"],
  "monitorIds": ["uuid-4", "uuid-5"],
  "tags": {
    "environment": "production",
    "region": "us-east-1"
  },
  "excludeTags": {
    "environment": "staging"
  }
}
```

| Field        | Type     | Description                                        |
| ------------ | -------- | -------------------------------------------------- |
| workspaceIds | string[] | Limit to specific workspaces                       |
| hostIds      | string[] | Limit to specific hosts (utilization section)      |
| monitorIds   | string[] | Limit to specific monitors (reliability section)   |
| tags         | object   | Include only resources matching these tags          |
| excludeTags  | object   | Exclude resources matching these tags               |

---

### report_executions

Stores individual execution records. Each time a report is generated (scheduled or manual), a new row is created. The `result` JSONB column holds the full generated report data.

| Column               | Type         | Description                                          |
| -------------------- | ------------ | ---------------------------------------------------- |
| id                   | UUID         | Primary key                                          |
| report_definition_id | UUID         | FK to `report_definitions.id`                        |
| triggered_by         | UUID         | FK to `users.id` - null for scheduled executions     |
| status               | ENUM         | Execution status (see `execution_status` enum)       |
| schedule             | ENUM         | Schedule that triggered this execution               |
| period_start         | TIMESTAMPTZ  | Start of the reporting period                        |
| period_end           | TIMESTAMPTZ  | End of the reporting period                          |
| result               | JSONB        | Full report output (see structure below)             |
| summary              | JSONB        | High-level summary metrics (see structure below)     |
| error_message        | TEXT         | Error details if execution failed                    |
| duration_ms          | INTEGER      | Execution duration in milliseconds                   |
| retry_count          | INTEGER      | Number of retry attempts (default: 0)                |
| started_at           | TIMESTAMPTZ  | When execution began processing                      |
| completed_at         | TIMESTAMPTZ  | When execution finished (success or failure)         |
| metadata             | JSONB        | Additional metadata                                  |
| created_at           | TIMESTAMPTZ  | Record creation timestamp                            |
| updated_at           | TIMESTAMPTZ  | Record last update timestamp                         |

#### result JSONB Structure

The full report output stored after successful generation.

```json
{
  "reportName": "Weekly Infrastructure Report",
  "reportType": "comprehensive",
  "periodStart": "2026-01-27T00:00:00Z",
  "periodEnd": "2026-02-03T00:00:00Z",
  "generatedAt": "2026-02-03T06:00:45Z",
  "sections": [
    {
      "sectionType": "utilization",
      "generatedAt": "2026-02-03T06:00:12Z",
      "periodStart": "2026-01-27T00:00:00Z",
      "periodEnd": "2026-02-03T00:00:00Z",
      "metrics": [
        {
          "label": "Average CPU Usage",
          "value": 42.7,
          "unit": "%",
          "trend": "up",
          "changePercent": 3.2
        },
        {
          "label": "Average Memory Usage",
          "value": 68.1,
          "unit": "%",
          "trend": "stable",
          "changePercent": 0.4
        }
      ],
      "charts": [
        {
          "chartType": "line",
          "title": "CPU Usage Over Time",
          "labels": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
          "datasets": [
            {
              "label": "Average CPU %",
              "data": [38.2, 41.5, 45.3, 44.1, 43.8, 39.7, 42.7]
            }
          ]
        }
      ],
      "tables": [
        {
          "title": "Top 10 Hosts by CPU Usage",
          "headers": ["Host", "Avg CPU %", "Peak CPU %", "Avg Memory %"],
          "rows": [
            ["prod-web-01", 78.3, 95.1, 82.4],
            ["prod-api-02", 72.1, 88.7, 71.2]
          ]
        }
      ],
      "summary": "Average CPU usage increased 3.2% week-over-week to 42.7%. Memory usage remained stable at 68.1%."
    }
  ]
}
```

#### summary JSONB Structure

High-level summary computed across all sections for quick consumption.

```json
{
  "totalSections": 4,
  "completedSections": 4,
  "failedSections": 0,
  "highlights": [
    "Overall uptime: 99.97% (above 99.9% SLA target)",
    "CPU usage trending up 3.2% week-over-week",
    "Critical alerts decreased 15% from previous period",
    "12 new users onboarded this period"
  ],
  "overallHealthScore": 92,
  "previousHealthScore": 89,
  "healthTrend": "improving"
}
```

| Field               | Type     | Description                                     |
| ------------------- | -------- | ----------------------------------------------- |
| totalSections       | number   | Number of sections requested                    |
| completedSections   | number   | Number of sections that generated successfully  |
| failedSections      | number   | Number of sections that failed                  |
| highlights          | string[] | Key takeaways across all sections               |
| overallHealthScore  | number   | Computed health score (0-100)                   |
| previousHealthScore | number   | Health score from previous period               |
| healthTrend         | string   | `improving`, `declining`, or `stable`           |

---

## Indexes

### report_definitions

```sql
CREATE INDEX idx_report_definitions_org ON report_definitions(organization_id);
CREATE INDEX idx_report_definitions_created_by ON report_definitions(created_by);
CREATE INDEX idx_report_definitions_type ON report_definitions(type);
CREATE INDEX idx_report_definitions_schedule ON report_definitions(schedule);
CREATE INDEX idx_report_definitions_active ON report_definitions(is_active);
CREATE INDEX idx_report_definitions_next_exec ON report_definitions(next_execution_at)
    WHERE is_active = true;
CREATE INDEX idx_report_definitions_org_active ON report_definitions(organization_id, is_active);
```

### report_executions

```sql
CREATE INDEX idx_report_executions_definition ON report_executions(report_definition_id);
CREATE INDEX idx_report_executions_triggered_by ON report_executions(triggered_by)
    WHERE triggered_by IS NOT NULL;
CREATE INDEX idx_report_executions_status ON report_executions(status);
CREATE INDEX idx_report_executions_definition_status ON report_executions(report_definition_id, status);
CREATE INDEX idx_report_executions_created_at ON report_executions(created_at);
CREATE INDEX idx_report_executions_definition_created ON report_executions(report_definition_id, created_at DESC);
CREATE INDEX idx_report_executions_period ON report_executions(period_start, period_end);
```

---

## Enums

### report_type

```sql
CREATE TYPE report_type AS ENUM (
    'utilization',
    'reliability',
    'alerting',
    'user_management',
    'comprehensive'
);
```

### schedule_frequency

```sql
CREATE TYPE schedule_frequency AS ENUM (
    'daily',
    'weekly',
    'monthly'
);
```

### execution_status

```sql
CREATE TYPE execution_status AS ENUM (
    'pending',
    'running',
    'completed',
    'partially_completed',
    'failed',
    'cancelled'
);
```

---

## Relationships Summary

| Relationship                     | Type | Description                                           |
| -------------------------------- | ---- | ----------------------------------------------------- |
| Organization -> ReportDefinition | 1:N  | Organization owns report definitions                  |
| User -> ReportDefinition         | 1:N  | User creates report definitions                       |
| ReportDefinition -> ReportExecution | 1:N  | Definition generates many executions over time      |
| User -> ReportExecution          | 1:N  | User optionally triggers manual executions            |

---

## Data Retention

Report execution records follow configurable retention policies:

- **Execution metadata**: Retained for the configured `REPORT_RETENTION_DAYS` (default 90 days)
- **Result JSONB**: Large result payloads may be archived to object storage after 30 days, with a reference stored in the `metadata` column
- **Failed executions**: Retained for 30 days for debugging, then pruned
- **Report definitions**: Retained indefinitely until explicitly deleted by the user

### Cleanup Strategy

```sql
-- Prune completed executions older than retention period
DELETE FROM report_executions
WHERE status IN ('completed', 'partially_completed')
  AND created_at < NOW() - INTERVAL '90 days';

-- Prune failed executions older than 30 days
DELETE FROM report_executions
WHERE status = 'failed'
  AND created_at < NOW() - INTERVAL '30 days';
```
