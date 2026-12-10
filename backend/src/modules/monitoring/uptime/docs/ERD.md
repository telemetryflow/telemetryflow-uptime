# Uptime Module - Entity Relationship Diagram

## Overview

This document describes the database schema and entity relationships for the Uptime Monitoring module.

## Entity Relationship Diagram

```mermaid
erDiagram
    ORGANIZATION ||--o{ UPTIME_MONITOR : "has many"
    ORGANIZATION ||--o{ UPTIME_MONITOR_GROUP : "has many"
    WORKSPACE ||--o{ UPTIME_MONITOR : "contains"
    UPTIME_MONITOR_GROUP ||--o{ UPTIME_MONITOR : "groups"
    UPTIME_MONITOR ||--o{ UPTIME_CHECK : "generates"

    UPTIME_MONITOR {
        uuid id PK
        uuid organization_id FK
        uuid workspace_id FK
        uuid group_id FK "nullable"
        varchar(255) name
        text description "nullable"
        monitor_type type
        varchar(2048) url "nullable"
        varchar(255) host "nullable"
        integer port "nullable"
        integer interval
        integer timeout
        integer retries
        monitor_status status
        boolean is_active
        http_method http_method "nullable"
        jsonb http_headers "nullable"
        text http_body "nullable"
        jsonb expected_status_codes
        boolean follow_redirects
        integer max_redirects
        boolean validate_ssl
        varchar(50) keyword_type "nullable"
        jsonb keywords
        boolean keyword_case_sensitive
        varchar(255) json_query_path "nullable"
        varchar(50) json_query_operator "nullable"
        text json_query_expected "nullable"
        auth_method auth_method "nullable"
        varchar(255) auth_username "nullable"
        text auth_password "nullable"
        text auth_token "nullable"
        varchar(255) auth_api_key_header "nullable"
        text auth_api_key_value "nullable"
        text auth_oauth2_token_url "nullable"
        text auth_oauth2_client_id "nullable"
        text auth_oauth2_client_secret "nullable"
        text auth_certificate "nullable"
        text auth_private_key "nullable"
        text database_connection_string "nullable"
        text database_query "nullable"
        text database_expected_value "nullable"
        integer database_max_connections "nullable"
        dns_record_type dns_record_type "nullable"
        varchar(255) dns_expected_ip "nullable"
        varchar(255) dns_resolver "nullable"
        boolean ssl_check_expiry
        integer ssl_expiry_threshold_days
        boolean ssl_notify_on_expiry
        jsonb notification_channels
        integer alert_after_failures
        boolean notify_on_recovery
        integer recovery_period
        boolean maintenance_mode
        timestamptz maintenance_start "nullable"
        timestamptz maintenance_end "nullable"
        jsonb check_regions
        jsonb tags
        jsonb metadata "nullable"
        timestamptz last_check_at "nullable"
        monitor_status last_check_status "nullable"
        integer last_response_time "nullable"
        timestamptz next_check_at "nullable"
        integer current_incident_id "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    UPTIME_MONITOR_GROUP {
        uuid id PK
        uuid organization_id FK
        uuid workspace_id FK
        varchar(255) name
        text description "nullable"
        integer sort_order
        boolean is_collapsed
        jsonb metadata "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    UPTIME_CHECK {
        uuid id PK
        uuid monitor_id FK
        check_status status
        integer response_time "nullable"
        integer status_code "nullable"
        text response_body "nullable"
        text error_message "nullable"
        jsonb timing
        jsonb ssl_info "nullable"
        varchar(100) check_region "nullable"
        jsonb metadata "nullable"
        timestamptz checked_at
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

### uptime_monitors

The main table storing monitor configurations and current state.

| Column           | Type          | Description                                          |
| ---------------- | ------------- | ---------------------------------------------------- |
| id               | UUID          | Primary key                                          |
| organization_id  | UUID          | Owning organization                                  |
| workspace_id     | UUID          | Owning workspace                                     |
| group_id         | UUID          | Optional monitor group                               |
| name             | VARCHAR(255)  | Monitor display name                                 |
| type             | ENUM          | Monitor type (http, tcp, dns, etc.)                  |
| url              | VARCHAR(2048) | Target URL for HTTP monitors                         |
| host             | VARCHAR(255)  | Target host for TCP/UDP/DNS monitors                 |
| port             | INTEGER       | Target port number                                   |
| interval         | INTEGER       | Check interval in seconds (default: 60)              |
| timeout          | INTEGER       | Timeout in milliseconds (default: 30000)             |
| retries          | INTEGER       | Number of retries (default: 3)                       |
| status           | ENUM          | Current status (up, down, degraded, paused, pending) |
| is_active        | BOOLEAN       | Whether monitoring is active                         |
| http\_\*         | Various       | HTTP-specific configuration                          |
| keyword\_\*      | Various       | Keyword matching configuration                       |
| json*query*\*    | Various       | JSON path validation configuration                   |
| auth\_\*         | Various       | Authentication configuration                         |
| database\_\*     | Various       | Database connection configuration                    |
| dns\_\*          | Various       | DNS check configuration                              |
| ssl\_\*          | Various       | SSL certificate monitoring configuration             |
| notification\_\* | Various       | Alerting configuration                               |
| maintenance\_\*  | Various       | Maintenance window configuration                     |
| last*check*\*    | Various       | Most recent check results                            |
| next_check_at    | TIMESTAMPTZ   | Scheduled next check time                            |

### uptime_monitor_groups

Groups monitors for organizational display.

| Column          | Type         | Description          |
| --------------- | ------------ | -------------------- |
| id              | UUID         | Primary key          |
| organization_id | UUID         | Owning organization  |
| workspace_id    | UUID         | Owning workspace     |
| name            | VARCHAR(255) | Group name           |
| description     | TEXT         | Optional description |
| sort_order      | INTEGER      | Display order        |
| is_collapsed    | BOOLEAN      | UI collapse state    |

### uptime_checks (Time-Series)

Stores individual check results. This table grows rapidly and should be partitioned by time.

| Column        | Type         | Description                                     |
| ------------- | ------------ | ----------------------------------------------- |
| id            | UUID         | Primary key                                     |
| monitor_id    | UUID         | Reference to monitor                            |
| status        | ENUM         | Check result (success, failure, timeout, error) |
| response_time | INTEGER      | Response time in ms                             |
| status_code   | INTEGER      | HTTP status code (if applicable)                |
| response_body | TEXT         | Truncated response body                         |
| error_message | TEXT         | Error details if failed                         |
| timing        | JSONB        | Detailed timing breakdown                       |
| ssl_info      | JSONB        | SSL certificate info                            |
| check_region  | VARCHAR(100) | Region where check originated                   |
| checked_at    | TIMESTAMPTZ  | When check was performed                        |

## Indexes

### uptime_monitors

```sql
CREATE INDEX idx_monitors_org ON uptime_monitors(organization_id);
CREATE INDEX idx_monitors_workspace ON uptime_monitors(workspace_id);
CREATE INDEX idx_monitors_group ON uptime_monitors(group_id);
CREATE INDEX idx_monitors_type ON uptime_monitors(type);
CREATE INDEX idx_monitors_status ON uptime_monitors(status);
CREATE INDEX idx_monitors_active ON uptime_monitors(is_active);
CREATE INDEX idx_monitors_next_check ON uptime_monitors(next_check_at);
CREATE INDEX idx_monitors_org_active ON uptime_monitors(organization_id, is_active);
```

### uptime_monitor_groups

```sql
CREATE INDEX idx_groups_org ON uptime_monitor_groups(organization_id);
CREATE INDEX idx_groups_workspace ON uptime_monitor_groups(workspace_id);
```

### uptime_checks

```sql
CREATE INDEX idx_checks_monitor ON uptime_checks(monitor_id);
CREATE INDEX idx_checks_monitor_time ON uptime_checks(monitor_id, checked_at DESC);
CREATE INDEX idx_checks_status ON uptime_checks(status);
CREATE INDEX idx_checks_checked_at ON uptime_checks(checked_at);
```

## Enums

### monitor_type

```sql
CREATE TYPE monitor_type AS ENUM (
    'http', 'https', 'tcp', 'udp', 'ping', 'dns',
    'smtp', 'pop3', 'imap', 'grpc', 'websocket',
    'postgres', 'mysql', 'mongodb', 'redis',
    'cassandra', 'elasticsearch', 'kafka', 'rabbitmq',
    'docker', 'kubernetes', 'cloudwatch',
    'push', 'gamedig', 'custom'
);
```

### monitor_status

```sql
CREATE TYPE monitor_status AS ENUM (
    'up', 'down', 'degraded', 'paused', 'pending', 'unknown'
);
```

### check_status

```sql
CREATE TYPE check_status AS ENUM (
    'success', 'failure', 'timeout', 'error'
);
```

### http_method

```sql
CREATE TYPE http_method AS ENUM (
    'GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'
);
```

### auth_method

```sql
CREATE TYPE auth_method AS ENUM (
    'none', 'basic', 'bearer', 'api_key', 'oauth2', 'certificate'
);
```

## Data Retention

The `uptime_checks` table should implement data retention policies:

- **Raw data**: Keep for 7-30 days depending on plan
- **Hourly aggregates**: Keep for 90 days
- **Daily aggregates**: Keep for 2 years

Consider using TimescaleDB or PostgreSQL table partitioning for efficient time-series storage.
