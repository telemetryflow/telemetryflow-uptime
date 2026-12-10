# Queue Monitoring Module

The Queue Monitoring parent module provides observability for all message broker and streaming platform engines supported by TelemetryFlow. It implements a consistent DDD/CQRS architecture across five sub-modules (Kafka, Confluent Kafka, RabbitMQ, NATS Core, NATS JetStream) and a cross-engine inventory layer for fleet-wide visibility.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Sub-Modules](#sub-modules)
3. [NATS Core vs JetStream Comparison](#nats-core-vs-jetstream-comparison)
4. [DDD Layer Structure](#ddd-layer-structure)
5. [Entity Relationship Diagram](#entity-relationship-diagram)
6. [Data Flow Diagram](#data-flow-diagram)
7. [API Endpoints](#api-endpoints)
8. [Metric Names](#metric-names)
9. [Database Schema](#database-schema)
10. [Migration System](#migration-system)
11. [Seed Data](#seed-data)
12. [CQRS Patterns](#cqrs-patterns)
13. [Queue Inventory Service](#queue-inventory-service)
14. [Testing](#testing)
15. [Module Registration](#module-registration)

---

## Architecture Overview

Each queue engine has its own self-contained DDD module:

```
queue/
├── queueing-kafka/           # Apache Kafka (module code: KFQ)
├── queueing-confluent-kafka/ # Confluent Kafka Platform (module code: CFQ)
├── queueing-rabbitmq/        # RabbitMQ (module code: RBT)
├── nats-core/                # NATS Core messaging (module code: NTC)
├── nats-jetstream/           # NATS JetStream persistent streaming (module code: NTJ)
└── queue-inventory/          # Cross-engine inventory aggregation
```

All sub-modules share an identical structural template. The inventory module merges all five concrete repositories into a unified fleet view without additional persistence.

---

## Sub-Modules

### queueing-kafka

Monitors Apache Kafka broker clusters.

| Feature | Detail |
|---|---|
| Default port | 9092 |
| Migration ID range | `1723004*` |
| ClickHouse table | `db_kafka_metrics` |
| Unique features | Bootstrap servers, Schema Registry URL, SASL/SCRAM |

### queueing-confluent-kafka

Monitors Confluent Kafka Platform (including Confluent Cloud).

| Feature | Detail |
|---|---|
| Default port | 9092 |
| Migration ID range | `1723005*` |
| ClickHouse table | `db_confluent_kafka_metrics` |
| Unique features | Confluent Cloud API, Schema Registry, ksqlDB metrics |

### queueing-rabbitmq

Monitors RabbitMQ message broker clusters.

| Feature | Detail |
|---|---|
| Default port | 5672 |
| Migration ID range | `1723006*` |
| ClickHouse table | `db_rabbitmq_metrics` |
| Unique features | Management API (port 15672), vhost isolation |

### nats-core

Monitors NATS Core (plain publish/subscribe) deployments.

| Feature | Detail |
|---|---|
| Default port | 4222 |
| Monitor port | 8222 |
| Migration ID range | `1723010*` |
| ClickHouse table | `db_nats_core_metrics` |
| Unique endpoints | `/connections`, `/subjects` |

### nats-jetstream

Monitors NATS JetStream (persistent streaming layer on top of NATS Core).

| Feature | Detail |
|---|---|
| Default port | 4222 |
| Monitor port | 8222 |
| Migration ID range | `1723011*` |
| ClickHouse table | `db_nats_jetstream_metrics` |
| Unique endpoints | `/streams`, `/consumers` |

---

## NATS Core vs JetStream Comparison

NATS provides two distinct messaging paradigms on the same server binary. Understanding the difference is critical for correct monitoring configuration.

| Dimension | NATS Core | NATS JetStream |
|---|---|---|
| **Delivery guarantee** | At-most-once (fire and forget) | At-least-once (persistent, with ack) |
| **Persistence** | No — messages are lost if no subscriber | Yes — messages are written to disk/memory streams |
| **Replay** | Not supported | Supported (replay from any sequence) |
| **Consumer tracking** | Ephemeral subscriptions only | Durable and ephemeral consumers with ack state |
| **Retention** | N/A | Configurable (limits, interest, workqueue) |
| **Subjects** | Any subject string | Streams capture matching subjects |
| **Horizontal scaling** | Via cluster routes | Via cluster routes + stream replicas |
| **Key-Value store** | No | Yes (built on JetStream) |
| **Object store** | No | Yes (built on JetStream) |
| **Primary metrics** | Connections, subscriptions, msg rate | Streams, consumers, pending msgs, bytes |
| **TelemetryFlow endpoint** | `/connections`, `/subjects` | `/streams`, `/consumers` |
| **ClickHouse table** | `db_nats_core_metrics` | `db_nats_jetstream_metrics` |
| **Permission prefix** | `monitoring:nats-core:*` | `monitoring:nats-jetstream:*` |
| **Typical use case** | Low-latency pub/sub, service mesh | Event sourcing, audit logs, task queues |
| **Default registration port** | 4222 | 4222 (same binary, JetStream is a feature flag) |
| **Monitor HTTP port** | 8222 | 8222 |

> **Tip**: A single NATS server can expose both Core and JetStream. TelemetryFlow treats them as separate monitored instances to allow independent metric collection granularity. If `jetstreamEnabled: true` is set on a Core instance, TelemetryFlow will automatically suggest registering it also as a JetStream instance.

---

## DDD Layer Structure

Each sub-module follows the same four-layer structure:

```
{engine}/
├── domain/
│   ├── aggregates/
│   │   └── {Engine}Instance.ts        # Aggregate root with lifecycle, events
│   ├── value-objects/
│   │   └── InstanceId.ts              # UUID value object
│   └── repositories/
│       ├── I{Engine}InstanceRepository.ts
│       ├── I{Engine}MetricsRepository.ts
│       └── index.ts
├── application/
│   ├── commands/
│   │   ├── RegisterInstance.command.ts
│   │   └── index.ts
│   ├── queries/
│   │   ├── GetOverview.query.ts
│   │   ├── GetInstanceMetrics.query.ts
│   │   ├── [GetStreams.query.ts]      # JetStream only
│   │   ├── [GetConsumers.query.ts]   # JetStream only
│   │   └── index.ts
│   ├── handlers/
│   │   ├── RegisterInstance.handler.ts
│   │   ├── GetOverview.handler.ts
│   │   ├── GetInstanceMetrics.handler.ts
│   │   ├── [GetStreams.handler.ts]    # JetStream only
│   │   ├── [GetConsumers.handler.ts] # JetStream only
│   │   └── index.ts
│   └── dto/
│       └── {Engine}Dto.ts
├── infrastructure/
│   └── persistence/
│       ├── entities/
│       │   └── {Engine}Instance.entity.ts
│       ├── migrations/
│       │   ├── postgres/
│       │   └── clickhouse/
│       ├── repositories/
│       │   ├── {Engine}InstanceRepository.ts
│       │   └── {Engine}MetricsRepository.ts
│       └── seeds/
│           ├── postgres/
│           └── clickhouse/
├── presentation/
│   ├── controllers/
│   │   ├── {Engine}.controller.ts
│   │   └── index.ts
│   └── dto/
│       └── {Engine}ControllerDto.ts
└── {engine}.module.ts
```

---

## Entity Relationship Diagram

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ QUEUEING_KAFKA_INSTANCES : "monitors"
    ORGANIZATIONS ||--o{ QUEUEING_CONFLUENT_KAFKA_INSTANCES : "monitors"
    ORGANIZATIONS ||--o{ QUEUEING_RABBITMQ_INSTANCES : "monitors"
    ORGANIZATIONS ||--o{ NATS_CORE_INSTANCES : "monitors"
    ORGANIZATIONS ||--o{ NATS_JETSTREAM_INSTANCES : "monitors"

    QUEUEING_KAFKA_INSTANCES {
        uuid id PK
        varchar name
        varchar type
        varchar host
        integer port
        varchar status
        jsonb connection_config
        timestamptz last_seen_at
        jsonb metadata
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    NATS_CORE_INSTANCES {
        uuid id PK
        varchar name
        varchar type
        varchar host
        integer port
        varchar status
        jsonb connection_config
        timestamptz last_seen_at
        jsonb metadata
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    NATS_JETSTREAM_INSTANCES {
        uuid id PK
        varchar name
        varchar type
        varchar host
        integer port
        varchar status
        jsonb connection_config
        timestamptz last_seen_at
        jsonb metadata
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }
```

---

## Data Flow Diagram

```mermaid
flowchart TD
    Agent["TFO-Agent\n(queue collector)"]
    OTLP["OTLP Ingestion\n/v1/metrics"]
    CH["ClickHouse\ndb_{engine}_metrics"]
    PG["PostgreSQL\n{engine}_instances"]

    Agent -->|"OTLP/gRPC"| OTLP
    OTLP -->|"ingest pipeline"| CH

    FE["Frontend\nVue 3"]
    API["NestJS API\n/api/v2/queueing-monitoring/{engine}"]

    FE -->|"GET /instances"| API
    FE -->|"GET /:id/metrics"| API
    FE -->|"GET /streams (JetStream)"| API
    FE -->|"GET /consumers (JetStream)"| API

    API -->|"TypeORM"| PG
    API -->|"ClickHouseService"| CH

    PG -->|"instance metadata"| API
    CH -->|"time-series points"| API
    API -->|"JSON response"| FE

    INV["Queue Inventory\n/queueing-monitoring/inventory"]
    FE -->|"GET /inventory"| INV
    INV -->|"fan-out to 5 repos"| PG
```

---

## API Endpoints

### Kafka

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/queueing-monitoring/kafka` | `monitoring:queueing-kafka:read` | List instances |
| `GET` | `/queueing-monitoring/kafka/overview` | `monitoring:queueing-kafka:read` | Fleet overview |
| `POST` | `/queueing-monitoring/kafka/instances` | `monitoring:queueing-kafka:write` | Register instance |
| `GET` | `/queueing-monitoring/kafka/:id` | `monitoring:queueing-kafka:read` | Instance detail |
| `GET` | `/queueing-monitoring/kafka/instances/:id/metrics` | `monitoring:queueing-kafka:read` | Time-series metrics |

### NATS Core

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/queueing-monitoring/nats-core` | `monitoring:nats-core:read` | List instances |
| `GET` | `/queueing-monitoring/nats-core/overview` | `monitoring:nats-core:read` | Fleet overview |
| `POST` | `/queueing-monitoring/nats-core/instances` | `monitoring:nats-core:write` | Register instance |
| `GET` | `/queueing-monitoring/nats-core/:id` | `monitoring:nats-core:read` | Instance detail |
| `GET` | `/queueing-monitoring/nats-core/instances/:id/metrics` | `monitoring:nats-core:read` | All metrics |
| `GET` | `/queueing-monitoring/nats-core/instances/:id/connections` | `monitoring:nats-core:read` | Connection metrics |
| `GET` | `/queueing-monitoring/nats-core/instances/:id/subjects` | `monitoring:nats-core:read` | Subject metrics |

### NATS JetStream

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/queueing-monitoring/nats-jetstream` | `monitoring:nats-jetstream:read` | List instances |
| `GET` | `/queueing-monitoring/nats-jetstream/overview` | `monitoring:nats-jetstream:read` | Fleet overview |
| `POST` | `/queueing-monitoring/nats-jetstream/instances` | `monitoring:nats-jetstream:write` | Register instance |
| `GET` | `/queueing-monitoring/nats-jetstream/:id` | `monitoring:nats-jetstream:read` | Instance detail |
| `GET` | `/queueing-monitoring/nats-jetstream/instances/:id/metrics` | `monitoring:nats-jetstream:read` | All metrics |
| `GET` | `/queueing-monitoring/nats-jetstream/instances/:id/streams` | `monitoring:nats-jetstream:read` | Stream metrics |
| `GET` | `/queueing-monitoring/nats-jetstream/instances/:id/consumers` | `monitoring:nats-jetstream:read` | Consumer metrics |

### Queue Inventory

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/queueing-monitoring/inventory` | `monitoring:queue-inventory:read` | List all instances (all engines) |
| `GET` | `/queueing-monitoring/inventory/stats` | `monitoring:queue-inventory:read` | Fleet statistics |
| `GET` | `/queueing-monitoring/inventory/:id` | `monitoring:queue-inventory:read` | Get instance by ID |

#### Inventory Query Parameters

| Parameter | Values | Description |
|---|---|---|
| `type` | `kafka\|confluent-kafka\|rabbitmq\|nats-core\|nats-jetstream` | Filter by engine |
| `status` | `healthy\|degraded\|unreachable\|unknown` | Filter by status |
| `search` | string | Search by name, host, or type |
| `page` | number | Page number (default: 1) |
| `pageSize` | number | Items per page (default: 20) |

---

## Metric Names

### Kafka / Confluent Kafka

| Metric Name | Unit | Description |
|---|---|---|
| `db.kafka.brokers_online` | count | Online broker count |
| `db.kafka.brokers_total` | count | Total broker count |
| `db.kafka.active_consumers` | count | Active consumer group count |
| `db.kafka.active_producers` | count | Active producer count |
| `db.kafka.messages_in_per_sec` | msg/s | Messages in per second |
| `db.kafka.bytes_in_per_sec` | bytes/s | Bytes in per second |
| `db.kafka.bytes_out_per_sec` | bytes/s | Bytes out per second |
| `db.kafka.under_replicated_partitions` | count | Under-replicated partitions |
| `db.kafka.offline_partitions` | count | Offline partitions (alert threshold: >0) |
| `db.kafka.isr_shrink_rate` | rate | ISR shrink rate |
| `db.kafka.uptime_seconds` | seconds | Broker uptime |

### NATS Core

| Metric Name | Unit | Description |
|---|---|---|
| `db.nats.connections` | count | Current active connections |
| `db.nats.total_connections` | count | Total connections since start |
| `db.nats.active_accounts` | count | Active accounts |
| `db.nats.subscriptions` | count | Active subscriptions |
| `db.nats.msgs_in_per_sec` | msg/s | Messages in per second |
| `db.nats.bytes_in_per_sec` | bytes/s | Bytes in per second |
| `db.nats.bytes_out_per_sec` | bytes/s | Bytes out per second |
| `db.nats.slow_consumers` | count | Slow consumers (alert threshold: >0) |
| `db.nats.routes` | count | Cluster routes (for clustered NATS) |
| `db.nats.uptime_seconds` | seconds | Server uptime |

### NATS JetStream

| Metric Name | Unit | Description |
|---|---|---|
| `db.nats.js_streams` | count | Total JetStream streams |
| `db.nats.js_consumers` | count | Total JetStream consumers |
| `db.nats.js_messages` | count | Total messages across all streams |
| `db.nats.js_bytes` | bytes | Total bytes across all streams |
| `db.nats.js_msgs_pending` | count | Messages pending delivery |
| `db.nats.js_bytes_pending` | bytes | Bytes pending delivery |
| `db.nats.js_msgs_in_per_sec` | msg/s | JetStream message ingest rate |
| `db.nats.js_bytes_in_per_sec` | bytes/s | JetStream byte ingest rate |
| `db.nats.js_api_total` | count | JetStream API calls |
| `db.nats.js_api_errors` | count | JetStream API errors |
| `db.nats.js.uptime_seconds` | seconds | JetStream server uptime |

### RabbitMQ

| Metric Name | Unit | Description |
|---|---|---|
| `db.rabbitmq.connections` | count | Active connections |
| `db.rabbitmq.channels` | count | Active channels |
| `db.rabbitmq.queues` | count | Total queues |
| `db.rabbitmq.messages_ready` | count | Messages ready for delivery |
| `db.rabbitmq.messages_unacked` | count | Unacknowledged messages |
| `db.rabbitmq.publish_rate` | msg/s | Message publish rate |
| `db.rabbitmq.deliver_rate` | msg/s | Message delivery rate |
| `db.rabbitmq.uptime_seconds` | seconds | Node uptime |

---

## Database Schema

### PostgreSQL

All engine tables follow the same schema:

```sql
CREATE TABLE {engine}_instances (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            VARCHAR(255) NOT NULL,
    type            VARCHAR(50) DEFAULT '{engine}',
    host            VARCHAR(500) NOT NULL,
    port            INTEGER NOT NULL,
    status          VARCHAR(20) DEFAULT 'unknown',
    connection_config JSONB DEFAULT '{}',
    last_seen_at    TIMESTAMPTZ,
    metadata        JSONB,
    organization_id UUID NOT NULL,
    workspace_id    UUID,
    tenant_id       UUID,
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);
```

### ClickHouse

```sql
CREATE TABLE {database}.db_{engine}_metrics
(
    timestamp       DateTime64(3),
    tenant_id       String,
    organization_id String,
    workspace_id    String,
    instance_id     String,
    metric_name     LowCardinality(String),
    value           Float64,
    labels          String
)
ENGINE = MergeTree()
PARTITION BY toYYYYMM(timestamp)
ORDER BY (organization_id, instance_id, metric_name, timestamp)
TTL timestamp + INTERVAL 90 DAY;
```

---

## Migration System

### ID Ranges

| Sub-Module | PostgreSQL Range | ClickHouse Range |
|---|---|---|
| queueing-kafka | `1723004*` | `1723004*` |
| queueing-confluent-kafka | `1723005*` | `1723005*` |
| queueing-rabbitmq | `1723006*` | `1723006*` |
| nats-core | `1723010*` | `1723010*` |
| nats-jetstream | `1723011*` | `1723011*` |

### Running Migrations

```bash
pnpm db:migrate:postgres:queue
pnpm db:migrate:clickhouse:queue

# Revert last queue migration
pnpm db:migrate:postgres:revert
```

---

## Seed Data

### Seed Instance IDs

| Engine | Instance ID |
|---|---|
| Kafka | `a1000004-0001-0000-0000-000000000001` |
| Confluent Kafka | `a1000005-0001-0000-0000-000000000001` |
| RabbitMQ | `a1000006-0001-0000-0000-000000000001` |
| NATS Core | `a1010000-0001-0000-0000-000000000001` |
| NATS JetStream | `a1011000-0001-0000-0000-000000000001` |

Seed metrics: 7 days of hourly data using sinusoidal traffic models.

---

## CQRS Patterns

### Common Command: RegisterInstance

```typescript
// 1. Validate uniqueness
const existing = await instanceRepo.findByName(orgId, name);
if (existing) throw new BadRequestException(...);

// 2. Create aggregate via factory
const instance = {Engine}Instance.register({ name, connectionConfig, organizationId });

// 3. Persist and publish domain events
const saved = await instanceRepo.save(instance);
saved.getDomainEvents().forEach(e => eventBus.publish(e));
```

### JetStream-Specific Queries

```typescript
// Streams query — uses predefined stream metric names
const streams = await metricsRepo.getTimeSeries({
  instanceId, organizationId,
  metricNames: ['db.nats.js_streams', 'db.nats.js_messages', 'db.nats.js_bytes', ...],
  startTime, endTime
});

// Consumers query
const consumers = await metricsRepo.getTimeSeries({
  instanceId, organizationId,
  metricNames: ['db.nats.js_consumers', 'db.nats.js_msgs_in_per_sec', ...],
  startTime, endTime
});
```

---

## Queue Inventory Service

The `QueueInventoryService` provides a unified view across all five engine types. It uses the discriminated union pattern internally:

```typescript
// Type guard via resolveSources()
private resolveSources(type?: string) {
  if (type === 'nats-core') return [{ repo: this.natsCoreRepo, type: 'nats-core' }];
  if (type === 'nats-jetstream') return [{ repo: this.natsJetstreamRepo, type: 'nats-jetstream' }];
  if (type === 'kafka') return [{ repo: this.kafkaRepo, type: 'kafka' }];
  // ... or return all 5 sources when no type filter
}
```

The `QueueInventoryItem` domain aggregate provides type-helper methods:

```typescript
item.isNats()   // true for 'nats-core' | 'nats-jetstream'
item.isKafka()  // true for 'kafka' | 'confluent-kafka'
item.isHealthy() // true for status === 'healthy'
item.isStale(thresholdMs) // true when lastSeenAt exceeds threshold
```

---

## Testing

### Coverage Requirements

| Layer | Minimum Coverage |
|---|---|
| Domain (aggregates, VOs) | 95% |
| Application (handlers) | 90% |
| Infrastructure (repositories) | 85% |
| Presentation (controllers) | 85% |

### Running Tests

```bash
pnpm test -- --testPathPattern="monitoring/queue"
pnpm test:cov -- --testPathPattern="monitoring/queue"
```

### Key Scenarios

1. `{Engine}Instance.register()` — creates with `unknown` status, raises `{Engine}InstanceRegistered` event
2. `{Engine}Instance.updateStatus()` — raises status change event only when status differs
3. `{Engine}Instance.deregister()` — soft-deletes and raises deregistered event
4. `RegisterInstanceHandler` — rejects duplicates by name within organization
5. `GetOverviewHandler` — correctly tallies 4 status buckets
6. `QueueInventoryService.listInstances()` — merges 5 repos, respects type/status/search filters
7. `QueueInventoryService.getStats()` — aggregates `byType` across all 5 engines
8. `GetStreamsHandler` — queries predefined JetStream stream metric names
9. `GetConsumersHandler` — queries predefined JetStream consumer metric names

---

## Module Registration

```typescript
import { QueueKafkaModule } from './queue/queueing-kafka/queueing-kafka.module';
import { QueueConfluentKafkaModule } from './queue/queueing-confluent-kafka/queueing-confluent-kafka.module';
import { QueueRabbitmqModule } from './queue/queueing-rabbitmq/queueing-rabbitmq.module';
import { NatsCoreModule } from './queue/nats-core/nats-core.module';
import { NatsJetstreamModule } from './queue/nats-jetstream/nats-jetstream.module';
import { QueueInventoryModule } from './queue/queue-inventory/queue-inventory.module';

@Module({
  imports: [
    QueueKafkaModule,
    QueueConfluentKafkaModule,
    QueueRabbitmqModule,
    NatsCoreModule,
    NatsJetstreamModule,
    QueueInventoryModule,
  ],
})
export class MonitoringModule {}
```

`QueueInventoryModule` imports all 5 engine modules to access their exported repositories:

```typescript
@Module({
  imports: [
    QueueKafkaModule,
    QueueConfluentKafkaModule,
    QueueRabbitmqModule,
    NatsCoreModule,
    NatsJetstreamModule,
  ],
  controllers: [QueueInventoryController],
  providers: [QueueInventoryService],
})
export class QueueInventoryModule {}
```

---

## Domain Invariants

All engine instances enforce these invariants:

1. **Name uniqueness per organization**: No two instances of the same engine may share a name within an organization.
2. **Status transition events**: Every status change emits a domain event.
3. **No-op protection**: `updateStatus()` is a no-op when the new status equals the current.
4. **Soft delete only**: `deregister()` sets `deletedAt`; hard deletes are not supported.
5. **Reconstitution without events**: Factory method `reconstitute()` restores from persistence without raising events.
6. **Sensitive field masking**: Passwords in `connectionConfig` are replaced with `'********'` before API responses.
7. **Metric query boundaries**: All ClickHouse queries use `fromUnixTimestamp64Milli()` instead of raw ISO 8601 strings to avoid `Cannot convert string to type DateTime64(3)` errors.
