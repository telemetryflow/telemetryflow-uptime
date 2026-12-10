# Traces Module

The Traces module handles the complete lifecycle of distributed tracing data within TelemetryFlow Uptime. It ingests OpenTelemetry Protocol (OTLP) spans, stores them in ClickHouse with full W3C Trace Context support, and exposes a rich query API for waterfall visualization, service dependency analysis, error investigation, and latency percentile reporting.

---

## Table of Contents

1. [Module Overview](#module-overview)
2. [Distributed Tracing Concepts](#distributed-tracing-concepts)
3. [Architecture Diagram](#architecture-diagram)
4. [Data Model — ClickHouse Table Structure](#data-model--clickhouse-table-structure)
5. [Materialized Views](#materialized-views)
6. [API Endpoints Reference](#api-endpoints-reference)
7. [Query Examples](#query-examples)
8. [Configuration — Environment Variables](#configuration--environment-variables)
9. [Testing](#testing)
10. [Performance Notes](#performance-notes)

---

## Module Overview

The Traces module sits at `backend/src/modules/telemetry/traces/` and follows the standard DDD layer structure:

- **Domain** — `ITracesRepository` interface defining typed contracts for span ingestion, trace retrieval by ID, service name enumeration, and span name enumeration.
- **Infrastructure** — `TracesClickHouseRepository`: inserts spans, executes parameterized trace queries with bloom-filter-indexed lookup by `trace_id`, and reconstructs complete trace trees from individual span rows.
- **Presentation** — two controllers:
  - `TracesController` — JWT-protected endpoints for the dashboard UI (`/api/v2/telemetry/traces`).
  - `TracesV2Controller` — API-key-protected endpoints for agent/internal use (`/api/v2/v2/traces`). Uses `QueryBus` CQRS queries for trace retrieval and summary operations.

Supporting shared services:

- `TelemetryGraphService.queryTracesSeries()` — time-bucketed throughput, error rate, and latency series.
- `TelemetryTableService.queryTracesTable()` — paginated span/trace table with sort and filter.
- `TelemetryStatsService` — service name list, span name list, trace metadata.
- `TracesAnalysis.service` — flamegraph, critical path, and service dependency graph construction.

Ingestion flows via `/v1/traces` (OTLP HTTP/protobuf). The `otlp-ingestion` BullMQ queue (concurrency 10) batches spans before insertion.

---

## Distributed Tracing Concepts

### Trace Hierarchy

A **trace** is a directed acyclic graph of **spans**. Each span represents one unit of work:

```
Trace: 3f7e4b2c8d1a56f9...
├── Span (root): /api/v2/orders [SERVER, api-gateway, 245ms]
│   ├── Span: auth.validate [CLIENT, api-gateway, 12ms]
│   ├── Span: orders.create [CLIENT, api-gateway, 180ms]
│   │   ├── Span: db.query [CLIENT, order-service, 35ms]
│   │   └── Span: kafka.produce [PRODUCER, order-service, 8ms]
│   └── Span: notification.send [CLIENT, api-gateway, 22ms]
```

### W3C Trace Context

TelemetryFlow adheres to [W3C Trace Context](https://www.w3.org/TR/trace-context/):

- `trace_id`: 16-byte (128-bit) globally unique identifier, hex-encoded as a 32-character string.
- `span_id`: 8-byte (64-bit) identifier unique within the trace, hex-encoded as a 16-character string.
- `parent_span_id`: `span_id` of the parent span (empty string for root spans).
- `trace_flags`: Sampling flags (bit 0 = sampled).

### Span Kinds

| Kind       | Code | Description                                     |
| ---------- | ---- | ----------------------------------------------- |
| `INTERNAL` | 1    | Internal computation within a service           |
| `SERVER`   | 2    | Entry point receiving a remote request          |
| `CLIENT`   | 3    | Outgoing call to a remote service or dependency |
| `PRODUCER` | 4    | Message sent to a queue or topic                |
| `CONSUMER` | 5    | Message received from a queue or topic          |

### Status Codes

| Status  | Code | Description                                        |
| ------- | ---- | -------------------------------------------------- |
| `UNSET` | 0    | Span completed without explicit status (assume OK) |
| `OK`    | 1    | Span completed successfully                        |
| `ERROR` | 2    | Span encountered an error (check `status_message`) |

---

## Architecture Diagram

```mermaid
sequenceDiagram
    participant Service as Instrumented Service
    participant Collector as OTEL Collector / TFO-Agent
    participant Ingest as OTLP Ingest Controller<br/>/v1/traces
    participant Queue as BullMQ<br/>otlp-ingestion
    participant CH as ClickHouse<br/>traces table
    participant StatsVW as traces_stats MV<br/>(SummingMergeTree)
    participant ErrVW as traces_errors MV<br/>(MergeTree, ERROR spans)
    participant CQRS as QueryBus<br/>(GetTraceById, QueryTraces)
    participant API as TracesV2Controller<br/>/api/v2/v2/traces
    participant Client as Frontend / Dashboard

    Service->>Collector: OTLP spans (trace_id, span_id, parent_span_id)
    Collector->>Ingest: ExportTraceServiceRequest
    Ingest->>Queue: enqueue(span batch)
    Queue->>CH: INSERT INTO traces
    CH-->>StatsVW: trigger (per day/service/span/status)
    CH-->>ErrVW: trigger (status_code = ERROR)

    Client->>API: GET /graph?serviceName=api-gateway&aggregation=error_rate
    API->>CH: SELECT ... FROM traces (or traces_stats MV)
    CH-->>API: rows
    API-->>Client: { series, value }

    Client->>API: GET /:traceId
    API->>CQRS: GetTraceByIdQuery(traceId, tenantCtx)
    CQRS->>CH: SELECT * FROM traces WHERE trace_id = ? ORDER BY timestamp
    CH-->>CQRS: all spans for trace
    CQRS-->>API: TraceDetail (waterfall tree)
    API-->>Client: { spans, duration, serviceCount, errorCount }
```

---

## Data Model — ClickHouse Table Structure

### Base Table: `traces`

```sql
CREATE TABLE telemetryflow_db.traces (
  -- Span start time with nanosecond precision
  timestamp        DateTime64(9),

  -- W3C Trace Context identifiers
  trace_id         String,         -- 32-char hex (128-bit)
  span_id          String,         -- 16-char hex (64-bit)
  parent_span_id   String,         -- empty string for root spans

  -- Span metadata
  span_name        String,         -- operation name (e.g., "GET /api/v2/users")
  span_kind        Enum8(
                     'INTERNAL' = 1,
                     'SERVER'   = 2,
                     'CLIENT'   = 3,
                     'PRODUCER' = 4,
                     'CONSUMER' = 5
                   ),

  -- Originating service
  service_name     String,

  -- Completion status
  status_code      Enum8('UNSET' = 0, 'OK' = 1, 'ERROR' = 2),
  status_message   String,

  -- Wall-clock duration in nanoseconds
  duration_ns      UInt64,

  -- Multi-tenancy isolation
  organization_id  String DEFAULT '',
  workspace_id     String DEFAULT '',
  tenant_id        String DEFAULT '',

  -- OTLP resource and span attributes (arbitrary key-value maps)
  resource_attributes  Map(String, String),
  span_attributes      Map(String, String),

  -- Serialized span events and links (JSON strings)
  events           String DEFAULT '',
  links            String DEFAULT ''
)
ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (service_name, trace_id, timestamp)
TTL toDateTime(timestamp) + INTERVAL 30 DAY
SETTINGS index_granularity = 8192;
```

### Secondary Indexes

| Index Name            | Column            | Type           | Purpose                            |
| --------------------- | ----------------- | -------------- | ---------------------------------- |
| `idx_timestamp`       | `timestamp`       | `minmax`       | Time range scan pruning            |
| `idx_trace_id`        | `trace_id`        | `bloom_filter` | Single-trace retrieval (waterfall) |
| `idx_span_id`         | `span_id`         | `bloom_filter` | Individual span lookup             |
| `idx_service_name`    | `service_name`    | `bloom_filter` | Service-scoped trace queries       |
| `idx_span_name`       | `span_name`       | `bloom_filter` | Operation name filtering           |
| `idx_status_code`     | `status_code`     | `set(0)`       | Error/OK/UNSET filtering           |
| `idx_organization_id` | `organization_id` | `bloom_filter` | Tenant isolation                   |
| `idx_workspace_id`    | `workspace_id`    | `bloom_filter` | Workspace-scoped queries           |
| `idx_tenant_id`       | `tenant_id`       | `bloom_filter` | Sub-tenant scoping                 |

### Duration Representation

`duration_ns` stores the span wall-clock duration in **nanoseconds** as a `UInt64`. Convert for display:

- Nanoseconds → microseconds: divide by 1,000
- Nanoseconds → milliseconds: divide by 1,000,000
- Nanoseconds → seconds: divide by 1,000,000,000

---

## Materialized Views

### traces_stats — Daily Latency and Throughput Summary

Pre-aggregated per day, service, span name, and status code. Drives the Traces stats panel and service-level latency cards without raw table scans.

```sql
CREATE MATERIALIZED VIEW telemetryflow_db.traces_stats
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, service_name, span_name, status_code)
AS SELECT
  toDate(timestamp)              AS date,
  service_name,
  span_name,
  status_code,
  count()                        AS count,
  avg(duration_ns)               AS avg_duration_ns,
  quantile(0.95)(duration_ns)    AS p95_duration_ns,
  quantile(0.99)(duration_ns)    AS p99_duration_ns
FROM telemetryflow_db.traces
GROUP BY date, service_name, span_name, status_code;
```

### traces_errors — Error Span Fast Path

Stores only spans with `status_code = 'ERROR'` for instant error investigation without filtering the full traces table.

```sql
CREATE MATERIALIZED VIEW telemetryflow_db.traces_errors
ENGINE = MergeTree()
PARTITION BY toYYYYMM(date)
ORDER BY (date, service_name, timestamp)
AS SELECT
  toDate(timestamp) AS date,
  timestamp,
  trace_id,
  span_id,
  service_name,
  span_name,
  status_message,
  duration_ns,
  organization_id,
  workspace_id,
  tenant_id
FROM telemetryflow_db.traces
WHERE status_code = 'ERROR';
```

### Interval Views for Time-Series Panels

| View Name    | Engine             | Partition | Bucket     |
| ------------ | ------------------ | --------- | ---------- |
| `traces_1m`  | `SummingMergeTree` | YYYYMMDD  | 1 minute   |
| `traces_5m`  | `SummingMergeTree` | YYYYMMDD  | 5 minutes  |
| `traces_15m` | `SummingMergeTree` | YYYYMMDD  | 15 minutes |
| `traces_1h`  | `SummingMergeTree` | YYYYMM    | 1 hour     |
| `traces_6h`  | `SummingMergeTree` | YYYYMM    | 6 hours    |
| `traces_1d`  | `SummingMergeTree` | YYYYMM    | 1 day      |

Each stores `count`, `error_count`, `avg_duration_ns`, `p95_duration_ns`, `p99_duration_ns` per service and span name.

---

## API Endpoints Reference

### TracesV2Controller — API Key Auth

Base path: `/api/v2/v2/traces`

| Method | Path         | Auth    | Description                                               |
| ------ | ------------ | ------- | --------------------------------------------------------- |
| `GET`  | `/graph`     | API Key | Time-series throughput, error rate, latency               |
| `GET`  | `/table`     | API Key | Paginated span/trace table with filters                   |
| `GET`  | `/stats`     | API Key | Aggregate stats (total, error count, avg/p99 latency)     |
| `GET`  | `/services`  | API Key | List distinct service names                               |
| `GET`  | `/spans`     | API Key | List distinct span names (optionally filtered by service) |
| `GET`  | `/:traceId`  | API Key | Full trace waterfall (all spans for a trace ID)           |
| `GET`  | `/summaries` | API Key | Paginated trace summaries (root spans only)               |

### TracesController — JWT Auth

Base path: `/api/v2/telemetry/traces`

| Method | Path        | Permission               | Description                      |
| ------ | ----------- | ------------------------ | -------------------------------- |
| `POST` | `/`         | `telemetry:traces:write` | Direct span ingestion (JSON)     |
| `GET`  | `/`         | `telemetry:traces:read`  | Query spans with filter params   |
| `POST` | `/query`    | `telemetry:traces:read`  | POST query with JSON body        |
| `GET`  | `/graph`    | `telemetry:traces:read`  | Graph series                     |
| `GET`  | `/stats`    | `telemetry:traces:read`  | Trace stats overview             |
| `GET`  | `/table`    | `telemetry:traces:read`  | Paginated trace table            |
| `GET`  | `/:traceId` | `telemetry:traces:read`  | Single trace waterfall retrieval |

### GET /graph Query Parameters

| Parameter     | Type   | Required | Description                                       |
| ------------- | ------ | -------- | ------------------------------------------------- |
| `from`        | string | no       | Start time (Unix ms)                              |
| `to`          | string | no       | End time (Unix ms)                                |
| `step`        | number | no       | Bucket interval in seconds (auto-calculated)      |
| `groupBy`     | string | no       | `service_name`, `span_name`, `status_code`        |
| `aggregation` | string | no       | `count`, `error_rate`, `avg`, `p50`, `p95`, `p99` |
| `serviceName` | string | no       | Filter by service name                            |
| `spanName`    | string | no       | Filter by span operation name                     |
| `statusCode`  | string | no       | `OK`, `ERROR`, or `UNSET`                         |

---

## Query Examples

### 1. Request throughput per service over the last hour

```http
GET /api/v2/v2/traces/graph
  ?from=1719792000000
  &to=1719795600000
  &step=300
  &groupBy=service_name
  &aggregation=count
Authorization: Basic <base64(key:secret)>
```

**Response:**

```json
{
  "status": "success",
  "data": {
    "series": [
      {
        "name": "api-gateway",
        "data": [
          [1719792300000, 842],
          [1719792600000, 917]
        ]
      },
      {
        "name": "order-service",
        "data": [
          [1719792300000, 231],
          [1719792600000, 267]
        ]
      }
    ],
    "value": 12054
  }
}
```

### 2. Error rate time-series for a specific service

```http
GET /api/v2/v2/traces/graph
  ?from=1719792000000
  &to=1719795600000
  &step=60
  &serviceName=payment-service
  &aggregation=error_rate
Authorization: Basic <base64(key:secret)>
```

### 3. Full trace waterfall retrieval

```http
GET /api/v2/v2/traces/3f7e4b2c8d1a56f90e3b2c8d1a56f901
Authorization: Basic <base64(key:secret)>
```

**Response structure:**

```json
{
  "status": "success",
  "data": {
    "traceId": "3f7e4b2c8d1a56f90e3b2c8d1a56f901",
    "durationMs": 245,
    "serviceCount": 4,
    "spanCount": 11,
    "errorCount": 0,
    "rootSpan": {
      "spanId": "a1b2c3d4e5f60001",
      "parentSpanId": "",
      "spanName": "POST /api/v2/orders",
      "serviceName": "api-gateway",
      "spanKind": "SERVER",
      "statusCode": "OK",
      "durationMs": 245,
      "children": [...]
    }
  }
}
```

### 4. Paginated trace summaries with duration filter

```http
GET /api/v2/v2/traces/summaries
  ?from=1719792000000
  &to=1719795600000
  &serviceName=api-gateway
  &page=1
  &pageSize=25
Authorization: Basic <base64(key:secret)>
```

### 5. Direct ClickHouse — p99 latency per service for today

```sql
SELECT
  service_name,
  countMerge(count)              AS total_spans,
  avg(avg_duration_ns) / 1e6    AS avg_duration_ms,
  max(p99_duration_ns)  / 1e6   AS p99_duration_ms
FROM telemetryflow_db.traces_stats
WHERE date = today()
  AND organization_id = 'org-uuid'
GROUP BY service_name
ORDER BY p99_duration_ms DESC;
```

### 6. Error span investigation — last 100 errors with trace links

```sql
SELECT
  timestamp,
  trace_id,
  span_id,
  service_name,
  span_name,
  status_message,
  duration_ns / 1e6 AS duration_ms
FROM telemetryflow_db.traces_errors
WHERE date >= today() - 1
  AND organization_id = 'org-uuid'
ORDER BY timestamp DESC
LIMIT 100;
```

### 7. Service dependency map from span data

```sql
-- Find caller → callee relationships via parent span service resolution
SELECT DISTINCT
  t_parent.service_name AS caller,
  t_child.service_name  AS callee,
  count()               AS call_count
FROM telemetryflow_db.traces AS t_child
JOIN telemetryflow_db.traces AS t_parent
  ON  t_child.trace_id        = t_parent.trace_id
  AND t_child.parent_span_id  = t_parent.span_id
WHERE t_child.organization_id = 'org-uuid'
  AND t_child.timestamp >= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 9)
  AND t_child.timestamp <= parseDateTime64BestEffort('2026-07-01T23:59:59Z', 9)
GROUP BY caller, callee
ORDER BY call_count DESC;
```

### 8. High-latency trace discovery

```http
GET /api/v2/v2/traces/table
  ?sortBy=duration_ns
  &sortOrder=desc
  &serviceName=payment-service
  &from=1719792000000
  &to=1719795600000
  &page=1
  &pageSize=20
Authorization: Basic <base64(key:secret)>
```

---

## Configuration — Environment Variables

| Variable                   | Default            | Description                           |
| -------------------------- | ------------------ | ------------------------------------- |
| `CLICKHOUSE_HOST`          | `localhost`        | ClickHouse server hostname            |
| `CLICKHOUSE_PORT`          | `8123`             | ClickHouse HTTP port                  |
| `CLICKHOUSE_DB`            | `telemetryflow_db` | Database prefix for table references  |
| `CLICKHOUSE_USER`          | `default`          | ClickHouse username                   |
| `CLICKHOUSE_PASSWORD`      | `""`               | ClickHouse password                   |
| `REDIS_HOST`               | `localhost`        | Redis host for L2 cache               |
| `REDIS_PORT`               | `6379`             | Redis port                            |
| `REDIS_DB`                 | `0`                | Redis DB index for cache              |
| `TELEMETRYFLOW_SOFT_LIMIT` | `3000`             | Row limit in non-production           |
| `TELEMETRYFLOW_HARD_LIMIT` | `100000`           | Absolute row limit in production      |
| `NODE_ENV`                 | `development`      | `production` enables hard limit       |
| `DEFAULT_ORGANIZATION_ID`  | —                  | Fallback org UUID resolved at startup |

---

## Testing

### Running Tests

```bash
# Traces repository unit tests
pnpm test --testPathPattern="traces.repository"

# All telemetry tests
pnpm test --testPathPattern="telemetry"

# Coverage
pnpm test:cov --testPathPattern="telemetry/traces"
```

### Test Files

| File                                  | Layer      | Notes                    |
| ------------------------------------- | ---------- | ------------------------ |
| `__tests__/traces.repository.spec.ts` | Repository | Mocked ClickHouseService |

### Sample Repository Test

```typescript
describe("TracesClickHouseRepository", () => {
  it("should reconstruct trace tree from flat span rows", async () => {
    const spans = [
      {
        trace_id: "abc",
        span_id: "root",
        parent_span_id: "",
        span_name: "HTTP GET",
        service_name: "api",
        duration_ns: 200_000_000,
      },
      {
        trace_id: "abc",
        span_id: "db01",
        parent_span_id: "root",
        span_name: "db.query",
        service_name: "api",
        duration_ns: 50_000_000,
      },
    ];
    // ... mock query to return spans
    const result = await repository.getById("abc", "org-uuid");
    expect(result.spans).toHaveLength(2);
    expect(result.rootSpan.children).toHaveLength(1);
    expect(result.durationMs).toBe(200);
  });

  it("should return empty result for unknown trace ID", async () => {
    const result = await repository.getById("unknown-trace", "org-uuid");
    expect(result).toBeNull();
  });

  it("should filter spans by status code ERROR", async () => {
    const result = await repository.query({
      organizationId: "org-uuid",
      from: new Date("2026-07-01"),
      to: new Date("2026-07-02"),
      statusCode: "ERROR",
    });
    result.traces.forEach((t) => {
      expect(t.statusCode).toBe("ERROR");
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

### Trace Retrieval by ID

Single-trace waterfall queries use the `idx_trace_id` bloom filter index on `trace_id`. For a distributed trace spanning 50 services and 200 spans, the query typically reads only 1–2 granules (8,192 rows each) regardless of total table size, because:

1. The `ORDER BY (service_name, trace_id, timestamp)` co-locates spans from the same trace on disk.
2. The bloom filter skips the vast majority of granules that cannot contain the target trace ID.

A production trace with 200 spans should return in under 20ms from ClickHouse.

### Throughput and Latency Time-Series

Dashboard panels showing throughput (req/s) and latency (avg, p95, p99) over multi-day ranges use the `traces_stats` or interval MVs. These eliminate all row-level scanning and return from pre-aggregated counts in milliseconds.

Rollup selection follows the same ladder as metrics:

- `≤ 1h` → `traces_1m`
- `≤ 6h` → `traces_5m`
- `≤ 24h` → `traces_15m`
- `≤ 7d` → `traces_1h`
- `≤ 30d` → `traces_6h`
- `> 30d` → `traces_1d`

### High-Cardinality Span Names

If `span_name` contains high-cardinality values (e.g., individual SQL queries, dynamic URL paths), consider normalizing them at the collector level with a `span_name_normalizer` processor. High-cardinality `ORDER BY` columns reduce MV compression efficiency.

### Duration Distribution Queries

The `quantile(0.95)(duration_ns)` in `traces_stats` is computed at insert time using a single-pass quantile sketch. This is approximate (Greenwald-Khanna algorithm) but is accurate to within 1% for 95th and 99th percentiles.

For exact percentile queries on arbitrary time ranges against the raw table:

```sql
SELECT quantileExact(0.99)(duration_ns) / 1e6 AS p99_ms
FROM telemetryflow_db.traces
WHERE organization_id = 'org-uuid'
  AND service_name = 'payment-service'
  AND timestamp >= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 9)
  AND timestamp <= parseDateTime64BestEffort('2026-07-01T23:59:59Z', 9);
```

`quantileExact` is significantly more expensive — only use it for point-in-time forensic analysis, not dashboard panels.

### Caching

- Graph time-series results are cached in Redis (L2) for 15 seconds given the higher update frequency of traces.
- Service name and span name lists are cached in-process for 60 seconds.
- Trace waterfall results (by trace ID) are cached for 30 seconds since individual traces are immutable once ingested.

### DB Migration Reference

| Migration ID    | Description                                                |
| --------------- | ---------------------------------------------------------- |
| `1704240000004` | Base `traces` table + `traces_stats` + `traces_errors` MVs |
| `1704240000006` | Adds 5m, 15m, 6h interval views                            |
| `1704240000012` | Fixes `span_kind` enum values for OTLP compliance          |
