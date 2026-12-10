# Metrics Module

The Metrics module handles the full lifecycle of OTLP-compatible metric data within TelemetryFlow Uptime: ingestion from agents and collectors, storage in ClickHouse with a multi-tier materialized view rollup chain, and query access via a PromQL-style HTTP API.

---

## Table of Contents

1. [Module Overview](#module-overview)
2. [Architecture Diagram](#architecture-diagram)
3. [Data Model — ClickHouse Table Structure](#data-model--clickhouse-table-structure)
4. [Materialized View Rollup Chain](#materialized-view-rollup-chain)
5. [Rollup Resolution Logic](#rollup-resolution-logic)
6. [API Endpoints Reference](#api-endpoints-reference)
7. [Query Examples](#query-examples)
8. [Configuration — Environment Variables](#configuration--environment-variables)
9. [Testing](#testing)
10. [Performance Notes](#performance-notes)

---

## Module Overview

The Metrics module occupies the `backend/src/modules/telemetry/metrics/` directory and follows the DDD layer structure:

- **Domain** — repository interface (`IMetricsRepository`) with typed value objects for `MetricDataPoint`, `MetricQueryFilter`, and `MetricQueryResult`.
- **Infrastructure** — `MetricsClickHouseRepository`: inserts raw data points, executes parameterized UNION ALL queries across all metric tables, and maintains a 60-second in-memory discovery cache for metric table names.
- **Presentation** — two controllers:
  - `MetricsController` — JWT-protected endpoints for dashboard consumers (`/api/v2/telemetry/metrics`).
  - `MetricsV2Controller` — API-key-protected endpoints for agent/internal use (`/api/v2/v2/metrics`, path-prefix registered as `v2/metrics`).

Both controllers delegate all heavy lifting to three shared services:

- `TelemetryGraphService` — time-series aggregation routed to the correct MV tier.
- `TelemetryStatsService` — metric name discovery, label enumeration, service name enumeration, metadata lookup.
- `TelemetryTableService` — paginated tabular query with sorting.

Metric ingestion flows through the OTLP ingest controller at `/v1/metrics` (OTLP HTTP/protobuf) and is also available via direct `POST /api/v2/telemetry/metrics/ingest` using JSON bodies.

The module code also contains DB-specific metric routers (`DbPostgresMetricRouter`, `DbMongodbMetricRouter`, `DbUniversalMetricRouter`) that map database monitoring metric prefixes (e.g., `db.postgres.*`, `db.mongodb.*`) to their respective ClickHouse tables. This allows the unified query layer to transparently handle platform and database monitoring metrics in the same API surface.

---

## Architecture Diagram

```mermaid
sequenceDiagram
    participant Agent as TFO-Agent / OTEL Collector
    participant Ingest as OTLP Ingest Controller<br/>/v1/metrics
    participant Queue as BullMQ<br/>otlp-ingestion
    participant CH as ClickHouse<br/>metrics table
    participant MV1m as metrics_1m MV
    participant MV5m as metrics_5m MV
    participant MV15m as metrics_15m MV
    participant MV1h as metrics_1h MV
    participant MV6h as metrics_6h MV
    participant MV1d as metrics_1d MV
    participant API as MetricsV2Controller<br/>/api/v2/v2/metrics
    participant Graph as TelemetryGraphService
    participant Client as Frontend / Dashboard

    Agent->>Ingest: OTLP ExportMetricsServiceRequest
    Ingest->>Queue: enqueue(metric batch)
    Queue->>CH: INSERT INTO metrics
    CH-->>MV1m: trigger (toStartOfMinute)
    CH-->>MV5m: trigger (toStartOfFiveMinutes)
    CH-->>MV15m: trigger (toStartOfFifteenMinutes)
    CH-->>MV1h: trigger (toStartOfHour)
    CH-->>MV6h: trigger (toStartOfInterval 6h)
    CH-->>MV1d: trigger (toStartOfDay)

    Client->>API: GET /graph?from=&to=&metricName=&step=
    API->>Graph: queryMetricsSeries(filter)
    Graph->>Graph: resolveRollupTable(step)
    Graph->>CH: SELECT avgMerge(avg_value) FROM metrics_1h WHERE ...
    CH-->>Graph: rows
    Graph-->>API: GraphSeriesResult
    API-->>Client: { status: "success", data: { series, value } }
```

---

## Data Model — ClickHouse Table Structure

### Base Table: `metrics`

```sql
CREATE TABLE telemetryflow_db.metrics (
  -- Timestamp with nanosecond precision
  timestamp         DateTime64(9),

  -- Metric identification
  metric_name       String,
  metric_type       Enum8('gauge' = 1, 'counter' = 2, 'histogram' = 3, 'summary' = 4),

  -- Scalar value (single data point)
  value             Float64,

  -- Service context
  service_name      String,

  -- Multi-tenancy isolation
  organization_id   String DEFAULT '',
  workspace_id      String DEFAULT '',
  tenant_id         String DEFAULT '',

  -- OTEL resource and metric attributes (key-value maps)
  resource_attributes  Map(String, String),
  metric_attributes    Map(String, String),

  -- Optional SI unit
  unit              String DEFAULT ''
)
ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (service_name, metric_name, timestamp)
TTL toDateTime(timestamp) + INTERVAL 90 DAY
SETTINGS index_granularity = 8192;
```

### Secondary Indexes

| Index Name            | Column            | Type           | Purpose                   |
| --------------------- | ----------------- | -------------- | ------------------------- |
| `idx_timestamp`       | `timestamp`       | `minmax`       | Range scan pruning        |
| `idx_metric_name`     | `metric_name`     | `bloom_filter` | Exact metric name lookups |
| `idx_service_name`    | `service_name`    | `bloom_filter` | Service-scoped queries    |
| `idx_organization_id` | `organization_id` | `bloom_filter` | Tenant isolation          |
| `idx_workspace_id`    | `workspace_id`    | `bloom_filter` | Workspace-scoped queries  |
| `idx_tenant_id`       | `tenant_id`       | `bloom_filter` | Sub-tenant scoping        |

### Metric Types

| Type        | Code | Description                                           |
| ----------- | ---- | ----------------------------------------------------- |
| `gauge`     | 1    | Point-in-time measurement (CPU %, memory bytes)       |
| `counter`   | 2    | Monotonically increasing value (request count, bytes) |
| `histogram` | 3    | Distribution across configurable buckets              |
| `summary`   | 4    | Pre-computed quantiles from the client side           |

---

## Materialized View Rollup Chain

Raw data inserted into `metrics` automatically propagates to six AggregatingMergeTree materialized views.

```mermaid
flowchart LR
    RAW["metrics\n(raw, 90d TTL)"]
    M1["metrics_1m\nAggregatingMergeTree\n1-minute buckets"]
    M5["metrics_5m\nAggregatingMergeTree\n5-minute buckets"]
    M15["metrics_15m\nAggregatingMergeTree\n15-minute buckets"]
    M1H["metrics_1h\nAggregatingMergeTree\n1-hour buckets"]
    M6H["metrics_6h\nAggregatingMergeTree\n6-hour buckets"]
    M1D["metrics_1d\nAggregatingMergeTree\n1-day buckets"]

    RAW --> M1 & M5 & M15 & M1H & M6H & M1D
```

Each MV stores AggregateFunction states for `avg`, `min`, `max`, `sum`, and `count`. Final values are retrieved using the `Merge` suffix:

```sql
SELECT
  toStartOfMinute(minute) AS ts,
  avgMerge(avg_value) AS avg,
  minMerge(min_value) AS min,
  maxMerge(max_value) AS max,
  sumMerge(sum_value) AS sum,
  countMerge(count) AS count
FROM telemetryflow_db.metrics_1m
WHERE organization_id = 'org-id'
  AND metric_name = 'http.server.duration'
  AND minute >= fromUnixTimestamp64Milli(1719792000000)
  AND minute <= fromUnixTimestamp64Milli(1719795600000)
GROUP BY ts, metric_name
ORDER BY ts ASC;
```

### MV Schema (all tiers share this shape)

```sql
-- Example: metrics_1h
CREATE MATERIALIZED VIEW telemetryflow_db.metrics_1h
ENGINE = AggregatingMergeTree()
PARTITION BY toYYYYMM(hour)
ORDER BY (organization_id, service_name, metric_name, hour)
AS SELECT
  toStartOfHour(timestamp)      AS hour,
  service_name,
  metric_name,
  metric_type,
  organization_id,
  workspace_id,
  tenant_id,
  avgState(value)               AS avg_value,
  minState(value)               AS min_value,
  maxState(value)               AS max_value,
  sumState(value)               AS sum_value,
  countState()                  AS count
FROM telemetryflow_db.metrics
GROUP BY hour, service_name, metric_name, metric_type,
         organization_id, workspace_id, tenant_id;
```

---

## Rollup Resolution Logic

`resolveRollupTable(baseTable, stepSeconds)` maps a requested step to the cheapest available MV tier:

| Time Range (approximate) | Step Recommended | Target Table  |
| ------------------------ | ---------------- | ------------- |
| up to 1 hour             | 60 s (1 min)     | `metrics_1m`  |
| up to 6 hours            | 300 s (5 min)    | `metrics_5m`  |
| up to 24 hours           | 900 s (15 min)   | `metrics_15m` |
| up to 7 days             | 3600 s (1 h)     | `metrics_1h`  |
| up to 30 days            | 21600 s (6 h)    | `metrics_6h`  |
| beyond 30 days           | 86400 s (1 d)    | `metrics_1d`  |

When label filters are present in a query the system falls back to the raw `metrics` table because labels are not preserved in MV aggregations.

For DB-specific metric prefixes (e.g., `db.postgres.*`, `k8s.*`) the metric router resolves a different base table (e.g., `postgres_metrics`, `kubernetes_metrics`) before rollup resolution is applied.

---

## API Endpoints Reference

All endpoints require HTTP Basic Auth using an API key (`Authorization: Basic base64(key:secret)`) via `IngestionAuthGuard`. The `organization_id` is resolved from the API key — it is never trusted from headers.

### Base path: `/api/v2/v2/metrics`

| Method | Path                 | Auth    | Description                                |
| ------ | -------------------- | ------- | ------------------------------------------ |
| `GET`  | `/`                  | API Key | List all distinct metric names for the org |
| `GET`  | `/names`             | API Key | Alias for `/` — returns metric name array  |
| `GET`  | `/graph`             | API Key | Time-series data for chart rendering       |
| `GET`  | `/graph/percentiles` | API Key | Time-series percentile data (p50/p95/p99)  |
| `GET`  | `/table`             | API Key | Paginated tabular metric data              |
| `GET`  | `/stats`             | API Key | Aggregate overview statistics              |
| `POST` | `/query`             | API Key | PromQL-style query (range or instant)      |
| `GET`  | `/metadata`          | API Key | Metric type and description metadata       |
| `GET`  | `/labels`            | API Key | Label names and values for a metric        |
| `GET`  | `/services`          | API Key | Distinct service names in the org          |

### Query Parameters — GET /graph

| Parameter     | Type   | Required | Description                                               |
| ------------- | ------ | -------- | --------------------------------------------------------- |
| `from`        | string | no       | Start time as Unix millisecond timestamp                  |
| `to`          | string | no       | End time as Unix millisecond timestamp                    |
| `step`        | number | no       | Bucket interval in seconds (auto-calculated from range)   |
| `metricName`  | string | no       | Filter by exact metric name                               |
| `serviceName` | string | no       | Filter by service name                                    |
| `instanceId`  | string | no       | Filter by monitored instance UUID                         |
| `groupBy`     | string | no       | Group-by label key (e.g., `service_name`, `region`)       |
| `aggregation` | string | no       | `avg`, `sum`, `min`, `max`, `count`, `rate`, `p50`-`p99`  |
| `timezone`    | string | no       | IANA timezone for bucket alignment (e.g., `Asia/Jakarta`) |

### POST /query Request Body

```json
{
  "query": "http_server_duration{method=\"GET\", status_code=\"200\"}",
  "start": 1719792000000,
  "end": 1719795600000,
  "step": 60,
  "instant": false,
  "labels": { "region": "ap-southeast-1" }
}
```

PromQL-style selector syntax supported:

| Operator | Example                  | Meaning                  |
| -------- | ------------------------ | ------------------------ |
| `=`      | `method="GET"`           | Exact label match        |
| `!=`     | `status_code!="500"`     | Label exclusion          |
| `=~`     | `service_name=~"api-.*"` | Regex match (RE2 syntax) |

---

## Query Examples

### 1. Average CPU usage per service over the last hour

```http
GET /api/v2/v2/metrics/graph
  ?metricName=system.cpu.utilization
  &from=1719792000000
  &to=1719795600000
  &groupBy=service_name
  &aggregation=avg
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
          [1719792060000, 0.42],
          [1719792120000, 0.38]
        ]
      }
    ],
    "value": 0.4
  }
}
```

### 2. PromQL-style instant query for current memory

```http
POST /api/v2/v2/metrics/query
Content-Type: application/json
Authorization: Basic <base64(key:secret)>

{
  "query": "process_runtime_jvm_memory_used{area=\"heap\"}",
  "instant": true
}
```

### 3. List all metric names

```http
GET /api/v2/v2/metrics
Authorization: Basic <base64(key:secret)>
```

**Response:**

```json
{
  "status": "success",
  "data": [
    "http.server.duration",
    "process.runtime.jvm.memory.used",
    "system.cpu.utilization",
    "system.filesystem.usage"
  ]
}
```

### 4. Direct ClickHouse query against the 1h rollup

```sql
-- Get hourly average request duration for the last 7 days
SELECT
  toStartOfHour(hour)          AS ts,
  avgMerge(avg_value)          AS avg_duration_ms,
  minMerge(min_value)          AS min_duration_ms,
  maxMerge(max_value)          AS max_duration_ms
FROM telemetryflow_db.metrics_1h
WHERE organization_id = 'org-uuid'
  AND metric_name    = 'http.server.duration'
  AND hour >= parseDateTime64BestEffort('2026-06-24T00:00:00Z', 3)
  AND hour <= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 3)
GROUP BY ts
ORDER BY ts ASC;
```

### 5. Percentile query across label dimensions

```http
GET /api/v2/v2/metrics/graph/percentiles
  ?metricName=http.server.duration
  &from=1719792000000
  &to=1719795600000
  &step=300
Authorization: Basic <base64(key:secret)>
```

### 6. Paginated metric table for the Metrics Explorer

```http
GET /api/v2/v2/metrics/table
  ?page=1
  &pageSize=50
  &sortBy=timestamp
  &sortOrder=desc
  &from=1719792000000
  &to=1719795600000
  &metricName=system.cpu.utilization
Authorization: Basic <base64(key:secret)>
```

### 7. Metric metadata lookup

```http
GET /api/v2/v2/metrics/metadata?metric=http.server.duration
Authorization: Basic <base64(key:secret)>
```

**Response:**

```json
{
  "status": "success",
  "data": {
    "metric_name": "http.server.duration",
    "metric_type": "histogram",
    "unit": "ms",
    "description": "Measures the duration of inbound HTTP requests."
  }
}
```

---

## Configuration — Environment Variables

| Variable                  | Default            | Description                                       |
| ------------------------- | ------------------ | ------------------------------------------------- |
| `CLICKHOUSE_HOST`         | `localhost`        | ClickHouse server hostname                        |
| `CLICKHOUSE_PORT`         | `8123`             | ClickHouse HTTP port                              |
| `CLICKHOUSE_DB`           | `telemetryflow_db` | Database name used to prefix all table references |
| `CLICKHOUSE_USER`         | `default`          | ClickHouse username                               |
| `CLICKHOUSE_PASSWORD`     | `""`               | ClickHouse password                               |
| `CLICKHOUSE_PROTOCOL`     | `http`             | `http` or `https`                                 |
| `REDIS_HOST`              | `localhost`        | Redis host for L2 cache                           |
| `REDIS_PORT`              | `6379`             | Redis port                                        |
| `REDIS_DB`                | `0`                | Redis DB index for L2 cache                       |
| `TELEMETRY_SOFT_LIMIT`    | `3000`             | Row limit in non-production environments          |
| `TELEMETRY_HARD_LIMIT`    | `100000`           | Absolute row limit regardless of environment      |
| `NODE_ENV`                | `development`      | `production` enables the 100k hard limit          |
| `DEFAULT_ORGANIZATION_ID` | —                  | Fallback org UUID resolved at startup             |

---

## Testing

### Running Tests

```bash
# Run all telemetry module unit tests
pnpm test --testPathPattern="telemetry"

# Run only metrics repository tests
pnpm test --testPathPattern="metrics.repository"

# Run metrics controller tests
pnpm test --testPathPattern="MetricsV2.controller"

# Run with coverage
pnpm test:cov --testPathPattern="telemetry/metrics"
```

### Test Files

| File                                                                      | Coverage Target  | Notes                     |
| ------------------------------------------------------------------------- | ---------------- | ------------------------- |
| `__tests__/metrics.repository.spec.ts`                                    | Repository layer | Mocks ClickHouseService   |
| `metrics/presentation/controllers/__tests__/MetricsV2.controller.spec.ts` | Controller layer | Uses NestJS TestingModule |

### Coverage Requirements

- Domain layer: >= 95%
- Infrastructure layer: >= 85%
- Presentation layer: >= 85%
- Overall: >= 90%

### Writing a Repository Test

```typescript
describe("MetricsClickHouseRepository", () => {
  let repository: MetricsClickHouseRepository;
  let clickhouseService: jest.Mocked<ClickHouseService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        MetricsClickHouseRepository,
        {
          provide: ClickHouseService,
          useValue: {
            getClient: jest.fn().mockReturnValue({
              query: jest.fn().mockResolvedValue({
                json: jest.fn().mockResolvedValue([]),
              }),
            }),
            qualifyTable: jest.fn((t) => `telemetryflow_db.${t}`),
            getDatabase: jest.fn().mockReturnValue("telemetryflow_db"),
          },
        },
      ],
    }).compile();

    repository = module.get(MetricsClickHouseRepository);
    clickhouseService = module.get(ClickHouseService);
  });

  it("should return empty result when no data points exist", async () => {
    const result = await repository.query({
      organizationId: "org-uuid",
      from: new Date("2026-01-01"),
      to: new Date("2026-01-02"),
    });
    expect(result.metrics).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it("should ingest data points without throwing", async () => {
    clickhouseService.insertMetrics = jest.fn().mockResolvedValue(undefined);
    await expect(
      repository.ingest([
        {
          timestamp: new Date(),
          metricName: "http.server.duration",
          value: 123.4,
          serviceName: "api-gateway",
          organizationId: "org-uuid",
          labels: { method: "GET" },
        },
      ]),
    ).resolves.not.toThrow();
  });
});
```

### BDD / Integration Tests

```bash
# Run Postman collection for metrics endpoints
pnpm test:bdd:metrics
```

---

## Performance Notes

### Query Performance — MV Selection

The rollup resolver eliminates the main performance risk with metrics: scanning the raw table for dashboard queries. A 24-hour chart request on a busy organization can involve millions of raw rows; selecting from `metrics_15m` instead reduces that to at most 96 rows per metric.

Key considerations:

1. **Label filters bypass MVs** — When `metric_attributes` filters are supplied (e.g., `method="GET"`), the system cannot use MVs because labels are not stored in aggregated views. For frequently-filtered label combinations consider pre-aggregating with a dedicated ClickHouse materialized view or using a `LowCardinality` column.

2. **Table discovery cache** — `MetricsClickHouseRepository.getMetricTables()` caches the list of tables containing a `metric_name` column for 60 seconds. This avoids a `system.columns` query on every explorer request. The cache warms on first call and expires silently.

3. **AggregatingMergeTree merge pressure** — AggregatingMergeTree stores partial aggregate states. ClickHouse merges them asynchronously. A `FINAL` modifier or `GROUP BY` with `Merge` functions ensures complete results. The service always uses explicit `avgMerge()`, `minMerge()`, etc., so results are correct even before background merges complete.

4. **UNION ALL across tables** — The repository queries all metric tables (including DB monitoring tables) with UNION ALL. Bloom filter indexes on `organization_id` and `metric_name` ensure most blocks are skipped. Production deployments with 50+ metrics tables should monitor ClickHouse query log for `read_rows` and tune granularity if necessary.

5. **TTL enforcement** — Raw metrics expire after 90 days (configurable via the Retention module). MV tables do not have independent TTLs — their data accumulates indefinitely unless DROP VIEW + DROP TABLE + recreate is performed. Plan a `MODIFY TTL` migration when the retention module configuration is wired to MV tables.

6. **Step auto-calculation** — When `step` is not supplied by the client, the service calculates `max(floor((endMs - startMs) / 1000 / 250), 15)` which targets at most 250 data points per series. This prevents over-fetching on wide time ranges.

### Caching

- **L1 (in-process)**: `MetricsCache` (TTL 60 s) for metric name lists, label maps, and service names.
- **L2 (Redis DB 0)**: Longer-lived cache via `CacheService` (TTL 1800 s) for expensive aggregation results.
- Cache keys are built from `{method, filter parameters}` using `MetricsCache.buildKey()`. Key collisions across organizations are prevented because `organizationId` is always included.

### ClickHouse Query Guards

`TelemetryGraphService` applies a 60-second `max_execution_time` guard to all graph queries via ClickHouse settings:

```typescript
const chSettings = {
  max_execution_time: 60,
  timeout_overflow_mode: "throw",
};
```

If a query exceeds 60 seconds it throws and the API returns `{ status: "error" }`. The client is responsible for retry logic with exponential back-off.

### Recommended ClickHouse Settings for Production

```xml
<!-- config.d/metrics-performance.xml -->
<merge_tree>
  <parts_to_throw_insert>500</parts_to_throw_insert>
  <max_bytes_to_merge_at_max_space_in_pool>161061273600</max_bytes_to_merge_at_max_space_in_pool>
</merge_tree>
```

### DB Migration Reference

| Migration ID    | File                              | Description                           |
| --------------- | --------------------------------- | ------------------------------------- |
| `1704240000003` | `CreateMetricsTable.ts`           | Base `metrics` table + 1m, 1h MVs     |
| `1704240000006` | `AddIntervalViews.ts`             | Adds 5m, 15m, 6h MVs                  |
| `1704240000007` | `AddPercentileColumns.ts`         | Percentile aggregate columns          |
| `1704240000008` | `FixMetricsViewsAddOrgId.ts`      | Adds `organization_id` to MV ORDER BY |
| `1704240000013` | `AddPercentilesToMetrics1m1h.ts`  | Percentile states in 1m and 1h MVs    |
| `1704240000014` | `FixIntervalViewsOrgIdOrderBy.ts` | Fixes ORDER BY for all interval MVs   |
