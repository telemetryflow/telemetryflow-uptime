# Correlations Module

The Correlations module provides cross-signal correlation analysis within TelemetryFlow Uptime. It links traces, logs, and metrics that share a common causal context, enabling unified timeline views that surface the full story of an incident across all three telemetry signal types simultaneously.

---

## Table of Contents

1. [Module Overview](#module-overview)
2. [Cross-Signal Correlation Concepts](#cross-signal-correlation-concepts)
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

The Correlations module sits at `backend/src/modules/telemetry/correlations/` and follows the DDD layer structure:

- **Domain** — `ICorrelationsRepository` interface with typed contracts for signal correlation record ingestion and retrieval. Value objects: `SignalCorrelation`, `CorrelationQueryFilter`, `CorrelationQueryResult`.
- **Infrastructure** — `CorrelationsClickHouseRepository`: stores signal correlation records and retrieves them by time range, service, or correlation type. Dedicated table: `signal_correlations`.
- **Presentation** — `CorrelationsController` (JWT + PermissionsGuard, base path `/api/v2/telemetry/correlations`). Uses `QueryBus` for trace queries that serve as the backing data source for correlation views.

The Correlations module is unusual in that it primarily acts as a **read-aggregation** layer over the three signal stores rather than a dedicated write target. The controller reuses the `QueryTracesQuery`, `GetTraceByIdQuery`, and `GetTraceSummariesQuery` from the Query module to bridge traces with log and metric data.

The `signal_correlations` table is written by the background processing pipeline that runs correlation discovery: it scans traces, finds logs with matching `trace_id`, and records the relationship as a `SignalCorrelation` row.

---

## Cross-Signal Correlation Concepts

### Correlation Types

| Type               | Description                                                  |
| ------------------ | ------------------------------------------------------------ |
| `trace-log`        | A log record linked to an active trace via `trace_id`        |
| `trace-metric`     | A metric exemplar linked to a trace via `trace_id`           |
| `service-anomaly`  | A metric anomaly co-incident with errors in the same service |
| `deployment-event` | A deployment event correlated with latency or error spikes   |
| `alert-trace`      | An alert that fired during an active trace window            |

### Correlation Discovery

The correlation discovery pipeline runs as a background job on the `domain-events` BullMQ queue. For each completed trace it:

1. Searches `logs` for records where `trace_id` matches and `timestamp` falls within the trace duration.
2. Searches `exemplars` for records where `trace_id` matches.
3. Creates `SignalCorrelation` rows linking the signals via a shared `correlation_id`.

The `correlation_id` is a deterministic UUID derived from the signals being linked:

```typescript
const correlationId = uuidv5(
  `${traceId}:${signalType}:${signalId}`,
  TELEMETRYFLOW_NAMESPACE_UUID,
);
```

This prevents duplicate correlation records when the discovery pipeline re-processes a time window.

### Unified Timeline View

The timeline endpoint returns an ordered sequence of events from all signal types, sorted by timestamp, with their type indicated:

```json
[
  {
    "type": "span",
    "timestamp": 1719792000000,
    "data": { "spanName": "POST /api/v2/orders", "durationMs": 245 }
  },
  {
    "type": "log",
    "timestamp": 1719792100000,
    "data": { "severity": "WARN", "body": "Retry attempt 1/3" }
  },
  {
    "type": "log",
    "timestamp": 1719792200000,
    "data": { "severity": "ERROR", "body": "Connection timeout" }
  },
  {
    "type": "metric",
    "timestamp": 1719792150000,
    "data": { "metricName": "db.query.duration", "value": 1250.0 }
  }
]
```

---

## Architecture Diagram

```mermaid
sequenceDiagram
    participant TraceStore as ClickHouse: traces
    participant LogStore as ClickHouse: logs
    participant MetricStore as ClickHouse: exemplars
    participant Pipeline as Correlation Discovery Pipeline<br/>(domain-events queue)
    participant CorrelStore as ClickHouse: signal_correlations
    participant MV5m as signal_correlations_5m MV
    participant MV15m as signal_correlations_15m MV
    participant MV1h as signal_correlations_1h MV
    participant API as CorrelationsController<br/>/api/v2/telemetry/correlations
    participant CQRS as QueryBus
    participant Client as Frontend Dashboard

    TraceStore->>Pipeline: Trace completed event (trace_id, service_name, duration)
    Pipeline->>LogStore: SELECT * FROM logs WHERE trace_id = ?
    Pipeline->>MetricStore: SELECT * FROM exemplars WHERE trace_id = ?
    Pipeline->>CorrelStore: INSERT INTO signal_correlations (correlation records)
    CorrelStore-->>MV5m: trigger
    CorrelStore-->>MV15m: trigger
    CorrelStore-->>MV1h: trigger

    Client->>API: GET /timeline?serviceName=api-gateway&from=&to=
    API->>CQRS: GetTraceSummariesQuery(ctx, timeRange, filter)
    CQRS->>TraceStore: SELECT root spans for service in time range
    TraceStore-->>CQRS: trace summaries
    CQRS->>LogStore: SELECT logs for service in time range
    CQRS->>MetricStore: SELECT exemplars for service in time range
    CQRS-->>API: merged timeline events
    API-->>Client: { events: [ {type, timestamp, data} ] }

    Client->>API: GET /trace/:traceId
    API->>CQRS: GetTraceByIdQuery(ctx, traceId)
    CQRS->>TraceStore: SELECT spans
    CQRS->>LogStore: SELECT logs WHERE trace_id = traceId
    CQRS-->>API: full correlated trace view
    API-->>Client: { spans, logs, exemplars }
```

---

## Data Model — ClickHouse Table Structure

### Base Table: `signal_correlations`

```sql
CREATE TABLE telemetryflow_db.signal_correlations (
  -- When the correlation was established (millisecond precision)
  timestamp        DateTime64(3),

  -- Stable identifier for this correlation record
  -- Deterministic: uuidv5(traceId + signalType + signalId, namespace)
  correlation_id   String,

  -- Correlated signal references (Nullable — only relevant fields populated)
  trace_id         Nullable(String),
  span_id          Nullable(String),
  log_id           Nullable(String),
  metric_name      Nullable(String),

  -- Service that generated the correlated signals
  service_name     LowCardinality(String),

  -- Type of correlation (see correlation types table above)
  correlation_type LowCardinality(String),

  -- Contextual labels for filtering and display
  labels           Map(String, String),

  -- Multi-tenancy isolation
  organization_id  UUID,
  workspace_id     UUID,
  tenant_id        UUID
)
ENGINE = MergeTree()
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (service_name, correlation_id, timestamp)
TTL toDateTime(timestamp) + INTERVAL 7 DAY;
```

### Design Notes

- `correlation_id` is stored as `String` rather than `UUID` to accommodate both UUID v5 deterministic IDs and legacy hex correlation IDs from external systems.
- `trace_id`, `span_id`, `log_id`, and `metric_name` are `Nullable` because not all correlation types involve all signal types. A `trace-log` correlation has `trace_id` + `log_id`; a `trace-metric` has `trace_id` + `metric_name`.
- `service_name` and `correlation_type` are `LowCardinality` for dictionary compression.
- TTL matches exemplars at 7 days — correlations are ephemeral investigation aids, not long-term historical data.

---

## Materialized Views

Three `SummingMergeTree` materialized views aggregate correlation counts by type at 5-minute, 15-minute, and 1-hour granularities. These drive time-series panels showing "how many correlations of each type were established per minute" — a proxy for incident detection rate.

### signal_correlations_5m

```sql
CREATE MATERIALIZED VIEW telemetryflow_db.signal_correlations_5m
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMMDD(five_minutes)
ORDER BY (five_minutes, service_name, correlation_type)
AS SELECT
  toStartOfFiveMinutes(timestamp) AS five_minutes,
  service_name,
  correlation_type,
  organization_id,
  workspace_id,
  tenant_id,
  count() AS count
FROM telemetryflow_db.signal_correlations
GROUP BY five_minutes, service_name, correlation_type,
         organization_id, workspace_id, tenant_id;
```

### signal_correlations_15m

Same structure using `toStartOfFifteenMinutes(timestamp)`.

### signal_correlations_1h

Same structure using `toStartOfHour(timestamp)`.

### Count Query Pattern

```sql
SELECT
  toStartOfHour(hour)  AS ts,
  correlation_type,
  sum(count)           AS total_correlations
FROM telemetryflow_db.signal_correlations_1h
WHERE organization_id = toUUID('org-uuid')
  AND service_name    = 'api-gateway'
  AND hour >= parseDateTime64BestEffort('2026-06-24T00:00:00Z', 3)
  AND hour <= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 3)
GROUP BY ts, correlation_type
ORDER BY ts ASC;
```

---

## API Endpoints Reference

All endpoints are under `/api/v2/telemetry/correlations` and require JWT authentication + PermissionsGuard with `telemetry:correlations:read`.

| Method | Path              | Permission                    | Description                                                 |
| ------ | ----------------- | ----------------------------- | ----------------------------------------------------------- |
| `GET`  | `/`               | `telemetry:correlations:read` | Query signal correlations by time range and type            |
| `GET`  | `/trace/:traceId` | `telemetry:correlations:read` | Get all signals correlated to a specific trace ID           |
| `GET`  | `/service`        | `telemetry:correlations:read` | Get correlated signals grouped by a specific service        |
| `GET`  | `/timeline`       | `telemetry:correlations:read` | Unified timeline view (traces + logs + metrics interleaved) |

### GET / Query Parameters

| Parameter         | Type   | Required | Description                                        |
| ----------------- | ------ | -------- | -------------------------------------------------- |
| `from`            | string | yes      | Start time (ISO 8601 or Unix ms)                   |
| `to`              | string | yes      | End time (ISO 8601 or Unix ms)                     |
| `organizationId`  | string | yes      | Organization UUID                                  |
| `serviceName`     | string | no       | Filter by service name                             |
| `correlationType` | string | no       | Filter by type (`trace-log`, `trace-metric`, etc.) |

### GET /trace/:traceId Query Parameters

| Parameter        | Type   | Required | Description       |
| ---------------- | ------ | -------- | ----------------- |
| `organizationId` | string | yes      | Organization UUID |

### GET /service Query Parameters

| Parameter        | Type   | Required | Description                               |
| ---------------- | ------ | -------- | ----------------------------------------- |
| `serviceName`    | string | yes      | Service name to retrieve correlations for |
| `from`           | string | yes      | Start time (ISO 8601 or Unix ms)          |
| `to`             | string | yes      | End time (ISO 8601 or Unix ms)            |
| `organizationId` | string | yes      | Organization UUID                         |

### GET /timeline Query Parameters

| Parameter        | Type   | Required | Description                              |
| ---------------- | ------ | -------- | ---------------------------------------- |
| `serviceName`    | string | yes      | Service name for timeline view           |
| `from`           | string | yes      | Start time (ISO 8601 or Unix ms)         |
| `to`             | string | yes      | End time (ISO 8601 or Unix ms)           |
| `organizationId` | string | yes      | Organization UUID                        |
| `limit`          | number | no       | Max events per signal type (default: 50) |

---

## Query Examples

### 1. List all correlations for a service in the last hour

```http
GET /api/v2/telemetry/correlations
  ?serviceName=payment-service
  &from=2026-07-01T10:00:00Z
  &to=2026-07-01T11:00:00Z
  &organizationId=org-uuid
Authorization: Bearer <jwt>
```

### 2. Get all signals linked to a specific trace

```http
GET /api/v2/telemetry/correlations/trace/3f7e4b2c8d1a56f90e3b2c8d1a56f901
  ?organizationId=org-uuid
Authorization: Bearer <jwt>
```

**Response:**

```json
{
  "data": {
    "traceId":  "3f7e4b2c8d1a56f90e3b2c8d1a56f901",
    "spans":    [...],
    "logs":     [
      { "timestamp": 1719792100000, "severity": "WARN", "body": "Retry 1/3" },
      { "timestamp": 1719792200000, "severity": "ERROR", "body": "Connection timeout" }
    ],
    "exemplars": [
      { "metricName": "http.server.duration", "value": 2450.5, "timestamp": 1719792050000 }
    ]
  }
}
```

### 3. Unified timeline for incident investigation

```http
GET /api/v2/telemetry/correlations/timeline
  ?serviceName=payment-service
  &from=2026-07-01T09:45:00Z
  &to=2026-07-01T10:15:00Z
  &organizationId=org-uuid
  &limit=100
Authorization: Bearer <jwt>
```

**Response:**

```json
{
  "data": {
    "events": [
      {
        "type": "span",
        "timestamp": 1719791700000,
        "data": {
          "spanName": "charge.process",
          "durationMs": 3200,
          "statusCode": "ERROR"
        }
      },
      {
        "type": "log",
        "timestamp": 1719791710000,
        "data": {
          "severity": "ERROR",
          "body": "Stripe API timeout",
          "traceId": "abc"
        }
      },
      {
        "type": "metric",
        "timestamp": 1719791720000,
        "data": {
          "metricName": "stripe.request.duration",
          "value": 5000,
          "traceId": "abc"
        }
      }
    ],
    "total": 3,
    "serviceName": "payment-service"
  }
}
```

### 4. Correlation volume chart (type breakdown)

```http
GET /api/v2/telemetry/correlations
  ?from=2026-06-24T00:00:00Z
  &to=2026-07-01T00:00:00Z
  &organizationId=org-uuid
  &correlationType=trace-log
Authorization: Bearer <jwt>
```

### 5. Direct ClickHouse — correlation type distribution for the last 7 days

```sql
SELECT
  correlation_type,
  service_name,
  sum(count)    AS total
FROM telemetryflow_db.signal_correlations_1h
WHERE organization_id = toUUID('org-uuid')
  AND hour >= parseDateTime64BestEffort('2026-06-24T00:00:00Z', 3)
  AND hour <= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 3)
GROUP BY correlation_type, service_name
ORDER BY total DESC;
```

### 6. Find services with the most trace-log correlations (incident hotspots)

```sql
SELECT
  service_name,
  sum(count) AS correlation_count
FROM telemetryflow_db.signal_correlations_5m
WHERE organization_id   = toUUID('org-uuid')
  AND correlation_type  = 'trace-log'
  AND five_minutes >= parseDateTime64BestEffort('2026-07-01T00:00:00Z', 3)
GROUP BY service_name
ORDER BY correlation_count DESC
LIMIT 10;
```

### 7. Using the CQRS QueryBus directly (internal service usage)

```typescript
// In another NestJS service that needs correlated trace data
const result = await this.queryBus.execute(
  new GetTraceByIdQuery(
    TenantContext.create({ organizationId: "org-uuid" }),
    "trace-id-abc123",
  ),
);
// result contains spans + correlated logs + correlated exemplars
```

---

## Configuration — Environment Variables

| Variable                  | Default                 | Description                                        |
| ------------------------- | ----------------------- | -------------------------------------------------- |
| `CLICKHOUSE_HOST`         | `localhost`             | ClickHouse server hostname                         |
| `CLICKHOUSE_PORT`         | `8123`                  | ClickHouse HTTP port                               |
| `CLICKHOUSE_DB`           | `telemetryflow_db`      | Database prefix for table references               |
| `CLICKHOUSE_USER`         | `default`               | ClickHouse username                                |
| `CLICKHOUSE_PASSWORD`     | `""`                    | ClickHouse password                                |
| `REDIS_HOST`              | `localhost`             | Redis host for L2 cache                            |
| `REDIS_PORT`              | `6379`                  | Redis port                                         |
| `NATS_URL`                | `nats://localhost:4222` | NATS for cross-module correlation discovery events |
| `DEFAULT_ORGANIZATION_ID` | —                       | Fallback org UUID resolved at startup              |

---

## Testing

### Running Tests

```bash
# Correlations repository unit tests
pnpm test --testPathPattern="correlations.repository"

# All telemetry tests
pnpm test --testPathPattern="telemetry"

# With coverage
pnpm test:cov --testPathPattern="telemetry/correlations"
```

### Test Files

| File                                        | Layer      | Notes                    |
| ------------------------------------------- | ---------- | ------------------------ |
| `__tests__/correlations.repository.spec.ts` | Repository | Mocked ClickHouseService |

### Sample Tests

```typescript
describe("CorrelationsClickHouseRepository", () => {
  describe("ingest", () => {
    it("should insert correlation records without throwing", async () => {
      await expect(
        repository.ingest([
          {
            timestamp: new Date("2026-07-01T10:00:00Z"),
            correlationId: "corr-uuid-001",
            traceId: "trace-abc",
            logId: "log-xyz",
            metricName: null,
            serviceName: "api-gateway",
            correlationType: "trace-log",
            labels: { environment: "production" },
            organizationId: "org-uuid",
          },
        ]),
      ).resolves.not.toThrow();
    });
  });

  describe("query", () => {
    it("should return correlations within time range", async () => {
      const result = await repository.query({
        organizationId: "org-uuid",
        from: new Date("2026-07-01T00:00:00Z"),
        to: new Date("2026-07-01T23:59:59Z"),
      });
      expect(result.correlations).toBeDefined();
      expect(Array.isArray(result.correlations)).toBe(true);
    });

    it("should filter by correlation type", async () => {
      const result = await repository.query({
        organizationId: "org-uuid",
        from: new Date("2026-07-01T00:00:00Z"),
        to: new Date("2026-07-01T23:59:59Z"),
        correlationType: "trace-log",
      });
      result.correlations.forEach((c) => {
        expect(c.correlationType).toBe("trace-log");
      });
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

### 7-Day TTL Rationale

Signal correlations are ephemeral. Their primary use case is real-time incident investigation (minutes to hours) and short-term postmortems (24–72 hours). After 7 days the raw traces and logs they reference are typically within their own retention windows but the correlation records themselves consume storage without providing additional value.

For teams requiring longer correlation history, the Retention module can override the TTL. However, increasing beyond 30 days will require significant storage planning given that high-cardinality services can generate millions of correlation records per day.

### SummingMergeTree for Count MVs

The interval views use `SummingMergeTree` rather than `AggregatingMergeTree` because they only need `count()`. `SummingMergeTree` automatically merges rows with the same `ORDER BY` key by summing numeric columns — simpler and more efficient than storing aggregate function states when only a count is needed.

Queries against these views just use `sum(count)` rather than `countMerge(count)`, which is slightly cleaner and avoids the AggregatingMergeTree `Merge` suffix pattern.

### CQRS Query Delegation

The `CorrelationsController` delegates most data retrieval to `QueryBus` queries from the `query` module rather than directly querying ClickHouse. This provides:

1. Reuse of the trace retrieval logic with proper waterfall tree construction.
2. Consistent application of tenant scoping via `TenantContext` value objects.
3. Cache hits on recently-retrieved traces since `GetTraceByIdQuery` results are cached.

The correlation-specific `signal_correlations` table is queried directly only for aggregated analytics (counts, type breakdowns) not covered by the trace query handlers.

### Cross-Table Join Performance

The timeline endpoint performs implicit cross-signal joins by issuing three parallel queries (traces, logs, exemplars) and merging results in the application layer rather than as ClickHouse JOINs. This avoids the join spill risk for large time ranges and gives the application control over weighting and ordering of mixed signal types. For very large time ranges (>24 hours) the `limit` parameter should be reduced from the default 50 to 10–20 per signal type to bound response size.

### Deterministic Correlation IDs

Using `uuidv5` deterministic UUIDs for `correlation_id` ensures that re-running the correlation discovery pipeline over an already-processed time window produces identical rows. Combined with ClickHouse's MergeTree deduplication (via the `FINAL` keyword or `ReplacingMergeTree`) this prevents double-counting in count MVs.
