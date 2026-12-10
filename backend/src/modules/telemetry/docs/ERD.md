# Telemetry Module - Entity Relationship Diagram

## Overview

This ERD represents the Telemetry module entities and their relationships in the TelemetryFlow Uptime. The module uses ClickHouse for time-series data storage.

## Entities

- **Log**: Log records with structured labels and body
- **Metric**: Time-series metrics with labels
- **Trace**: Distributed trace spans
- **Exemplar**: Metric exemplars with trace links
- **TelemetrySource**: Data source configurations (PostgreSQL)
- **RetentionPolicy**: Data retention rules (PostgreSQL)

## Entity Relationship Diagram

```mermaid
erDiagram
    Log ||--o| Trace : "linked via trace_id"
    Metric ||--o{ Exemplar : "has exemplars"
    Exemplar ||--o| Trace : "links to trace"
    Trace ||--o{ Span : "contains"

    Log {
        DateTime timestamp
        String trace_id
        String span_id
        String severity_text
        Int8 severity_number
        String service_name
        String service_namespace
        Map labels
        String body
        Map attributes
        String tenant_id
        String organization_id
    }

    Metric {
        DateTime timestamp
        String name
        Float64 value
        Map labels
        String type "gauge|counter|histogram|summary"
        String tenant_id
        String organization_id
    }

    Trace {
        String trace_id PK
        DateTime start_time
        DateTime end_time
        Int64 duration_ns
        String service_name
        String status_code
        Int32 span_count
        String tenant_id
        String organization_id
    }

    Span {
        String trace_id FK
        String span_id PK
        String parent_span_id FK
        String name
        String kind
        DateTime start_time
        DateTime end_time
        Int64 duration_ns
        String status_code
        String status_message
        Map attributes
        Array events
        Array links
    }

    Exemplar {
        DateTime timestamp
        String metric_name
        Float64 value
        String trace_id FK
        String span_id FK
        Map labels
        String tenant_id
        String organization_id
    }

    TelemetrySource {
        uuid id PK
        varchar name
        varchar type "prometheus|loki|tempo|otlp"
        jsonb config
        boolean is_active
        uuid organization_id FK
        timestamp created_at
        timestamp updated_at
    }

    RetentionPolicy {
        uuid id PK
        varchar name
        varchar signal_type "logs|metrics|traces"
        integer retention_days
        jsonb filters
        uuid organization_id FK
        timestamp created_at
        timestamp updated_at
    }

    Organization ||--o{ Log : "owns"
    Organization ||--o{ Metric : "owns"
    Organization ||--o{ Trace : "owns"
    Organization ||--o{ TelemetrySource : "configures"
    Organization ||--o{ RetentionPolicy : "defines"
```

## ClickHouse Table Schemas

### logs Table

```sql
CREATE TABLE logs (
    timestamp DateTime64(9),
    trace_id String,
    span_id String,
    severity_text LowCardinality(String),
    severity_number Int8,
    service_name LowCardinality(String),
    service_namespace LowCardinality(String),
    labels Map(String, String),
    body String,
    attributes Map(String, String),
    tenant_id LowCardinality(String),
    organization_id LowCardinality(String)
) ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (organization_id, tenant_id, service_name, timestamp)
TTL timestamp + INTERVAL 30 DAY;
```

### metrics Table

```sql
CREATE TABLE metrics (
    timestamp DateTime64(3),
    name LowCardinality(String),
    value Float64,
    labels Map(String, String),
    type LowCardinality(String),
    tenant_id LowCardinality(String),
    organization_id LowCardinality(String)
) ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (organization_id, tenant_id, name, timestamp)
TTL timestamp + INTERVAL 90 DAY;
```

### traces Table

```sql
CREATE TABLE traces (
    trace_id String,
    span_id String,
    parent_span_id String,
    name LowCardinality(String),
    kind LowCardinality(String),
    start_time DateTime64(9),
    end_time DateTime64(9),
    duration_ns Int64,
    status_code LowCardinality(String),
    status_message String,
    service_name LowCardinality(String),
    attributes Map(String, String),
    events Array(Tuple(timestamp DateTime64(9), name String, attributes Map(String, String))),
    links Array(Tuple(trace_id String, span_id String, attributes Map(String, String))),
    tenant_id LowCardinality(String),
    organization_id LowCardinality(String)
) ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(start_time)
ORDER BY (organization_id, tenant_id, service_name, trace_id, span_id)
TTL start_time + INTERVAL 14 DAY;
```

### exemplars Table

```sql
CREATE TABLE exemplars (
    timestamp DateTime64(3),
    metric_name LowCardinality(String),
    value Float64,
    trace_id String,
    span_id String,
    labels Map(String, String),
    tenant_id LowCardinality(String),
    organization_id LowCardinality(String)
) ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (organization_id, tenant_id, metric_name, timestamp)
TTL timestamp + INTERVAL 7 DAY;
```

## Cardinality Summary

### One-to-Many Relationships

- **Organization → Log**: One organization has many logs (1:N)
- **Organization → Metric**: One organization has many metrics (1:N)
- **Organization → Trace**: One organization has many traces (1:N)
- **Trace → Span**: One trace has many spans (1:N)
- **Metric → Exemplar**: One metric has many exemplars (1:N)

### Cross-Reference Relationships

- **Log ↔ Trace**: Logs linked to traces via trace_id
- **Exemplar ↔ Trace**: Exemplars link to specific trace spans

## Indexes

### ClickHouse Indexes

- Primary key ordering provides efficient range scans
- Partition by date for TTL and efficient data management
- LowCardinality for high-efficiency string storage

### PostgreSQL Indexes

- TelemetrySource: (organization_id, type)
- RetentionPolicy: (organization_id, signal_type)

## Data Retention

| Signal Type | Default Retention | Configurable |
| ----------- | ----------------- | ------------ |
| Logs        | 30 days           | Yes          |
| Metrics     | 90 days           | Yes          |
| Traces      | 14 days           | Yes          |
| Exemplars   | 7 days            | Yes          |

## Entity Counts (Estimated)

- **Logs**: 1M-100M per day per organization
- **Metrics**: 10K-1M series per organization
- **Traces**: 100K-10M spans per day per organization
- **Exemplars**: 10K-100K per day per organization
