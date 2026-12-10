# Telemetry Module

**Version**: 2.0.0
**Type**: Self-Contained DDD Module
**Status**: Production Ready

---

## Module Overview

Complete Telemetry & Observability module with 5 sub-modules:

- **Logs**: Log ingestion, storage, and querying (Loki-compatible)
- **Metrics**: Metrics collection and querying (Prometheus-compatible)
- **Traces**: Distributed tracing (Tempo/Jaeger-compatible)
- **Correlations**: Cross-signal correlation (metrics-logs-traces)
- **Exemplars**: Trace exemplars linked to metrics

### New in v2.0.0

- **Metrics Aggregation**: Time-based aggregation, histograms, percentiles, rate calculations
- **Full-Text Search**: Log search with highlighting, context, and faceted results
- **Latency Analysis**: Percentiles (P50-P999), histograms, anomaly detection
- **Trace Analysis**: Flamegraphs, critical path analysis, trace comparison

---

## Sub-Modules

### 1. Logs Sub-Module

- Log ingestion via OTLP, Loki API
- Log querying with LogQL
- **Full-text search with highlighting**
- **Log context (surrounding logs)**
- **Volume histograms and facets**
- Log aggregation and statistics
- Label-based filtering

### 2. Metrics Sub-Module

- Metrics ingestion via OTLP, Prometheus remote write
- PromQL query support
- **Time-based aggregation (1m, 5m, 15m, 1h, 6h, 1d)**
- **Histogram data with configurable buckets**
- **Percentile calculations (P50, P90, P95, P99)**
- **Rate and increase calculations**
- **Cardinality analysis**
- Label values and series queries

### 3. Traces Sub-Module

- Trace ingestion via OTLP, Jaeger, Zipkin
- Trace querying with filtering
- Service map generation
- **Latency percentiles (P50, P75, P90, P95, P99, P999)**
- **Latency distribution histograms**
- **Flamegraph generation**
- **Critical path analysis**
- **Trace comparison**
- **Anomaly detection**
- Span analysis

### 4. Correlations Sub-Module

- Cross-signal correlation
- Trace ID linking across logs and metrics
- Automated correlation discovery

### 5. Exemplars Sub-Module

- Exemplar ingestion with trace IDs
- Linking metrics to traces
- High-cardinality sampling

---

## Database Schema

### ClickHouse Tables

- `logs` - Log records with labels and body
- `metrics` - Time series metrics data
- `traces` - Trace spans with attributes
- `exemplars` - Metric exemplars with trace links

### PostgreSQL Tables

- `telemetry_sources` - Data source configurations
- `retention_policies` - Data retention rules (see Retention module)

---

## API Endpoints

### Logs

| Method | Endpoint                   | Description           |
| ------ | -------------------------- | --------------------- |
| POST   | `/logs/ingest`             | Ingest logs           |
| GET    | `/logs/query`              | Query logs with LogQL |
| GET    | `/logs/labels`             | Get log labels        |
| GET    | `/logs/label/:name/values` | Get label values      |
| GET    | `/logs/stats`              | Get log statistics    |

### Logs - Full-Text Search (NEW)

| Method | Endpoint                    | Description                      |
| ------ | --------------------------- | -------------------------------- |
| POST   | `/telemetry/logs/fts`       | Full-text search with highlights |
| GET    | `/telemetry/logs/context`   | Get surrounding log context      |
| GET    | `/telemetry/logs/volume`    | Get log volume histogram         |
| GET    | `/telemetry/logs/aggregate` | Aggregate logs by field          |

### Metrics

| Method | Endpoint                      | Description      |
| ------ | ----------------------------- | ---------------- |
| POST   | `/metrics/ingest`             | Ingest metrics   |
| GET    | `/metrics/query`              | Instant query    |
| GET    | `/metrics/query_range`        | Range query      |
| GET    | `/metrics/series`             | Get series       |
| GET    | `/metrics/labels`             | Get label names  |
| GET    | `/metrics/label/:name/values` | Get label values |

### Metrics - Aggregation (NEW)

| Method | Endpoint                         | Description                 |
| ------ | -------------------------------- | --------------------------- |
| GET    | `/telemetry/metrics/aggregate`   | Aggregate metrics over time |
| GET    | `/telemetry/metrics/histogram`   | Get histogram data          |
| GET    | `/telemetry/metrics/rate`        | Calculate rate of change    |
| GET    | `/telemetry/metrics/cardinality` | Get cardinality report      |

### Traces

| Method | Endpoint              | Description     |
| ------ | --------------------- | --------------- |
| POST   | `/traces/ingest`      | Ingest traces   |
| GET    | `/traces/query`       | Query traces    |
| GET    | `/traces/:traceId`    | Get trace by ID |
| GET    | `/traces/services`    | List services   |
| GET    | `/traces/operations`  | List operations |
| GET    | `/traces/service-map` | Get service map |

### Traces - Latency Analysis (NEW)

| Method | Endpoint                                   | Description              |
| ------ | ------------------------------------------ | ------------------------ |
| GET    | `/telemetry/traces/latency`                | Get latency percentiles  |
| GET    | `/telemetry/traces/latency/histogram`      | Get latency histogram    |
| GET    | `/telemetry/traces/services/latency`       | Get service latencies    |
| GET    | `/telemetry/traces/:traceId/flamegraph`    | Get flamegraph data      |
| GET    | `/telemetry/traces/:traceId/critical-path` | Get critical path        |
| GET    | `/telemetry/traces/compare`                | Compare two traces       |
| GET    | `/telemetry/traces/anomalies`              | Detect latency anomalies |

### Correlations

| Method | Endpoint                       | Description            |
| ------ | ------------------------------ | ---------------------- |
| GET    | `/correlations/trace/:traceId` | Get correlated signals |
| GET    | `/correlations/discover`       | Discover correlations  |
| POST   | `/correlations/link`           | Create manual link     |

### Exemplars

| Method | Endpoint                  | Description              |
| ------ | ------------------------- | ------------------------ |
| POST   | `/exemplars/ingest`       | Ingest exemplars         |
| GET    | `/exemplars/query`        | Query exemplars          |
| GET    | `/exemplars/metric/:name` | Get exemplars for metric |

---

## Data Flow

```
OTLP/Loki/Prometheus → Ingestion API → ClickHouse
                                          ↓
                                    Analysis Services
                                          ↓
Frontend ← Query API ← Query Engine ← ClickHouse
```

### Analysis Pipeline (NEW)

```
Raw Data (ClickHouse)
        ↓
┌───────────────────────────────────────────┐
│           Analysis Services               │
├─────────────┬─────────────┬───────────────┤
│   Metrics   │    Logs     │    Traces     │
│ Aggregation │   Search    │   Analysis    │
├─────────────┼─────────────┼───────────────┤
│ - Aggregate │ - FTS       │ - Percentiles │
│ - Histogram │ - Highlight │ - Histogram   │
│ - Rate      │ - Context   │ - Flamegraph  │
│ - Increase  │ - Facets    │ - Compare     │
│ - Cardinality│ - Volume   │ - Anomalies   │
└─────────────┴─────────────┴───────────────┘
        ↓
    API Response
```

---

## OpenTelemetry Support

### Supported Protocols

- OTLP/gRPC
- OTLP/HTTP (JSON, Protobuf)
- Prometheus remote write
- Loki push API
- Jaeger Thrift
- Zipkin JSON

### Semantic Conventions

- Resource attributes
- Span attributes
- Log attributes
- Metric attributes

---

## Analysis Features

### Metrics Aggregation Service

```typescript
// Time-based aggregation
GET /telemetry/metrics/aggregate?metricName=http_requests_total&interval=5m&from=...&to=...

// Response includes: avg, min, max, sum, count, p50, p90, p95, p99
```

### Logs Search Service

```typescript
// Full-text search with highlighting
POST /telemetry/logs/fts
{
  "query": "error connection timeout",
  "from": "2026-01-31T00:00:00Z",
  "to": "2026-01-31T12:00:00Z",
  "highlight": true
}

// Response includes highlights and facets
```

### Traces Analysis Service

```typescript
// Latency percentiles
GET /telemetry/traces/latency?serviceName=api-gateway&from=...&to=...

// Response: { p50, p75, p90, p95, p99, p999, avg, min, max, count }

// Flamegraph data
GET /telemetry/traces/:traceId/flamegraph

// Critical path
GET /telemetry/traces/:traceId/critical-path
```

---

## Module Commands

```bash
# Run migrations
pnpm migration:run:clickhouse

# Seed sample data
pnpm seed:telemetry

# Run tests
pnpm test:telemetry
```

---

## Multi-Tenancy

Telemetry data is scoped by:

```
Organization → Workspace → Tenant → Telemetry Data
```

All queries include tenant isolation via labels/attributes.

---

## Related Documentation

- [ERD.md](./ERD.md) - Entity Relationship Diagram
- [DFD.md](./DFD.md) - Data Flow Diagram
- [api/openapi.yaml](./api/openapi.yaml) - OpenAPI Specification
