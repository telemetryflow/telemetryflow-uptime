# Logs Module

The Logs module provides structured log ingestion, storage, full-text search, and time-series analysis for all services instrumented with OpenTelemetry (OTLP). It stores log records in ClickHouse with nanosecond-precision timestamps, severity classification, trace correlation, and rich attribute maps.

---

## Table of Contents

1. [Module Overview](#module-overview)
2. [Architecture Diagram](#architecture-diagram)
3. [Data Model — ClickHouse Table Structure](#data-model--clickhouse-table-structure)
4. [Materialized Views and Indexes](#materialized-views-and-indexes)
5. [API Endpoints Reference](#api-endpoints-reference)
6. [Query Examples](#query-examples)
7. [Configuration — Environment Variables](#configuration--environment-variables)
8. [Testing](#testing)
9. [Performance Notes](#performance-notes)

---

## Module Overview

The Logs module sits at `backend/src/modules/telemetry/logs/` and follows the DDD layer structure:

- **Domain** — `ILogsRepository` interface with `LogRecord`, `LogQueryFilter`, and `LogQueryResult` value objects.
- **Infrastructure** — `LogsClickHouseRepository`: inserts log records, executes full-text search against the `body` column, severity filtering, and trace-linked queries.
- **Presentation** — two controllers:
  - `LogsController` — JWT-protected endpoints for dashboard users (`/api/v2/telemetry/logs`).
  - `LogsV2Controller` — API-key-protected endpoints for agent ingestion and internal services (`/api/v2/v2/logs`).

Supporting shared services:

- `TelemetryGraphService.queryLogsSeries()` — time-bucketed log volume and severity breakdown for chart panels.
- `TelemetryTableService.queryLogsTable()` — paginated log table with sorting and TFQL filter support.
- `LogsSearch.service` — full-text and structured search helpers.

Ingestion flows via the OTLP ingest controller at `/v1/logs` (OTLP HTTP/protobuf). The BullMQ `otlp-ingestion` queue buffers bursts and provides back-pressure before the ClickHouse insert.

---

## Architecture Diagram

```mermaid
sequenceDiagram
    participant Service as Instrumented Service
    participant Collector as OTEL Collector / TFO-Agent
    participant Ingest as OTLP Ingest Controller<br/>/v1/logs
    participant Queue as BullMQ<br/>otlp-ingestion
    participant CH as ClickHouse<br/>logs table
    participant StatsVW as logs_stats MV<br/>(SummingMergeTree)
    participant ErrorVW as logs_errors MV<br/>(MergeTree, severity >= 17)
    participant API as LogsV2Controller<br/>/api/v2/v2/logs
    participant Graph as TelemetryGraphService
    participant Client as Frontend / Dashboard

    Service->>Collector: OTLP log record (severity, body, attributes)
    Collector->>Ingest: ExportLogsServiceRequest
    Ingest->>Queue: enqueue(log batch)
    Queue->>CH: INSERT INTO logs
    CH-->>StatsVW: trigger (per day/service/severity)
    CH-->>ErrorVW: trigger (severity_number >= 17)

    Client->>API: GET /graph?severity=ERROR&from=&to=
    API->>Graph: queryLogsSeries(filter)
    Graph->>CH: SELECT count() ... GROUP BY toStartOfInterval(ts)
    CH-->>Graph: rows
    Graph-->>API: GraphSeriesResult
    API-->>Client: { status: "success", data: { series, value } }

    Client->>API: GET /table?query=timeout&traceId=abc&page=1
    API->>CH: SELECT ... WHERE body LIKE '%timeout%' AND trace_id = 'abc'
    CH-->>API: log rows
    API-->>Client: { status: "success", data, total, page, pageSize }
```

---

## Data Model — ClickHouse Table Structure

### Base Table: `logs`

```sql
CREATE TABLE telemetryflow_db.logs (
  -- Nanosecond-precision ingestion timestamp
  timestamp           DateTime64(9),

  -- When the log was observed by the collector (defaults to now)
  observed_timestamp  DateTime64(9) DEFAULT now64(9),

  -- Distributed trace correlation (W3C Trace Context)
  trace_id            String,
  span_id             String,
  trace_flags         UInt32,

  -- OpenTelemetry severity
  severity_text       String,   -- human-readable: "INFO", "WARN", "ERROR", etc.
  severity_number     UInt8,    -- numeric: see OTLP severity table below

  -- Service producing the log
  service_name        String,

  -- Multi-tenancy isolation
  organization_id     String DEFAULT '',
  workspace_id        String DEFAULT '',
  tenant_id           String DEFAULT '',

  -- Log content (plain text or structured JSON string)
  body                String,

  -- OTLP resource attributes (e.g., k8s.pod.name, host.name)
  resource_attributes  Map(String, String),

  -- Instrumentation scope
  scope_name          String,
  scope_version       String,

  -- Log-specific attributes
  log_attributes      Map(String, String)
)
ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (service_name, timestamp)
TTL toDateTime(timestamp) + INTERVAL 30 DAY
SETTINGS index_granularity = 8192;
```

### OTLP Severity Number Mapping

| Severity Text | Number Range | Description                          |
| ------------- | ------------ | ------------------------------------ |
| `TRACE`       | 1 – 4        | Verbose tracing output               |
| `DEBUG`       | 5 – 8        | Development/debug messages           |
| `INFO`        | 9 – 12       | Normal application events            |
| `WARN`        | 13 – 16      | Potentially harmful situations       |
| `ERROR`       | 17 – 20      | Error events that may need attention |
| `FATAL`       | 21 – 24      | Critical failures                    |

The `logs_errors` materialized view captures all records where `severity_number >= 17` (ERROR and FATAL).

### Secondary Indexes

| Index Name            | Column                                | Type           | Purpose                        |
| --------------------- | ------------------------------------- | -------------- | ------------------------------ |
| `idx_timestamp`       | `timestamp`                           | `minmax`       | Time range scan pruning        |
| `idx_trace_id`        | `trace_id`                            | `bloom_filter` | Trace-correlated log lookups   |
| `idx_service_name`    | `service_name`                        | `bloom_filter` | Service-scoped log search      |
| `idx_severity`        | `severity_text`                       | `set(10)`      | Severity filter acceleration   |
| `idx_organization_id` | `organization_id`                     | `bloom_filter` | Tenant isolation               |
| `idx_workspace_id`    | `workspace_id`                        | `bloom_filter` | Workspace-scoped queries       |
| `idx_tenant_id`       | `tenant_id`                           | `bloom_filter` | Sub-tenant scoping             |
| `idx_body_tokens`     | `body`                                | `tokenbf_v1`   | Full-text token search on body |
| `idx_k8s_pod`         | `resource_attributes['k8s.pod.name']` | `bloom_filter` | K8s pod log filtering          |

---

## Materialized Views and Indexes

### logs_stats — Daily Volume Counters

Stores pre-aggregated counts per day, service, and severity level for fast dashboard statistics without scanning the raw table.

```sql
CREATE MATERIALIZED VIEW telemetryflow_db.logs_stats
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, service_name, severity_text)
AS SELECT
  toDate(timestamp)  AS date,
  service_name,
  severity_text,
  count()            AS count
FROM telemetryflow_db.logs
GROUP BY date, service_name, severity_text;
```

Query pattern for the stats panel:

```sql
SELECT
  service_name,
  severity_text,
  sum(count) AS total
FROM telemetryflow_db.logs_stats
WHERE date BETWEEN '2026-06-01' AND '2026-07-01'
  AND organization_id = 'org-uuid'
GROUP BY service_name, severity_text
ORDER BY total DESC
LIMIT 100;
```

### logs_errors — Error Log Fast Path

Filters and stores only ERROR / FATAL records for rapid access by the error investigation panel without filtering the full logs table.

```sql
CREATE MATERIALIZED VIEW telemetryflow_db.logs_errors
ENGINE = MergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, service_name, timestamp)
AS SELECT
  toDate(timestamp)  AS date,
  timestamp,
  service_name,
  severity_text,
  body,
  trace_id,
  organization_id,
  workspace_id,
  tenant_id
FROM telemetryflow_db.logs
WHERE severity_number >= 17;
```

### Interval Views for Time-Series Panels

Additional materialized views created by `AddIntervalViews` migration provide log volume counts at 5-minute, 15-minute, and 6-hour granularities:

| View Name  | Engine             | Partition | Bucket Function             |
| ---------- | ------------------ | --------- | --------------------------- |
| `logs_5m`  | `SummingMergeTree` | YYYYMMDD  | `toStartOfFiveMinutes`      |
| `logs_15m` | `SummingMergeTree` | YYYYMMDD  | `toStartOfFifteenMinutes`   |
| `logs_6h`  | `SummingMergeTree` | YYYYMM    | `toStartOfInterval(6 HOUR)` |

These complement the existing 1-minute and 1-hour views, providing the full recommended ladder:

- `≤ 1h` → `logs_1m` (1-minute buckets)
- `≤ 6h` → `logs_5m` (5-minute buckets)
- `≤ 24h` → `logs_15m` (15-minute buckets)
- `≤ 7d` → `logs_1h` (1-hour buckets)
- `≤ 30d` → `logs_6h` (6-hour buckets)
- `> 30d` → `logs_1d` (daily buckets)

---

## API Endpoints Reference

### LogsV2Controller — API Key Auth

Base path: `/api/v2/v2/logs`

| Method | Path        | Auth    | Description                                            |
| ------ | ----------- | ------- | ------------------------------------------------------ |
| `GET`  | `/graph`    | API Key | Time-series log volume for chart rendering             |
| `GET`  | `/table`    | API Key | Paginated log records with full-text and field filters |
| `GET`  | `/stats`    | API Key | Aggregate log count, error rate, service breakdown     |
| `GET`  | `/services` | API Key | List distinct service names in the org                 |

### LogsController — JWT Auth

Base path: `/api/v2/telemetry/logs`

| Method | Path     | Permission             | Description                   |
| ------ | -------- | ---------------------- | ----------------------------- |
| `POST` | `/`      | `telemetry:logs:write` | Direct log record ingestion   |
| `GET`  | `/`      | `telemetry:logs:read`  | Query logs (GET with params)  |
| `POST` | `/query` | `telemetry:logs:read`  | Query logs (POST JSON body)   |
| `GET`  | `/graph` | `telemetry:logs:read`  | Graph series data             |
| `GET`  | `/stats` | `telemetry:logs:read`  | Stats with severity breakdown |
| `GET`  | `/table` | `telemetry:logs:read`  | Paginated table view          |

### GET /graph Query Parameters

| Parameter     | Type   | Required | Description                                             |
| ------------- | ------ | -------- | ------------------------------------------------------- |
| `from`        | string | no       | Start time (Unix ms)                                    |
| `to`          | string | no       | End time (Unix ms)                                      |
| `step`        | number | no       | Bucket interval in seconds                              |
| `groupBy`     | string | no       | `severity_text`, `service_name`, or a log attribute key |
| `serviceName` | string | no       | Filter by service name                                  |
| `severity`    | string | no       | Comma-separated severity levels (e.g., `ERROR,FATAL`)   |
| `query`       | string | no       | Full-text search term against the `body` column         |

### GET /table Query Parameters

| Parameter     | Type   | Required | Description                                        |
| ------------- | ------ | -------- | -------------------------------------------------- |
| `page`        | number | no       | Page number (default 1)                            |
| `pageSize`    | number | no       | Records per page (default 50, max 500)             |
| `sortBy`      | string | no       | Column to sort by (`timestamp`, `severity_number`) |
| `sortOrder`   | string | no       | `asc` or `desc`                                    |
| `from`        | string | no       | Start time (Unix ms)                               |
| `to`          | string | no       | End time (Unix ms)                                 |
| `query`       | string | no       | Full-text search term                              |
| `severity`    | string | no       | Comma-separated severity levels                    |
| `serviceName` | string | no       | Exact service name filter                          |
| `traceId`     | string | no       | Filter logs by correlated trace ID                 |
| `tfql`        | string | no       | TFQL filter expression (see Query module)          |

---

## Query Examples

### 1. Log volume over the last hour grouped by severity

```http
GET /api/v2/v2/logs/graph
  ?from=1719792000000
  &to=1719795600000
  &step=300
  &groupBy=severity_text
Authorization: Basic <base64(key:secret)>
```

**Response:**

```json
{
  "status": "success",
  "data": {
    "series": [
      {
        "name": "ERROR",
        "data": [
          [1719792300000, 42],
          [1719792600000, 17]
        ]
      },
      {
        "name": "INFO",
        "data": [
          [1719792300000, 1823],
          [1719792600000, 1945]
        ]
      }
    ],
    "value": 12000
  }
}
```

### 2. Full-text search for timeout errors

```http
GET /api/v2/v2/logs/table
  ?query=connection+timeout
  &severity=ERROR,FATAL
  &from=1719792000000
  &to=1719795600000
  &page=1
  &pageSize=25
  &sortOrder=desc
Authorization: Basic <base64(key:secret)>
```

### 3. Logs correlated to a specific trace

```http
GET /api/v2/v2/logs/table
  ?traceId=3f7e4b2c8d1a56f90e3b2c8d1a56f901
  &from=1719792000000
  &to=1719795600000
Authorization: Basic <base64(key:secret)>
```

### 4. Direct ClickHouse query — error rate per service today

```sql
SELECT
  service_name,
  sum(count) AS error_count
FROM telemetryflow_db.logs_stats
WHERE date = today()
  AND severity_text IN ('ERROR', 'FATAL')
GROUP BY service_name
ORDER BY error_count DESC
LIMIT 20;
```

### 5. Full-text token search using the body index

```sql
-- Efficient: uses idx_body_tokens bloom filter
SELECT
  timestamp,
  service_name,
  severity_text,
  body
FROM telemetryflow_db.logs
WHERE organization_id = 'org-uuid'
  AND timestamp >= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 9)
  AND timestamp <= parseDateTime64BestEffort('2026-07-01T23:59:59Z', 9)
  AND hasToken(body, 'NullPointerException')
ORDER BY timestamp DESC
LIMIT 100;
```

### 6. Attribute-based filter (Kubernetes pod logs)

```sql
SELECT
  timestamp,
  service_name,
  severity_text,
  body
FROM telemetryflow_db.logs
WHERE organization_id = 'org-uuid'
  AND resource_attributes['k8s.pod.name'] = 'api-gateway-7d8f9b4c-x2p9k'
  AND timestamp >= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 9)
ORDER BY timestamp DESC
LIMIT 50;
```

### 7. TFQL-filtered log table

```http
GET /api/v2/v2/logs/table
  ?tfql=service.name%3D%22payment-service%22+AND+severity%3D%22ERROR%22
  &from=1719792000000
  &to=1719795600000
Authorization: Basic <base64(key:secret)>
```

### 8. POST query with structured filters

```http
POST /api/v2/telemetry/logs/query
Content-Type: application/json
Authorization: Bearer <jwt>

{
  "start": 1719792000000,
  "end":   1719795600000,
  "services": ["api-gateway", "payment-service"],
  "severityLevels": ["ERROR", "FATAL"],
  "query": "payment declined",
  "limit": 100
}
```

---

## Configuration — Environment Variables

| Variable                  | Default            | Description                                       |
| ------------------------- | ------------------ | ------------------------------------------------- |
| `CLICKHOUSE_HOST`         | `localhost`        | ClickHouse server hostname                        |
| `CLICKHOUSE_PORT`         | `8123`             | ClickHouse HTTP port                              |
| `CLICKHOUSE_DB`           | `telemetryflow_db` | Database prefix for all table references          |
| `CLICKHOUSE_USER`         | `default`          | ClickHouse username                               |
| `CLICKHOUSE_PASSWORD`     | `""`               | ClickHouse password                               |
| `REDIS_HOST`              | `localhost`        | Redis host for L2 cache                           |
| `REDIS_PORT`              | `6379`             | Redis port                                        |
| `REDIS_DB`                | `0`                | Redis DB index for L2 cache (shared with metrics) |
| `TELEMETRY_SOFT_LIMIT`    | `3000`             | Row limit in non-production                       |
| `TELEMETRY_HARD_LIMIT`    | `100000`           | Absolute row limit in production                  |
| `TELEMETRY_SCAN_LIMIT`    | `500000`           | Internal table scan limit for aggregations        |
| `NODE_ENV`                | `development`      | `production` unlocks the 100k hard limit          |
| `DEFAULT_ORGANIZATION_ID` | —                  | Fallback org UUID resolved at startup             |

---

## Testing

### Running Tests

```bash
# Run logs repository unit tests
pnpm test --testPathPattern="logs.repository"

# Run all telemetry tests
pnpm test --testPathPattern="telemetry"

# Run with coverage report
pnpm test:cov --testPathPattern="telemetry/logs"
```

### Test Files

| File                                | Layer      | Notes                    |
| ----------------------------------- | ---------- | ------------------------ |
| `__tests__/logs.repository.spec.ts` | Repository | Mocked ClickHouseService |

### Sample Repository Test

```typescript
describe("LogsClickHouseRepository", () => {
  let repository: LogsClickHouseRepository;

  const mockRows = [
    {
      timestamp: "2026-07-01T10:00:00.000000000Z",
      service_name: "api-gateway",
      severity_text: "ERROR",
      severity_number: 17,
      body: "Connection timeout after 30s",
      trace_id: "abc123",
      span_id: "def456",
      log_attributes: { "http.url": "/api/v2/users" },
    },
  ];

  beforeEach(() => {
    // ... setup with mocked ClickHouseService returning mockRows
  });

  it("should return log records matching a full-text query", async () => {
    const result = await repository.query({
      organizationId: "org-uuid",
      from: new Date("2026-07-01T00:00:00Z"),
      to: new Date("2026-07-01T23:59:59Z"),
      query: "timeout",
    });
    expect(result.logs.length).toBeGreaterThan(0);
    expect(result.logs[0].body).toContain("timeout");
  });

  it("should filter by severity level", async () => {
    const result = await repository.query({
      organizationId: "org-uuid",
      from: new Date("2026-07-01T00:00:00Z"),
      to: new Date("2026-07-01T23:59:59Z"),
      severityLevels: ["ERROR", "FATAL"],
    });
    result.logs.forEach((log) => {
      expect(["ERROR", "FATAL"]).toContain(log.severityText);
    });
  });

  it("should filter logs by trace ID", async () => {
    const result = await repository.query({
      organizationId: "org-uuid",
      from: new Date("2026-07-01T00:00:00Z"),
      to: new Date("2026-07-01T23:59:59Z"),
      traceId: "abc123",
    });
    result.logs.forEach((log) => {
      expect(log.traceId).toBe("abc123");
    });
  });
});
```

### Coverage Requirements

| Layer          | Minimum |
| -------------- | ------- |
| Domain         | 95%     |
| Infrastructure | 85%     |
| Presentation   | 85%     |
| Overall        | 90%     |

---

## Performance Notes

### Full-Text Search

The `idx_body_tokens` index uses ClickHouse's `tokenbf_v1` (token-based bloom filter) to accelerate keyword searches on the `body` column. This index is effective for single-word lookups (`hasToken(body, 'timeout')`) but does not accelerate arbitrary `LIKE '%pattern%'` queries. For multi-word phrase search use `hasTokenAll(body, 'connection timeout')` or split into individual `hasToken` predicates connected with `AND`.

Added by migration `1704240000010-AddLogsBodyTokenIndex.ts`.

### Kubernetes Pod Bloom Filters

Migration `1704240000009-AddK8sLogsBloomFilters.ts` adds bloom filter indexes on commonly-queried `resource_attributes` keys: `k8s.pod.name`, `k8s.namespace.name`, `k8s.node.name`. This enables efficient pod-level log streaming in the Kubernetes monitoring views.

### Partition Pruning

The table is partitioned by `toYYYYMMDD(timestamp)`. Time range queries that span fewer than 7 days can typically avoid reading more than 7 partitions. Always supply `from` and `to` parameters to enable partition pruning.

### Severity-Based Fast Paths

- For ERROR/FATAL investigation queries, consider querying `logs_errors` directly instead of the main `logs` table. The view is orders of magnitude smaller for high-volume log environments.
- The `logs_stats` MV makes severity-breakdown stat panels instant even for 90-day time ranges because they aggregate to daily counts.

### INSERT Performance

Logs can arrive in high-volume bursts from Kubernetes pods. The BullMQ `otlp-ingestion` queue (concurrency 10) batches inserts and provides back-pressure protection. Each batch is a single `INSERT INTO logs VALUES ...` call to minimize ClickHouse part creation overhead.

Recommended ClickHouse configuration for high-volume log ingestion:

```xml
<!-- Reduce merge pressure from many small inserts -->
<merge_tree>
  <min_bytes_for_wide_part>10485760</min_bytes_for_wide_part>
  <min_rows_for_wide_part>512000</min_rows_for_wide_part>
</merge_tree>
```

### Caching

- **L1 (in-process)**: Service name list cached for 60 seconds.
- **L2 (Redis)**: Log graph series results cached for 30 seconds (shorter than metrics due to higher ingest velocity).

### DB Migration Reference

| Migration ID    | Description                                          |
| --------------- | ---------------------------------------------------- |
| `1704240000002` | Base `logs` table + `logs_stats` + `logs_errors` MVs |
| `1704240000006` | Adds 5m, 15m, 6h interval views                      |
| `1704240000009` | Adds K8s resource attribute bloom filters            |
| `1704240000010` | Adds `body` token bloom filter index                 |
