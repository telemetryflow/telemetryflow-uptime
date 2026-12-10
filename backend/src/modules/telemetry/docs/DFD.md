# Data Flow Diagram (DFD) - Telemetry Module

## Overview

The Telemetry Module implements a comprehensive observability data pipeline for logs, metrics, and traces based on OpenTelemetry standards. It manages:

- **Logs**: Structured log ingestion and querying
- **Metrics**: Time-series metrics collection and analysis
- **Traces**: Distributed tracing with service maps
- **Correlations**: Cross-signal linking
- **Exemplars**: Metric-to-trace linkage

## Data Flow Diagram

```mermaid
flowchart TB
    subgraph External["External Systems"]
        Apps["Applications<br/>OTLP SDK"]
        Collectors["OTEL Collectors<br/>Prometheus, Loki"]
        Client["Frontend Client<br/>Query UI"]
    end

    subgraph TelemetryModule["Telemetry Module"]
        subgraph Ingestion["Ingestion Layer"]
            OTLP["OTLP Receiver<br/>gRPC/HTTP"]
            PrometheusRW["Prometheus<br/>Remote Write"]
            LokiPush["Loki<br/>Push API"]
            JaegerThrift["Jaeger<br/>Thrift"]
        end

        subgraph Processing["Processing Layer"]
            LogProcessor["Log Processor<br/>- Parse Labels<br/>- Extract Trace ID<br/>- Enrich Metadata"]
            MetricProcessor["Metric Processor<br/>- Aggregate<br/>- Downsample<br/>- Label Manipulation"]
            TraceProcessor["Trace Processor<br/>- Build Trace Tree<br/>- Calculate Duration<br/>- Service Graph"]
            Correlator["Correlator<br/>- Link Signals<br/>- Match Trace IDs<br/>- Build Context"]
        end

        subgraph Query["Query Layer"]
            LogQuery["Log Query Engine<br/>- LogQL Parser<br/>- Label Matcher<br/>- Full-text Search"]
            MetricQuery["Metric Query Engine<br/>- PromQL Parser<br/>- Range Queries<br/>- Aggregations"]
            TraceQuery["Trace Query Engine<br/>- Trace Lookup<br/>- Service Filter<br/>- Duration Filter"]
            ServiceMap["Service Map Builder<br/>- Edge Detection<br/>- Latency Calc<br/>- Error Rates"]
        end

        subgraph Controllers["Presentation Layer"]
            LogsController["Logs Controller"]
            MetricsController["Metrics Controller"]
            TracesController["Traces Controller"]
            CorrelationsController["Correlations Controller"]
            ExemplarsController["Exemplars Controller"]
        end
    end

    subgraph DataStores["Data Stores"]
        subgraph ClickHouse["ClickHouse Cluster"]
            LogsTable[("logs<br/>Partitioned by Date")]
            MetricsTable[("metrics<br/>Time Series")]
            TracesTable[("traces<br/>Span Data")]
            ExemplarsTable[("exemplars<br/>Trace Links")]
        end

        subgraph PostgreSQL["PostgreSQL"]
            SourcesTable[("telemetry_sources<br/>Configuration")]
            RetentionTable[("retention_policies<br/>TTL Rules")]
        end
    end

    %% Ingestion Flow
    Apps -->|OTLP| OTLP
    Collectors -->|Prometheus| PrometheusRW
    Collectors -->|Loki| LokiPush
    Collectors -->|Jaeger| JaegerThrift

    OTLP --> LogProcessor
    OTLP --> MetricProcessor
    OTLP --> TraceProcessor
    LokiPush --> LogProcessor
    PrometheusRW --> MetricProcessor
    JaegerThrift --> TraceProcessor

    %% Processing Flow
    LogProcessor -->|Write| LogsTable
    MetricProcessor -->|Write| MetricsTable
    TraceProcessor -->|Write| TracesTable
    LogProcessor --> Correlator
    MetricProcessor --> Correlator
    TraceProcessor --> Correlator
    Correlator -->|Write| ExemplarsTable

    %% Query Flow
    Client --> LogsController
    Client --> MetricsController
    Client --> TracesController
    Client --> CorrelationsController
    Client --> ExemplarsController

    LogsController --> LogQuery
    MetricsController --> MetricQuery
    TracesController --> TraceQuery
    TracesController --> ServiceMap
    CorrelationsController --> Correlator
    ExemplarsController --> MetricQuery

    LogQuery -->|Read| LogsTable
    MetricQuery -->|Read| MetricsTable
    TraceQuery -->|Read| TracesTable
    ServiceMap -->|Read| TracesTable
    Correlator -->|Read| LogsTable
    Correlator -->|Read| TracesTable

    %% Response Flow
    LogQuery -.-> LogsController
    MetricQuery -.-> MetricsController
    TraceQuery -.-> TracesController
    ServiceMap -.-> TracesController
    LogsController -.-> Client
    MetricsController -.-> Client
    TracesController -.-> Client

    style TelemetryModule fill:#e1f5ff
    style Ingestion fill:#fff4e1
    style Processing fill:#ffe1f5
    style Query fill:#e0ffff
    style ClickHouse fill:#e8f5e9
```

## Key Components

### Ingestion Protocols

| Protocol      | Port  | Format        | Use Case          |
| ------------- | ----- | ------------- | ----------------- |
| OTLP/gRPC     | 4317  | Protobuf      | Primary ingestion |
| OTLP/HTTP     | 4318  | JSON/Protobuf | HTTP clients      |
| Prometheus RW | 9090  | Snappy        | Prometheus compat |
| Loki Push     | 3100  | JSON          | Log aggregation   |
| Jaeger Thrift | 14268 | Thrift        | Legacy traces     |

### Data Processors

#### Log Processor

- Parses structured logs (JSON, logfmt)
- Extracts trace_id, span_id for correlation
- Enriches with resource attributes
- Applies label normalization

#### Metric Processor

- Handles gauge, counter, histogram, summary types
- Applies aggregation rules
- Downsamples for long-term storage
- Manages label cardinality

#### Trace Processor

- Builds trace trees from spans
- Calculates trace duration
- Generates service dependencies
- Detects errors and latency

#### Correlator

- Links logs to traces via trace_id
- Creates exemplars from metrics
- Builds cross-signal context

### Query Engines

#### LogQL Engine

```
{service="api"} |= "error" | json | status >= 500
```

- Label filtering
- Full-text search
- JSON parsing
- Aggregation functions

#### PromQL Engine

```
rate(http_requests_total[5m]) by (service)
```

- Instant queries
- Range queries
- Aggregation operators
- Vector operations

#### TraceQL Engine

```
{service.name="api" && status=error && duration>1s}
```

- Span attribute filtering
- Duration filtering
- Service filtering
- Structural queries

## Data Transformations

### Log Ingestion

**Input**: OTLP LogRecord

```json
{
  "timeUnixNano": 1704067200000000000,
  "severityText": "ERROR",
  "body": { "stringValue": "Connection failed" },
  "attributes": [{ "key": "user_id", "value": { "stringValue": "123" } }],
  "traceId": "abc123...",
  "spanId": "def456..."
}
```

**Processing**:

1. Convert timestamp to DateTime64
2. Extract severity level
3. Flatten attributes to Map
4. Extract resource attributes
5. Add tenant/org context

**Output**: ClickHouse row

### Metric Ingestion

**Input**: OTLP Metric

```json
{
  "name": "http_requests_total",
  "sum": {
    "dataPoints": [
      {
        "timeUnixNano": 1704067200000000000,
        "asDouble": 1234.0,
        "attributes": [{ "key": "method", "value": { "stringValue": "GET" } }]
      }
    ]
  }
}
```

**Processing**:

1. Extract metric type
2. Convert to time series format
3. Flatten attributes to labels
4. Apply label transformations
5. Add tenant/org context

**Output**: ClickHouse time series row

### Trace Ingestion

**Input**: OTLP Span

```json
{
  "traceId": "abc123...",
  "spanId": "def456...",
  "parentSpanId": "ghi789...",
  "name": "HTTP GET /api/users",
  "kind": "SERVER",
  "startTimeUnixNano": 1704067200000000000,
  "endTimeUnixNano": 1704067200100000000,
  "status": { "code": "OK" }
}
```

**Processing**:

1. Parse span hierarchy
2. Calculate duration
3. Extract service from resource
4. Build span tree
5. Add tenant/org context

**Output**: ClickHouse span row

## Performance Considerations

### ClickHouse Optimizations

| Optimization   | Description                   |
| -------------- | ----------------------------- |
| Partitioning   | By date for efficient TTL     |
| Ordering       | By tenant, service, timestamp |
| LowCardinality | For repeated string values    |
| Compression    | LZ4 for fast queries          |
| TTL            | Automatic data expiration     |

### Query Optimizations

| Technique          | Use Case                  |
| ------------------ | ------------------------- |
| Bloom filters      | Fast label lookups        |
| Materialized views | Pre-aggregated metrics    |
| Sampling           | High-volume trace queries |
| Caching            | Repeated query patterns   |

## Security Considerations

### Multi-Tenancy

- All data tagged with organization_id, tenant_id
- Queries filtered by tenant context
- No cross-tenant data access

### Data Privacy

- PII detection and masking (configurable)
- Attribute filtering rules
- Retention policies per data type

---

**License**: Apache-2.0
**Architecture**: Domain-Driven Design (DDD)
**Module Status**: Production-ready
**Last Updated**: 2025-01
