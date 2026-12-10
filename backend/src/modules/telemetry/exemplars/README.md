# Exemplars Module

The Exemplars module provides metric-to-trace linkage within TelemetryFlow Uptime. An exemplar is a sampled metric data point annotated with the trace ID and span ID that was active at the moment of measurement. This allows engineers to jump directly from a spike on a latency histogram to the exact distributed trace responsible for that spike.

---

## Table of Contents

1. [Module Overview](#module-overview)
2. [What is an Exemplar?](#what-is-an-exemplar)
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

The Exemplars module sits at `backend/src/modules/telemetry/exemplars/` and follows the DDD layer structure:

- **Domain** — `IExemplarsRepository` interface with typed contracts for ingestion and retrieval. Value objects: `Exemplar`, `ExemplarQueryFilter`, `ExemplarQueryResult`.
- **Infrastructure** — `ExemplarsClickHouseRepository`: inserts exemplar records into the `exemplars` ClickHouse table and queries them with time-range, metric name, trace ID, and service filters.
- **Presentation** — `ExemplarsController` (JWT + PermissionsGuard, base path `/api/v2/telemetry/exemplars`). The controller derives a deterministic `id` field for each returned exemplar using a SHA-256 hash of `traceId:spanId:metricName:timestamp`, truncated to 24 characters.

Supporting service:

- `TelemetryGraphService.queryExemplarsSeries()` — time-bucketed exemplar count series backed by the MV tier.
- `TelemetryGraphService.queryExemplarsStats()` — aggregate stats: total exemplar count, distinct metrics, distinct services.

There is no V2 API-key controller for exemplars — ingestion is done via the standard controller with a JWT that carries `telemetry:exemplars:write` permission, or via the OTLP collector that attaches exemplar data to histogram data points.

---

## What is an Exemplar?

The OpenMetrics and OTLP specifications define exemplars as follows:

> An exemplar is a specific recorded measurement that includes labels linking the measurement to a distributed trace context.

In practice, an exemplar answers the question: "When this metric value spiked, which specific request caused it?"

### Example Flow

1. A histogram metric `http.server.duration` records a 2500ms observation.
2. The histogram implementation samples this high-latency observation as an exemplar.
3. The exemplar carries `trace_id = abc123` and `span_id = def456` — the IDs of the active request.
4. TelemetryFlow stores the exemplar alongside the metric.
5. When an engineer sees the latency spike on a dashboard, they click the exemplar dot and jump directly to the trace waterfall for `abc123`.

### Exemplar vs Raw Metric Data Point

| Property        | Raw Metric         | Exemplar                        |
| --------------- | ------------------ | ------------------------------- |
| Stored in       | `metrics` table    | `exemplars` table               |
| TTL             | 90 days            | 7 days (high sampling rate)     |
| Contains trace? | No                 | Yes — `trace_id` + `span_id`    |
| Volume          | Every metric point | Sampled subset (e.g., 1-in-100) |
| Purpose         | Aggregate analysis | Root-cause investigation        |

---

## Architecture Diagram

```mermaid
sequenceDiagram
    participant Lib as OpenTelemetry SDK<br/>(Histogram with exemplar sampler)
    participant Collector as OTEL Collector
    participant Ingest as OTLP Ingest Controller<br/>/v1/metrics (exemplars embedded)
    participant Queue as BullMQ<br/>otlp-ingestion
    participant CH as ClickHouse<br/>exemplars table
    participant MV5m as exemplars_5m MV<br/>(AggregatingMergeTree)
    participant MV15m as exemplars_15m MV
    participant MV1h as exemplars_1h MV
    participant API as ExemplarsController<br/>/api/v2/telemetry/exemplars
    participant Graph as TelemetryGraphService
    participant Client as Frontend Dashboard

    Lib->>Collector: ExportMetricsServiceRequest<br/>(histogram with exemplar[trace_id, span_id, value])
    Collector->>Ingest: OTLP HTTP/protobuf
    Ingest->>Queue: enqueue(exemplar batch)
    Queue->>CH: INSERT INTO exemplars
    CH-->>MV5m: trigger (5-min AggregatingMergeTree)
    CH-->>MV15m: trigger (15-min AggregatingMergeTree)
    CH-->>MV1h: trigger (1-hour AggregatingMergeTree)

    Client->>API: GET /graph?metricName=http.server.duration&from=&to=
    API->>Graph: queryExemplarsSeries(filter)
    Graph->>CH: SELECT avgMerge(avg_value) FROM exemplars_5m
    CH-->>Graph: rows
    Graph-->>API: GraphSeriesResult

    Client->>API: GET /metrics/http.server.duration?from=&to=
    API->>CH: SELECT * FROM exemplars WHERE metric_name = ? ORDER BY timestamp
    CH-->>API: exemplar rows
    API-->>Client: [{ id, timestamp, value, traceId, spanId, labels }]

    Client->>Client: Renders exemplar dots on histogram panel
    Client->>Client: User clicks dot → navigates to traces/:traceId
```

---

## Data Model — ClickHouse Table Structure

### Base Table: `exemplars`

```sql
CREATE TABLE telemetryflow_db.exemplars (
  -- Millisecond precision (exemplars do not need nanoseconds)
  timestamp       DateTime64(3),

  -- The metric this exemplar annotates
  metric_name     LowCardinality(String),

  -- Observed metric value at sampling time
  value           Float64,

  -- Correlated distributed trace (W3C Trace Context)
  trace_id        String,
  span_id         String,

  -- Labels from the active metric context at sampling time
  labels          Map(String, String),

  -- Labels that were filtered from the metric series (kept for correlation)
  filtered_labels Map(String, String),

  -- Originating service
  service_name    LowCardinality(String),

  -- Multi-tenancy isolation
  organization_id UUID,
  workspace_id    UUID,
  tenant_id       UUID
)
ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (metric_name, timestamp, trace_id)
TTL toDateTime(timestamp) + INTERVAL 7 DAY;
```

### Design Notes

- `metric_name` and `service_name` use `LowCardinality(String)` for dictionary compression since cardinality is bounded (thousands of distinct values, not millions).
- `organization_id`, `workspace_id`, `tenant_id` are stored as `UUID` (16 bytes each, compact binary storage) unlike the `logs` and `traces` tables which use `String` — this reduces storage by ~50% for the tenant columns on high-volume exemplar stores.
- 7-day TTL is short relative to metrics (90 days) because exemplars are sampled at high frequency and their investigative value diminishes after the immediate incident window.
- No separate percentile MV exists — the AggregatingMergeTree MVs provide `avg`, `min`, `max`, and `count` states sufficient for exemplar density panels.

### Deterministic Exemplar ID

The controller generates a stable `id` for each exemplar to enable idempotent frontend rendering:

```typescript
function exemplarId(e: Exemplar): string {
  const raw = `${e.traceId}:${e.spanId}:${e.metricName}:${e.timestamp}`;
  return createHash("sha256").update(raw).digest("hex").slice(0, 24);
}
```

This 24-character hex string is returned as the `id` field on all exemplar responses. The same exemplar re-ingested produces the same ID, preventing duplicate dot renders on dashboard panels.

---

## Materialized Views

Three AggregatingMergeTree materialized views aggregate exemplar values at 5-minute, 15-minute, and 1-hour granularities. These drive the `GET /graph` endpoint's time-series panels showing exemplar sampling density over time.

### exemplars_5m

```sql
CREATE MATERIALIZED VIEW telemetryflow_db.exemplars_5m
ENGINE = AggregatingMergeTree()
PARTITION BY toYYYYMMDD(five_minutes)
ORDER BY (metric_name, service_name, five_minutes)
AS SELECT
  toStartOfFiveMinutes(timestamp) AS five_minutes,
  metric_name,
  service_name,
  organization_id,
  workspace_id,
  tenant_id,
  avgState(value)   AS avg_value,
  minState(value)   AS min_value,
  maxState(value)   AS max_value,
  countState()      AS count
FROM telemetryflow_db.exemplars
GROUP BY five_minutes, metric_name, service_name,
         organization_id, workspace_id, tenant_id;
```

### exemplars_15m

Same structure as `exemplars_5m` using `toStartOfFifteenMinutes(timestamp)`.

### exemplars_1h

Same structure using `toStartOfHour(timestamp)`.

### MV Query Pattern

```sql
SELECT
  toStartOfFiveMinutes(five_minutes) AS ts,
  metric_name,
  avgMerge(avg_value)                AS avg,
  minMerge(min_value)                AS min,
  maxMerge(max_value)                AS max,
  countMerge(count)                  AS sample_count
FROM telemetryflow_db.exemplars_5m
WHERE organization_id = toUUID('org-uuid')
  AND metric_name = 'http.server.duration'
  AND five_minutes >= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 3)
  AND five_minutes <= parseDateTime64BestEffort('2026-07-01T06:00:00Z', 3)
GROUP BY ts, metric_name
ORDER BY ts ASC;
```

---

## API Endpoints Reference

All endpoints are under `/api/v2/telemetry/exemplars` and require JWT authentication + permissions guard.

| Method | Path                   | Permission                  | Description                                                   |
| ------ | ---------------------- | --------------------------- | ------------------------------------------------------------- |
| `POST` | `/`                    | `telemetry:exemplars:write` | Ingest exemplar records                                       |
| `POST` | `/query`               | `telemetry:exemplars:read`  | Query exemplars (POST body with JSON filters)                 |
| `GET`  | `/`                    | `telemetry:exemplars:read`  | Query exemplars (GET with query params)                       |
| `GET`  | `/graph`               | `telemetry:exemplars:read`  | Time-series exemplar count/value chart data (MV-backed)       |
| `GET`  | `/stats`               | `telemetry:exemplars:read`  | Aggregate stats: total count, distinct metrics, distinct svcs |
| `GET`  | `/metrics/:metricName` | `telemetry:exemplars:read`  | All exemplars for a specific metric name and time range       |
| `GET`  | `/traces/:traceId`     | `telemetry:exemplars:read`  | All exemplars linked to a specific trace ID                   |

### POST / (Ingest) Request Body

```json
{
  "exemplars": [
    {
      "timestamp": 1719792000000,
      "metricName": "http.server.duration",
      "value": 2450.5,
      "traceId": "3f7e4b2c8d1a56f90e3b2c8d1a56f901",
      "spanId": "a1b2c3d4e5f60001",
      "labels": { "method": "POST", "route": "/api/v2/orders" },
      "filteredLabels": { "instance": "api-gateway-pod-1" },
      "serviceName": "api-gateway"
    }
  ]
}
```

**Response:**

```json
{
  "status": "success",
  "data": { "received": 1 }
}
```

### POST /query Request Body

```json
{
  "metricName": "http.server.duration",
  "serviceName": "api-gateway",
  "start": 1719792000000,
  "end": 1719795600000,
  "limit": 100
}
```

### GET / Query Parameters

| Parameter     | Type   | Required | Description                           |
| ------------- | ------ | -------- | ------------------------------------- |
| `from`        | string | yes      | Start time (Unix ms or ISO 8601)      |
| `to`          | string | yes      | End time (Unix ms or ISO 8601)        |
| `metricName`  | string | no       | Filter by exact metric name           |
| `serviceName` | string | no       | Filter by service name                |
| `limit`       | number | no       | Max records (default 500, max 100000) |

### GET /graph Query Parameters

| Parameter     | Type   | Required | Description                     |
| ------------- | ------ | -------- | ------------------------------- |
| `from`        | string | no       | Start time (Unix ms)            |
| `to`          | string | no       | End time (Unix ms)              |
| `step`        | number | no       | Bucket interval in seconds      |
| `metricName`  | string | no       | Filter by metric name           |
| `serviceName` | string | no       | Filter by service name          |
| `groupBy`     | string | no       | `metric_name` or `service_name` |
| `aggregation` | string | no       | `avg`, `min`, `max`, `count`    |

---

## Query Examples

### 1. Get exemplars for a high-latency metric

```http
GET /api/v2/telemetry/exemplars/metrics/http.server.duration
  ?from=1719792000000
  &to=1719795600000
  &limit=50
Authorization: Bearer <jwt>
```

**Response:**

```json
{
  "status": "success",
  "data": [
    {
      "id": "a3b4c5d6e7f8a9b0c1d2e3f4",
      "timestamp": 1719793500000,
      "metricName": "http.server.duration",
      "value": 2450.5,
      "traceId": "3f7e4b2c8d1a56f90e3b2c8d1a56f901",
      "spanId": "a1b2c3d4e5f60001",
      "labels": { "method": "POST", "route": "/api/v2/orders" },
      "serviceName": "api-gateway"
    }
  ]
}
```

### 2. Find all exemplars linked to a specific trace

```http
GET /api/v2/telemetry/exemplars/traces/3f7e4b2c8d1a56f90e3b2c8d1a56f901
Authorization: Bearer <jwt>
```

### 3. Exemplar density chart for a histogram panel

```http
GET /api/v2/telemetry/exemplars/graph
  ?metricName=http.server.duration
  &from=1719792000000
  &to=1719795600000
  &step=300
  &groupBy=service_name
  &aggregation=count
Authorization: Bearer <jwt>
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
          [1719792300000, 12],
          [1719792600000, 8]
        ]
      },
      {
        "name": "order-service",
        "data": [
          [1719792300000, 5],
          [1719792600000, 4]
        ]
      }
    ],
    "value": 142
  }
}
```

### 4. Aggregate stats for the exemplars dashboard panel

```http
GET /api/v2/telemetry/exemplars/stats
  ?from=1719792000000
  &to=1719795600000
Authorization: Bearer <jwt>
```

**Response:**

```json
{
  "status": "success",
  "data": {
    "totalCount": 1842,
    "distinctMetrics": 14,
    "distinctServices": 6
  }
}
```

### 5. POST query for exemplars above a value threshold

```http
POST /api/v2/telemetry/exemplars/query
Content-Type: application/json
Authorization: Bearer <jwt>

{
  "metricName": "http.server.duration",
  "start":      1719792000000,
  "end":        1719795600000,
  "limit":      200
}
```

### 6. Direct ClickHouse — high-value exemplars for anomaly investigation

```sql
SELECT
  timestamp,
  metric_name,
  value,
  trace_id,
  span_id,
  service_name,
  labels
FROM telemetryflow_db.exemplars
WHERE organization_id = toUUID('org-uuid')
  AND metric_name     = 'http.server.duration'
  AND value           > 1000.0    -- above 1 second
  AND timestamp >= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 3)
  AND timestamp <= parseDateTime64BestEffort('2026-07-01T06:00:00Z', 3)
ORDER BY value DESC
LIMIT 50;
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
| `TELEMETRYFLOW_SOFT_LIMIT` | `3000`             | Row limit in non-production           |
| `TELEMETRYFLOW_HARD_LIMIT` | `100000`           | Absolute row limit in production      |
| `DEFAULT_ORGANIZATION_ID`  | —                  | Fallback org UUID resolved at startup |

---

## Testing

### Running Tests

```bash
# Exemplars repository unit tests
pnpm test --testPathPattern="exemplars.repository"

# All telemetry tests
pnpm test --testPathPattern="telemetry"

# With coverage
pnpm test:cov --testPathPattern="telemetry/exemplars"
```

### Test Files

| File                                     | Layer      | Notes                    |
| ---------------------------------------- | ---------- | ------------------------ |
| `__tests__/exemplars.repository.spec.ts` | Repository | Mocked ClickHouseService |

### Sample Tests

```typescript
describe("ExemplarsClickHouseRepository", () => {
  describe("ingest", () => {
    it("should insert exemplar records without throwing", async () => {
      await expect(
        repository.ingest([
          {
            timestamp: new Date("2026-07-01T10:00:00Z"),
            metricName: "http.server.duration",
            value: 1250.0,
            traceId: "abc123",
            spanId: "def456",
            labels: { method: "POST" },
            filteredLabels: {},
            serviceName: "api-gateway",
            organizationId: "org-uuid",
          },
        ]),
      ).resolves.not.toThrow();
    });

    it("should not throw on empty exemplar array", async () => {
      await expect(repository.ingest([])).resolves.not.toThrow();
    });
  });

  describe("getForMetric", () => {
    it("should return exemplars for a known metric in time range", async () => {
      const exemplars = await repository.getForMetric(
        "http.server.duration",
        "org-uuid",
        new Date("2026-07-01T00:00:00Z"),
        new Date("2026-07-01T23:59:59Z"),
        100,
      );
      expect(Array.isArray(exemplars)).toBe(true);
    });
  });

  describe("getForTrace", () => {
    it("should return exemplars linked to the given trace ID", async () => {
      const exemplars = await repository.getForTrace("abc123", "org-uuid");
      exemplars.forEach((e) => {
        expect(e.traceId).toBe("abc123");
      });
    });
  });
});
```

### Controller Test

```typescript
describe("ExemplarsController - POST /", () => {
  it("should accept valid exemplar batch and return count", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v2/telemetry/exemplars")
      .set("Authorization", `Bearer ${jwtToken}`)
      .send({
        exemplars: [
          {
            timestamp: Date.now(),
            metricName: "http.server.duration",
            value: 500,
            traceId: "trace-abc",
            spanId: "span-123",
            serviceName: "api-gateway",
          },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.data.received).toBe(1);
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

### 7-Day TTL Rationale

Exemplars are generated at sampling rates that can exceed 1,000 per second in busy microservice environments. A 7-day TTL keeps storage bounded while covering the typical incident investigation window (same-day or at most 72-hour postmortems). For longer retention, configure the Retention module to extend the TTL, but budget for proportionally larger storage.

### LowCardinality Compression

`metric_name` and `service_name` are declared as `LowCardinality(String)`. ClickHouse stores dictionary-encoded values instead of raw strings, typically reducing storage and scan cost by 2–4x for these columns when cardinality is in the thousands.

### UUID Storage vs String

The tenant columns (`organization_id`, `workspace_id`, `tenant_id`) use native `UUID` type (16 bytes, binary) rather than `String` (UUID as text, 36 bytes). For a table with 100 million rows this saves approximately 6 GB compared to the string representation used in `metrics`, `logs`, and `traces`. A planned future migration will unify all tables to use `UUID` columns.

### Bloom Filter on trace_id

Although `exemplars` does not have a dedicated secondary index on `trace_id`, the `ORDER BY (metric_name, timestamp, trace_id)` co-locates exemplars from the same trace when a time range is also applied. For the `getForTrace` query pattern, combine a time range filter with the trace_id filter to ensure partition pruning applies.

For environments expecting frequent `getForTrace` calls across wide time ranges, consider adding:

```sql
ALTER TABLE telemetryflow_db.exemplars
ADD INDEX idx_trace_id trace_id TYPE bloom_filter GRANULARITY 1;
```

### MV Merge Pressure

AggregatingMergeTree MVs accumulate partial state until ClickHouse merges them in the background. Queries using `avgMerge()` always produce correct results even before merges complete. Under very high ingestion rates (>10k exemplars/s) the pending unmerged parts can grow; increase `background_pool_size` in ClickHouse configuration if merge lag is observed.

### Caching

- Exemplar list queries (by metric name or trace ID) are short-lived and not cached by default — they are used for interactive investigation and freshness is critical.
- The `GET /stats` endpoint result is cached in Redis for 30 seconds to avoid repeated COUNT(\*) queries during dashboard renders.
- `GET /graph` results are cached for 15 seconds.
