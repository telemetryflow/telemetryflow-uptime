# Query Module (TFQL — TelemetryFlow Query Language)

The Query module is the unified query layer for TelemetryFlow Uptime. It provides a purpose-built query language (TFQL) that is translated at runtime to ClickHouse SQL, PromQL-style expressions, or Elasticsearch DSL. All signal types (metrics, logs, traces, exemplars, correlations) and infrastructure resource types (Kubernetes, VMs, agents, uptime monitors, service maps, network maps) are queryable through a single, consistent surface.

> **Source location**: `backend/src/modules/query/`
>
> This README is placed under `backend/src/modules/telemetry/query/` as a reference entry point for TFQL queries against telemetry signal types.

---

## Table of Contents

1. [Module Overview](#module-overview)
2. [TFQL Syntax Reference](#tfql-syntax-reference)
3. [Query Targets and Data Sources](#query-targets-and-data-sources)
4. [TFQL to Backend Translation](#tfql-to-backend-translation)
5. [Architecture Diagram](#architecture-diagram)
6. [API Endpoints Reference](#api-endpoints-reference)
7. [CQRS Query Catalog](#cqrs-query-catalog)
8. [Query Examples](#query-examples)
9. [PromQL Compatibility](#promql-compatibility)
10. [Configuration — Environment Variables](#configuration--environment-variables)
11. [Testing](#testing)
12. [Performance Notes](#performance-notes)

---

## Module Overview

The Query module at `backend/src/modules/query/` follows DDD with CQRS:

- **Domain** — Value objects: `TenantContext`, `TimeRange`, `AggregationInterval`, `SignalType`, `InfrastructureType`. Interfaces: `IQueryBuilder`, `IQueryExecutor`, `IQueryResult`. Types: `TfqlAstNode`, `ParsedQuery`, `QueryTarget`, `TranslatedQuery`.

- **Application** — CQRS `IQueryHandler` implementations organized by target category:
  - **Signals**: `QueryMetrics.handler`, `QueryLogs.handler`, `QueryTraces.handler`
  - **Infrastructure**: `QueryK8s.handler`, `QueryVMs.handler`, `QueryAgents.handler`
  - **Monitoring**: `QueryUptime.handler`, `QueryServiceMap.handler`, `QueryNetworkMap.handler`, `QueryStatusPage.handler`
  - **Services**: `QueryBuilderService` (factory), `StatsAggregationService`

- **Infrastructure** — Three translation layers:
  - **Parsers** — `TfqlParser`, `PromQLParser`, `ElasticsearchParser`, `SQLParser`
  - **Translators** — `ClickHouseTranslator` (for signals), `PostgresTranslator` (for infrastructure metadata)
  - **Query Builders** — `MetricsQueryBuilder`, `LogsQueryBuilder`, `TracesQueryBuilder`; Kubernetes/VM/Agent builders for PostgreSQL
  - **Executors** — `ClickHouseQueryExecutor`, `PostgresQueryExecutor`
  - **Adapters** — `PromQLAdapter`, `ElasticsearchAdapter` for compatibility mode queries

- **Presentation** — Controllers for each target category that wire HTTP endpoints to `QueryBus` queries.

---

## TFQL Syntax Reference

TFQL (TelemetryFlow Query Language) is a declarative query language designed for observability data. It is case-insensitive for keywords and supports both uppercase and lowercase target names.

### Basic Grammar

```
FETCH <target>
  [WHERE <filter_expression>]
  [TIMERANGE LAST <duration> | FROM <datetime> TO <datetime>]
  [AGGREGATE <function> BY <field> INTERVAL <duration>]
  [GROUP BY <field>, ...]
  [ORDER BY <field> ASC|DESC]
  [LIMIT <n>]
  [OFFSET <n>]
```

### Supported Targets

#### Signal Targets (ClickHouse)

| Keyword        | Data Source         | Description                              |
|----------------|---------------------|------------------------------------------|
| `METRICS`      | `metrics` table     | OTLP metric time-series                  |
| `LOGS`         | `logs` table        | OTLP log records                         |
| `TRACES`       | `traces` table      | OTLP distributed trace spans             |
| `EXEMPLARS`    | `exemplars` table   | Metric-to-trace exemplar links           |
| `CORRELATIONS` | `signal_correlations` table | Cross-signal correlation records   |

#### Infrastructure Targets (PostgreSQL)

| Keyword         | Table                     | Description                         |
|-----------------|---------------------------|-------------------------------------|
| `AGENTS`        | `agents`                  | TFO-Agent registration records      |
| `VMS`           | `vm_instances`            | Virtual machine instances           |
| `CLUSTERS`      | `kubernetes_clusters`     | Kubernetes cluster registrations    |
| `NAMESPACES`    | `kubernetes_namespaces`   | K8s namespaces                      |
| `NODES`         | `kubernetes_nodes`        | K8s nodes                           |
| `PODS`          | `kubernetes_pods`         | K8s pods                            |
| `DEPLOYMENTS`   | `kubernetes_deployments`  | K8s deployments                     |
| `MONITORS`      | `uptime_monitors`         | Uptime check configurations         |
| `STATUS_PAGES`  | `status_pages`            | Status page configurations          |
| `SERVICES`      | `service_map_services`    | Service topology nodes              |

### Filter Operators

| Operator  | Syntax       | Description                        |
|-----------|--------------|------------------------------------|
| `=`       | `field = "value"` | Exact match                   |
| `!=`      | `field != "value"` | Not equal                     |
| `>`       | `field > 1000` | Greater than (numeric)          |
| `<`       | `field < 500`  | Less than (numeric)             |
| `>=`      | `field >= 200` | Greater than or equal           |
| `<=`      | `field <= 100` | Less than or equal              |
| `LIKE`    | `field LIKE "%pattern%"` | SQL LIKE pattern         |
| `REGEX`   | `field REGEX "^api-.*"` | Regular expression match |
| `IN`      | `field IN ("a", "b", "c")` | Set membership         |
| `NOT IN`  | `field NOT IN ("x", "y")` | Set exclusion           |
| `~`       | `field ~ "pattern"` | Alias for REGEX                |
| `!~`      | `field !~ "pattern"` | NOT REGEX                     |

### Aggregation Functions

| Function            | TFQL          | ClickHouse Translation         |
|---------------------|---------------|-------------------------------|
| `count`             | `COUNT()`     | `count()`                     |
| `sum`               | `SUM(value)`  | `sum(value)`                  |
| `avg`               | `AVG(value)`  | `avg(value)`                  |
| `min`               | `MIN(value)`  | `min(value)`                  |
| `max`               | `MAX(value)`  | `max(value)`                  |
| `rate`              | `RATE()`      | `count() / stepSeconds`       |
| `increase`          | `INCREASE()`  | `max(value) - min(value)`     |
| `irate`             | `IRATE()`     | Rate on last two data points  |
| `p50`               | `P50(value)`  | `quantile(0.50)(value)`       |
| `p75`               | `P75(value)`  | `quantile(0.75)(value)`       |
| `p90`               | `P90(value)`  | `quantile(0.90)(value)`       |
| `p95`               | `P95(value)`  | `quantile(0.95)(value)`       |
| `p99`               | `P99(value)`  | `quantile(0.99)(value)`       |
| `histogram_quantile`| `HISTOGRAM_QUANTILE(0.95, value)` | `quantile(0.95)(value)` |
| `topk`              | `TOPK(10, value)` | `SELECT ... ORDER BY value DESC LIMIT 10` |
| `bottomk`           | `BOTTOMK(10, value)` | `SELECT ... ORDER BY value ASC LIMIT 10` |

### Duration Syntax

| Suffix | Meaning  | Example   |
|--------|----------|-----------|
| `s`    | Seconds  | `30s`     |
| `m`    | Minutes  | `5m`      |
| `h`    | Hours    | `1h`      |
| `d`    | Days     | `7d`      |
| `w`    | Weeks    | `2w`      |
| `M`    | Months   | `1M` (30 days) |
| `y`    | Years    | `1y` (365 days) |

---

## Query Targets and Data Sources

The query module automatically routes each query to the correct database based on the target:

```mermaid
flowchart LR
    TFQL[TFQL Query] --> Parser[TFQL Parser\n(AST)]
    Parser --> Router{Target Router\ngetDataSource()}
    Router -->|SignalType| CHTrans[ClickHouse Translator]
    Router -->|InfrastructureType| PGTrans[PostgreSQL Translator]
    CHTrans --> CHExec[ClickHouse Executor]
    PGTrans --> PGExec[PostgreSQL Executor]
    CHExec --> Result[QueryResult]
    PGExec --> Result
```

Signal types always use ClickHouse. Infrastructure metadata types always use PostgreSQL. Cross-database queries (e.g., joining K8s pod metadata with metrics) use a federated approach: two parallel queries whose results are merged in the application layer.

---

## TFQL to Backend Translation

### ClickHouse Translation

The `ClickHouseTranslator` converts parsed TFQL AST nodes to parameterized ClickHouse SQL. Key behaviors:

1. **DateTime64 safety**: All datetime parameters are wrapped in `parseDateTime64BestEffort({param:String}, 3)` or `fromUnixTimestamp64Milli({param:UInt64})` — never compared directly against ISO 8601 strings.

2. **Table resolution**: `FETCH METRICS` resolves to the correct base table (or MV tier) based on the step parameter via `resolveRollupTable()`.

3. **Label predicates**: PromQL-style label matchers `{key="value"}` are translated to `metric_attributes[{key:String}] = {value:String}` for Map column access.

4. **Multi-tenancy injection**: `organization_id = {organizationId:String}` is always added as the first WHERE condition, regardless of user input.

5. **Aggregation MV awareness**: When translating `AGGREGATE AVG(value) BY metric_name INTERVAL 1h` the translator selects from `metrics_1h` and uses `avgMerge(avg_value)` instead of `avg(value)`.

### PostgreSQL Translation

The `PostgresTranslator` converts infrastructure TFQL queries to TypeORM-compatible parameterized SQL. It enforces soft delete filters (`deleted_at IS NULL`) and multi-tenancy (`organization_id = $1`) automatically.

### Translation Examples

```
TFQL Input:
  FETCH METRICS WHERE metric_name = "http.server.duration"
  AND service_name = "api-gateway"
  TIMERANGE LAST 1h
  AGGREGATE AVG(value) BY metric_name INTERVAL 5m

ClickHouse SQL Output:
  SELECT
    toStartOfFiveMinutes(five_minutes) AS ts,
    metric_name,
    avgMerge(avg_value)                AS value
  FROM telemetryflow_db.metrics_5m
  WHERE organization_id = {organizationId:String}
    AND metric_name = {metricName:String}
    AND service_name = {serviceName:String}
    AND five_minutes >= fromUnixTimestamp64Milli({startMs:UInt64})
    AND five_minutes <= fromUnixTimestamp64Milli({endMs:UInt64})
  GROUP BY ts, metric_name
  ORDER BY ts ASC
  LIMIT 3000
```

---

## Architecture Diagram

```mermaid
sequenceDiagram
    participant Client as Frontend / API Consumer
    participant Controller as Query Controller<br/>/api/v2/query
    participant Bus as QueryBus (CQRS)
    participant Handler as QueryMetrics.handler /<br/>QueryLogs.handler / etc.
    participant Builder as QueryBuilderService
    participant Parser as TfqlParser
    participant Translator as ClickHouseTranslator /<br/>PostgresTranslator
    participant DB as ClickHouse / PostgreSQL

    Client->>Controller: POST /query { tfql: "FETCH LOGS WHERE severity = 'ERROR' LAST 1h" }
    Controller->>Bus: QueryBus.execute(QueryLogsQuery)
    Bus->>Handler: execute(query)
    Handler->>Builder: builder.logs()
    Builder->>Parser: parse(tfqlString)
    Parser-->>Builder: TfqlAstNode (FetchNode)
    Builder->>Translator: translate(ast, tenantCtx, timeRange)
    Translator-->>Builder: { sql, params, dataSource }
    Builder->>DB: execute(sql, params)
    DB-->>Builder: result rows
    Builder-->>Handler: QueryResult<LogRecord[]>
    Handler-->>Bus: QueryResult
    Bus-->>Controller: QueryResult
    Controller-->>Client: { status: "success", data, total, metadata }
```

---

## API Endpoints Reference

The query module exposes endpoints under `/api/v2/query/` for unified TFQL query access, plus signal-specific `POST /query` endpoints on each telemetry controller.

### Unified Query Endpoint

Base path: `/api/v2/query`

| Method | Path        | Auth | Description                                              |
|--------|-------------|------|----------------------------------------------------------|
| `POST` | `/execute`  | JWT  | Execute a TFQL query and return results                  |
| `POST` | `/validate` | JWT  | Parse and validate a TFQL query without executing it     |
| `GET`  | `/schema`   | JWT  | Return available targets, fields, and aggregation functions |
| `POST` | `/explain`  | JWT  | Return the translated SQL without executing it           |

### POST /execute Request Body

```json
{
  "query":     "FETCH METRICS WHERE metric_name = \"http.server.duration\" TIMERANGE LAST 1h AGGREGATE AVG(value) INTERVAL 5m",
  "variables": { "serviceName": "api-gateway" },
  "timeout":   30000,
  "maxRows":   1000
}
```

**Response:**

```json
{
  "status": "success",
  "data": [...],
  "total": 12,
  "metadata": {
    "queryId":         "qry-uuid-123",
    "dialect":         "tfql",
    "parsedQuery":     { "target": "metrics", "aggregation": "avg", ... },
    "translatedQuery": { "sql": "SELECT ...", "dataSource": "clickhouse" },
    "executionTimeMs": 42,
    "cached":          false
  }
}
```

### POST /explain Request Body

```json
{
  "query": "FETCH LOGS WHERE severity = \"ERROR\" TIMERANGE LAST 6h"
}
```

**Response:**

```json
{
  "status": "success",
  "data": {
    "sql": "SELECT timestamp, service_name, severity_text, body FROM telemetryflow_db.logs WHERE organization_id = {organizationId:String} AND severity_text = {severity0:String} AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64}) AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64}) ORDER BY timestamp DESC LIMIT 3000",
    "params": { "severity0": "ERROR", "startMs": "...", "endMs": "..." },
    "dataSource": "clickhouse",
    "target": "logs"
  }
}
```

### Signal-Specific Query Endpoints

Each telemetry module controller also exposes `POST /query` for direct signal queries:

| Endpoint                            | Accepts                                                      |
|-------------------------------------|--------------------------------------------------------------|
| `POST /api/v2/v2/metrics/query`     | PromQL-style expression body                                 |
| `POST /api/v2/telemetry/logs/query` | JSON filter body (`severityLevels`, `services`, `query`, ...) |
| `POST /api/v2/telemetry/traces/query`| JSON filter body (`serviceName`, `statusCode`, ...)         |
| `POST /api/v2/telemetry/exemplars/query` | JSON body (`metricName`, `traceId`, `start`, `end`)   |

---

## CQRS Query Catalog

All queries are routed through NestJS `QueryBus`. Each query is a plain TS class with a typed result.

### Signal Queries

| Query Class                 | Handler                    | Returns                              |
|-----------------------------|----------------------------|--------------------------------------|
| `QueryMetricsQuery`         | `QueryMetrics.handler`     | `MetricQueryResult` (series + stats) |
| `QueryLogsQuery`            | `QueryLogs.handler`        | `LogQueryResult` (records + total)   |
| `QueryTracesQuery`          | `QueryTraces.handler`      | `TraceQueryResult` (spans + total)   |
| `GetTraceByIdQuery`         | `QueryTraces.handler`      | `TraceDetail` (waterfall tree)       |
| `GetTraceSummariesQuery`    | `QueryTraces.handler`      | `TraceSummary[]` (root spans)        |
| `GetTraceServiceNamesQuery` | `QueryTraces.handler`      | `string[]` (service list)            |
| `GetSpanNamesQuery`         | `QueryTraces.handler`      | `string[]` (span name list)          |
| `UnifiedSearchQuery`        | `UnifiedSearch.handler`    | Mixed results across all signal types|

### Infrastructure Queries

| Query Class          | Handler                | Returns                             |
|----------------------|------------------------|-------------------------------------|
| `QueryK8sQuery`      | `QueryK8s.handler`     | K8s resource records (pods, nodes)  |
| `QueryVMsQuery`      | `QueryVMs.handler`     | VM instance records                 |
| `QueryAgentsQuery`   | `QueryAgents.handler`  | Agent registration records          |

### Monitoring Queries

| Query Class              | Handler                    | Returns                          |
|--------------------------|----------------------------|----------------------------------|
| `QueryUptimeQuery`       | `QueryUptime.handler`      | Uptime monitor results           |
| `QueryServiceMapQuery`   | `QueryServiceMap.handler`  | Service dependency graph         |
| `QueryNetworkMapQuery`   | `QueryNetworkMap.handler`  | Network topology graph           |
| `QueryStatusPageQuery`   | `QueryStatusPage.handler`  | Status page and incident data    |

---

## Query Examples

### 1. HTTP error rate for a service over the last hour

```
FETCH METRICS
WHERE metric_name = "http.server.requests.total"
  AND labels["status_code"] >= "500"
  AND service_name = "payment-service"
TIMERANGE LAST 1h
AGGREGATE RATE() BY service_name INTERVAL 1m
```

Generated ClickHouse SQL:

```sql
SELECT
  toStartOfMinute(timestamp)  AS ts,
  service_name,
  count() / 60                AS rate_per_second
FROM telemetryflow_db.metrics
WHERE organization_id = {organizationId:String}
  AND metric_name = {metricName:String}
  AND metric_attributes[{lbl0:String}] >= {lbl0v:String}
  AND service_name = {serviceName:String}
  AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
  AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
GROUP BY ts, service_name
ORDER BY ts ASC
LIMIT 3000
```

### 2. Top 10 slowest spans in the last 24 hours

```
FETCH TRACES
WHERE status_code = "OK"
  AND service_name = "api-gateway"
TIMERANGE LAST 24h
ORDER BY duration_ns DESC
LIMIT 10
```

### 3. Error log rate grouped by service

```
FETCH LOGS
WHERE severity IN ("ERROR", "FATAL")
TIMERANGE LAST 6h
AGGREGATE COUNT() BY service_name INTERVAL 15m
ORDER BY service_name ASC
```

### 4. P95 latency time-series for a specific operation

```
FETCH TRACES
WHERE span_name = "POST /api/v2/orders"
  AND service_name = "api-gateway"
TIMERANGE LAST 7d
AGGREGATE P95(duration_ns) BY span_name INTERVAL 1h
```

Generated ClickHouse SQL (using traces_1h MV):

```sql
SELECT
  toStartOfHour(hour)                 AS ts,
  span_name,
  quantile(0.95)(p99_duration_ns)     AS value
FROM telemetryflow_db.traces_1h
WHERE organization_id = {organizationId:String}
  AND span_name = {spanName:String}
  AND service_name = {serviceName:String}
  AND hour >= fromUnixTimestamp64Milli({startMs:UInt64})
  AND hour <= fromUnixTimestamp64Milli({endMs:UInt64})
GROUP BY ts, span_name
ORDER BY ts ASC
LIMIT 3000
```

### 5. Kubernetes pod list with status filter

```
FETCH PODS
WHERE namespace = "production"
  AND status != "Running"
  AND labels["app"] = "api-gateway"
ORDER BY created_at DESC
LIMIT 50
```

Generated PostgreSQL:

```sql
SELECT *
FROM kubernetes_pods
WHERE organization_id = $1
  AND namespace = $2
  AND status != $3
  AND labels->>'app' = $4
  AND deleted_at IS NULL
ORDER BY created_at DESC
LIMIT 50
```

### 6. Exemplars correlated with high-latency traces

```
FETCH EXEMPLARS
WHERE metric_name = "http.server.duration"
  AND value > 1000
  AND service_name = "api-gateway"
TIMERANGE LAST 1h
ORDER BY value DESC
LIMIT 100
```

### 7. Cross-signal correlation query (unified search)

```
FETCH CORRELATIONS
WHERE service_name = "payment-service"
  AND correlation_type = "trace-log"
TIMERANGE LAST 24h
LIMIT 500
```

### 8. PromQL-compatible instant vector query (via metrics POST /query endpoint)

```
http_server_duration_seconds_sum{service_name="api-gateway"} / http_server_duration_seconds_count{service_name="api-gateway"}
```

The `parseQuery` method in `MetricsV2Controller` extracts the metric name and label selectors (`{key=value, key!=value, key=~regex}`) and translates them to ClickHouse SQL WHERE clauses.

### 9. TFQL via REST API

```http
POST /api/v2/query/execute
Content-Type: application/json
Authorization: Bearer <jwt>

{
  "query": "FETCH LOGS WHERE severity = \"ERROR\" AND service_name REGEX \"api-.*\" TIMERANGE LAST 30m LIMIT 100"
}
```

### 10. Validate a TFQL expression before submission

```http
POST /api/v2/query/validate
Content-Type: application/json
Authorization: Bearer <jwt>

{
  "query": "FETCH METRICS WHERE metric_name = \"cpu.usage\" TIMERANGE LAST 1h"
}
```

**Response:**

```json
{
  "status": "success",
  "data": {
    "valid": true,
    "target": "metrics",
    "warnings": []
  }
}
```

---

## PromQL Compatibility

The metrics `/query` POST endpoint accepts PromQL-style expressions for compatibility with Prometheus clients and Grafana data source plugins. The `parseQuery` method supports:

| PromQL Feature             | TFQL Equivalent                        | Status      |
|----------------------------|----------------------------------------|-------------|
| Metric selector            | `FETCH METRICS WHERE metric_name = X`  | Supported   |
| Label equality `{k="v"}`   | `AND labels["k"] = "v"`               | Supported   |
| Label inequality `{k!="v"}`| `AND labels["k"] != "v"`              | Supported   |
| Label regex `{k=~"v.*"}`   | `AND labels["k"] REGEX "v.*"`         | Supported   |
| Range vector `metric[5m]`  | `TIMERANGE LAST 5m`                    | Partial     |
| `rate()` function          | `AGGREGATE RATE()`                     | Supported   |
| `increase()` function      | `AGGREGATE INCREASE()`                 | Supported   |
| `histogram_quantile()`     | `AGGREGATE HISTOGRAM_QUANTILE(0.95)`   | Supported   |
| Binary operators (`+`, `/`)| Not supported in TFQL — use raw API   | Not supported |
| Instant vectors            | `instant: true` in POST body           | Supported   |
| Range vectors              | `start` + `end` + `step` in POST body  | Supported   |

For full PromQL compatibility (binary operations, label join, `absent()`, `clamp()`, etc.), use an external Prometheus-compatible proxy or Thanos query layer in front of TelemetryFlow.

---

## Configuration — Environment Variables

| Variable                   | Default               | Description                                              |
|----------------------------|-----------------------|----------------------------------------------------------|
| `CLICKHOUSE_HOST`          | `localhost`           | ClickHouse server hostname                               |
| `CLICKHOUSE_PORT`          | `8123`                | ClickHouse HTTP port                                     |
| `CLICKHOUSE_DB`            | `telemetryflow_db`    | Database prefix for all table references                 |
| `CLICKHOUSE_USER`          | `default`             | ClickHouse username                                      |
| `CLICKHOUSE_PASSWORD`      | `""`                  | ClickHouse password                                      |
| `POSTGRES_HOST`            | `localhost`           | PostgreSQL hostname                                      |
| `POSTGRES_PORT`            | `5432`                | PostgreSQL port                                          |
| `POSTGRES_DB`              | `telemetryflow`       | PostgreSQL database name                                 |
| `POSTGRES_USER`            | —                     | PostgreSQL username                                      |
| `POSTGRES_PASSWORD`        | —                     | PostgreSQL password                                      |
| `REDIS_HOST`               | `localhost`           | Redis host for query result cache                        |
| `REDIS_PORT`               | `6379`                | Redis port                                               |
| `REDIS_DB`                 | `0`                   | Redis DB index                                           |
| `TELEMETRY_SOFT_LIMIT`     | `3000`                | Default row limit in non-production                      |
| `TELEMETRY_HARD_LIMIT`     | `100000`              | Absolute row limit in production                         |
| `NODE_ENV`                 | `development`         | `production` enables the 100k hard limit                 |
| `DEFAULT_ORGANIZATION_ID`  | —                     | Fallback org UUID                                        |

---

## Testing

### Running Tests

```bash
# Run all query module tests
pnpm test --testPathPattern="modules/query"

# Run specific query builder tests
pnpm test --testPathPattern="MetricsQueryBuilder"
pnpm test --testPathPattern="LogsQueryBuilder"
pnpm test --testPathPattern="TracesQueryBuilder"

# Run stats aggregation tests
pnpm test --testPathPattern="StatsAggregationService"

# Run with coverage
pnpm test:cov --testPathPattern="modules/query"
```

### Test Files

| File                                              | Layer         | Coverage Focus                        |
|---------------------------------------------------|---------------|---------------------------------------|
| `__tests__/AgentsQueryBuilder.spec.ts`            | Builders      | Agent PostgreSQL query builder        |
| `__tests__/KubernetesQueryBuilder.spec.ts`        | Builders      | K8s resource query builder            |
| `__tests__/NetworkMapQueryBuilder.spec.ts`        | Builders      | Network topology queries              |
| `__tests__/PostgresQueryBuilder.spec.ts`          | Builders      | Base PostgreSQL query builder         |
| `__tests__/ServiceMapQueryBuilder.spec.ts`        | Builders      | Service dependency graph queries      |
| `__tests__/StatsAggregationService.spec.ts`       | Services      | Stats aggregation logic               |
| `__tests__/StatusPageQueryBuilder.spec.ts`        | Builders      | Status page and incident queries      |
| `__tests__/UptimeQueryBuilder.spec.ts`            | Builders      | Uptime monitor queries                |
| `__tests__/VMQueryBuilder.spec.ts`                | Builders      | VM infrastructure queries             |

### Sample Test — TFQL Parser

```typescript
describe('TfqlParser', () => {
  let parser: TfqlParser;

  beforeEach(() => {
    parser = new TfqlParser();
  });

  it('should parse a basic FETCH METRICS query', () => {
    const ast = parser.parse(
      'FETCH METRICS WHERE metric_name = "http.server.duration" TIMERANGE LAST 1h'
    );
    expect(ast.type).toBe('FETCH');
    expect(ast.target).toBe('metrics');
    expect(ast.timeRange).toEqual({ type: 'relative', value: 1, unit: 'h' });
    expect(ast.where[0]).toMatchObject({
      field: 'metric_name',
      operator: '=',
      value: 'http.server.duration',
    });
  });

  it('should parse aggregation with interval', () => {
    const ast = parser.parse(
      'FETCH LOGS WHERE severity = "ERROR" TIMERANGE LAST 6h AGGREGATE COUNT() BY service_name INTERVAL 15m'
    );
    expect(ast.aggregation).toMatchObject({
      function: 'count',
      groupBy: ['service_name'],
      interval: { value: 15, unit: 'm' },
    });
  });

  it('should throw TfqlParseError on invalid syntax', () => {
    expect(() => parser.parse('FETCH')).toThrow(TfqlParseError);
  });

  it('should parse REGEX operator', () => {
    const ast = parser.parse(
      'FETCH TRACES WHERE service_name REGEX "^api-.*" TIMERANGE LAST 1h'
    );
    expect(ast.where[0].operator).toBe('REGEX');
    expect(ast.where[0].value).toBe('^api-.*');
  });

  it('should parse IN operator with multiple values', () => {
    const ast = parser.parse(
      'FETCH LOGS WHERE severity IN ("ERROR", "FATAL", "WARN") TIMERANGE LAST 1h'
    );
    expect(ast.where[0].operator).toBe('IN');
    expect(ast.where[0].values).toEqual(['ERROR', 'FATAL', 'WARN']);
  });
});
```

### Sample Test — ClickHouse Translator

```typescript
describe('ClickHouseTranslator', () => {
  it('should inject organization_id as first WHERE condition', () => {
    const translated = translator.translate(ast, {
      organizationId: 'org-uuid',
    });
    expect(translated.sql).toMatch(/^.*WHERE organization_id = \{organizationId:String\}/s);
  });

  it('should wrap datetime params with parseDateTime64BestEffort', () => {
    const translated = translator.translate(ast, ctx);
    expect(translated.sql).toContain('parseDateTime64BestEffort');
    expect(translated.sql).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });

  it('should select from MV when step matches 1h tier', () => {
    const ast = parser.parse('FETCH METRICS WHERE metric_name = "cpu" TIMERANGE LAST 7d AGGREGATE AVG(value) INTERVAL 1h');
    const translated = translator.translate(ast, ctx);
    expect(translated.sql).toContain('metrics_1h');
    expect(translated.sql).toContain('avgMerge(avg_value)');
  });
});
```

### Coverage Requirements

| Layer           | Minimum |
|-----------------|---------|
| Domain          | 95%     |
| Application     | 90%     |
| Infrastructure  | 85%     |
| Presentation    | 85%     |
| Overall         | 90%     |

---

## Performance Notes

### MV-Aware Translation

The ClickHouseTranslator uses `resolveRollupTable(target, stepSeconds)` before generating SQL. For a 7-day time range with a 1-hour step, it selects from `metrics_1h` (AggregatingMergeTree) and uses `avgMerge(avg_value)` instead of `avg(value)` on the raw table. This reduces I/O by orders of magnitude for common dashboard time ranges.

### Query Planning

The translator applies the following heuristics:

1. **Step auto-calculation** — When `INTERVAL` is omitted, the translator calculates a step targeting at most 250 data points: `step = max(floor(rangeSeconds / 250), 15)`.

2. **Label filter bypass** — When `WHERE` contains Map column access (e.g., `labels["method"] = "GET"`), the translator cannot use MVs and falls back to the raw table. It logs a `WARN` when this occurs on time ranges exceeding 24 hours.

3. **Partition pruning** — All date filters use the column in the `PARTITION BY` key to ensure ClickHouse skips irrelevant partitions. For `metrics` this is `toYYYYMMDD(timestamp)`.

4. **LIMIT enforcement** — All queries apply `LIMIT {limit}` where limit is capped at `TELEMETRY_HARD_LIMIT` (100,000 in production). Queries requesting more rows receive an error response rather than silently returning a truncated result.

### Query Result Caching

The `StatsAggregationService` caches query results in Redis (L2) with a TTL determined by the time range:

| Query Range   | Cache TTL |
|---------------|-----------|
| Last 5 min    | No cache  |
| Last 1 hour   | 15 seconds|
| Last 24 hours | 60 seconds|
| Last 7 days   | 300 seconds|
| > 7 days      | 900 seconds|

Real-time dashboard panels (last 5 minutes) bypass caching entirely to ensure fresh data. Historical reports use longer TTLs since the underlying data does not change.

### Timeout Management

All query handlers apply a `max_execution_time: 60` ClickHouse setting and an outer `Promise.race` timeout of 65 seconds. Timed-out queries are logged with the translated SQL for debugging. Clients receive a structured error response:

```json
{
  "status":  "error",
  "error":   "Query execution timeout after 60s",
  "queryId": "qry-uuid-123"
}
```

### Parameterized Queries

All translated SQL uses ClickHouse named parameters (`{paramName:Type}`) rather than string interpolation. This prevents SQL injection, enables ClickHouse's query cache, and provides structured logging of query parameters separate from SQL text.
