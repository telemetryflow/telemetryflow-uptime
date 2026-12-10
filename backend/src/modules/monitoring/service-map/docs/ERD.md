# Service Map Module - Entity Relationship Diagram

## Overview

This document describes the database schema and entity relationships for the Service Map module.

## Entity Relationship Diagram

```mermaid
erDiagram
    ORGANIZATION ||--o{ SERVICE_MAP_SERVICE : "has many"
    WORKSPACE ||--o{ SERVICE_MAP_SERVICE : "contains"
    SERVICE_MAP_SERVICE ||--o{ SERVICE_MAP_DEPENDENCY : "source"
    SERVICE_MAP_SERVICE ||--o{ SERVICE_MAP_DEPENDENCY : "target"
    SERVICE_MAP_SERVICE ||--o{ SERVICE_MAP_METRIC : "generates"

    SERVICE_MAP_SERVICE {
        uuid id PK
        uuid organization_id FK
        uuid workspace_id FK "nullable"
        varchar(255) name
        service_type type
        service_status status
        varchar(100) version "nullable"
        text description "nullable"
        text endpoint "nullable"
        varchar(255) namespace "nullable"
        varchar(100) environment "nullable"
        jsonb tags
        jsonb metadata "nullable"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at "nullable"
    }

    SERVICE_MAP_DEPENDENCY {
        uuid id PK
        uuid source_service_id FK
        uuid target_service_id FK
        dependency_type type
        dependency_status status
        varchar(50) protocol "nullable"
        decimal latency_ms "nullable"
        decimal error_rate "nullable"
        decimal request_rate "nullable"
        jsonb metadata "nullable"
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at "nullable"
    }

    SERVICE_MAP_METRIC {
        uuid id PK
        uuid service_id FK
        decimal health_score
        decimal uptime
        decimal avg_latency
        decimal error_rate
        decimal request_rate
        timestamptz timestamp
        uuid organization_id FK
        timestamptz created_at
    }

    ORGANIZATION {
        uuid id PK
        varchar(255) name
    }

    WORKSPACE {
        uuid id PK
        uuid organization_id FK
        varchar(255) name
    }
```

## Table Descriptions

### service_map_services

The main table storing service configurations and current state.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| organization_id | UUID | Owning organization |
| workspace_id | UUID | Owning workspace (nullable) |
| name | VARCHAR(255) | Service display name |
| type | ENUM | Service type (api, database, cache, queue, etc.) |
| status | ENUM | Current status (healthy, degraded, down, unknown) |
| version | VARCHAR(100) | Service version |
| description | TEXT | Service description |
| endpoint | TEXT | Service endpoint URL |
| namespace | VARCHAR(255) | Kubernetes namespace or logical grouping |
| environment | VARCHAR(100) | Environment (prod, staging, dev) |
| tags | JSONB | Array of tags for filtering |
| metadata | JSONB | Additional custom data |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |
| deleted_at | TIMESTAMPTZ | Deletion timestamp (soft delete) |

### service_map_dependencies

Stores dependency relationships between services.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| source_service_id | UUID | Service making the call |
| target_service_id | UUID | Service being called |
| type | ENUM | Dependency type (sync, async, database, cache, queue) |
| status | ENUM | Dependency status (active, inactive, failed) |
| protocol | VARCHAR(50) | Communication protocol (http, grpc, amqp, etc.) |
| latency_ms | DECIMAL | Average latency in milliseconds |
| error_rate | DECIMAL | Error rate percentage |
| request_rate | DECIMAL | Requests per second |
| metadata | JSONB | Additional data |
| organization_id | UUID | Owning organization |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |
| deleted_at | TIMESTAMPTZ | Deletion timestamp (soft delete) |

### service_map_metrics (Time-Series)

Stores service health metrics. This table grows rapidly and should be partitioned by time.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| service_id | UUID | Reference to service |
| health_score | DECIMAL | Health score (0-100) |
| uptime | DECIMAL | Uptime percentage |
| avg_latency | DECIMAL | Average latency in ms |
| error_rate | DECIMAL | Error rate percentage |
| request_rate | DECIMAL | Requests per second |
| timestamp | TIMESTAMPTZ | Metric timestamp |
| organization_id | UUID | Owning organization |
| created_at | TIMESTAMPTZ | Record creation timestamp |

## Indexes

### service_map_services

```sql
CREATE INDEX idx_services_org ON service_map_services(organization_id);
CREATE INDEX idx_services_workspace ON service_map_services(workspace_id);
CREATE INDEX idx_services_type ON service_map_services(type);
CREATE INDEX idx_services_status ON service_map_services(status);
CREATE INDEX idx_services_namespace ON service_map_services(namespace);
CREATE INDEX idx_services_environment ON service_map_services(environment);
CREATE INDEX idx_services_org_status ON service_map_services(organization_id, status);
```

### service_map_dependencies

```sql
CREATE INDEX idx_dependencies_source ON service_map_dependencies(source_service_id);
CREATE INDEX idx_dependencies_target ON service_map_dependencies(target_service_id);
CREATE INDEX idx_dependencies_org ON service_map_dependencies(organization_id);
CREATE INDEX idx_dependencies_status ON service_map_dependencies(status);
```

### service_map_metrics

```sql
CREATE INDEX idx_metrics_service ON service_map_metrics(service_id);
CREATE INDEX idx_metrics_service_time ON service_map_metrics(service_id, timestamp DESC);
CREATE INDEX idx_metrics_org ON service_map_metrics(organization_id);
CREATE INDEX idx_metrics_timestamp ON service_map_metrics(timestamp);
```

## Enums

### service_type

```sql
CREATE TYPE service_type AS ENUM (
    'api',
    'database',
    'cache',
    'queue',
    'external',
    'frontend',
    'backend',
    'microservice'
);
```

### service_status

```sql
CREATE TYPE service_status AS ENUM (
    'healthy',
    'degraded',
    'down',
    'unknown'
);
```

### dependency_type

```sql
CREATE TYPE dependency_type AS ENUM (
    'sync',
    'async',
    'database',
    'cache',
    'queue'
);
```

### dependency_status

```sql
CREATE TYPE dependency_status AS ENUM (
    'active',
    'inactive',
    'failed'
);
```

## Data Retention

The `service_map_metrics` table should implement data retention policies:

- **Raw data**: Keep for 7-30 days depending on plan
- **Hourly aggregates**: Keep for 90 days
- **Daily aggregates**: Keep for 2 years

Consider using TimescaleDB or PostgreSQL table partitioning for efficient time-series storage.
