# Cache Monitoring Module

The Cache Monitoring parent module unifies observability for all in-memory caching engines supported by TelemetryFlow. It provides a consistent DDD/CQRS architecture across three sub-modules (Redis, Memcache, Valkey) and a cross-engine inventory layer for fleet-wide visibility.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Sub-Modules](#sub-modules)
3. [DDD Layer Structure](#ddd-layer-structure)
4. [Entity Relationship Diagram](#entity-relationship-diagram)
5. [Data Flow Diagram](#data-flow-diagram)
6. [API Endpoints](#api-endpoints)
7. [Metric Names](#metric-names)
8. [Database Schema](#database-schema)
9. [Migration System](#migration-system)
10. [Seed Data](#seed-data)
11. [CQRS Patterns](#cqrs-patterns)
12. [Configuration](#configuration)
13. [Testing](#testing)
14. [Module Registration](#module-registration)

---

## Architecture Overview

Each cache engine has its own self-contained DDD module following the four-layer Clean Architecture pattern:

```
cache/
├── cache-redis/          # Redis monitoring (module code: CAH, sub-engine: redis)
├── cache-memcache/       # Memcache monitoring (sub-engine: memcache)
├── cache-valkey/         # Valkey monitoring (sub-engine: valkey)
└── cache-inventory/      # Cross-engine inventory aggregation
```

All sub-modules share an identical structural template derived from the Kafka queue pattern. The inventory module merges the three concrete repositories into a unified fleet view without introducing additional persistence.

---

## Sub-Modules

### cache-redis

Monitors Redis standalone, Cluster, and Sentinel deployments.

| Feature | Detail |
|---|---|
| Default port | 6379 |
| Migration ID range | `1723001*` |
| ClickHouse table | `db_redis_metrics` |
| Key metrics | `db.redis.connected_clients`, `db.redis.used_memory_bytes`, `db.redis.hit_ratio`, `db.redis.ops_per_sec` |

### cache-memcache

Monitors Memcache standalone and cluster deployments.

| Feature | Detail |
|---|---|
| Default port | 11211 |
| Migration ID range | `1723002*` |
| ClickHouse table | `db_memcache_metrics` |
| Key metrics | `db.memcache.curr_connections`, `db.memcache.bytes_used`, `db.memcache.get_hits`, `db.memcache.cmd_get` |

### cache-valkey

Monitors Valkey (Redis-compatible open-source fork) deployments.

| Feature | Detail |
|---|---|
| Default port | 6379 |
| Migration ID range | `1723003*` |
| ClickHouse table | `db_valkey_metrics` |
| Key metrics | `db.valkey.connected_clients`, `db.valkey.used_memory_bytes`, `db.valkey.hit_ratio`, `db.valkey.ops_per_sec` |

### cache-inventory

Provides a unified inventory view across all cache engine types.

- No additional persistence (reads from the three concrete repos)
- Supports filtering by `type`, `status`, and `search`
- Provides aggregated statistics (`total`, `byType`, `byStatus`, `healthy`, `degraded`, `unreachable`)
- Controller: `GET /cache-monitoring/inventory`

---

## DDD Layer Structure

Each sub-module follows the same four-layer structure:

```
{engine}/
├── domain/
│   ├── aggregates/
│   │   └── CacheInstance.ts              # Aggregate root: lifecycle, status transitions, domain events
│   ├── value-objects/
│   │   └── InstanceId.ts                 # UUID wrapper for type safety
│   └── repositories/
│       ├── ICacheRedisInstanceRepository.ts  (or Memcache/Valkey)
│       ├── ICacheRedisMetricsRepository.ts
│       └── index.ts
├── application/
│   ├── commands/
│   │   ├── RegisterInstance.command.ts
│   │   └── index.ts
│   ├── queries/
│   │   ├── GetOverview.query.ts
│   │   ├── GetInstanceMetrics.query.ts
│   │   └── index.ts
│   ├── handlers/
│   │   ├── RegisterInstance.handler.ts
│   │   ├── GetOverview.handler.ts
│   │   ├── GetInstanceMetrics.handler.ts
│   │   └── index.ts
│   └── dto/
│       └── CacheRedisDto.ts
├── infrastructure/
│   └── persistence/
│       ├── entities/
│       │   └── CacheRedisInstance.entity.ts
│       ├── migrations/
│       │   ├── postgres/
│       │   │   └── {timestamp}-CreateCache{Engine}InstancesTable.ts
│       │   └── clickhouse/
│       │       └── {timestamp}-CreateCache{Engine}Metrics.ts
│       ├── repositories/
│       │   ├── CacheRedisInstanceRepository.ts
│       │   └── CacheRedisMetricsRepository.ts
│       └── seeds/
│           ├── postgres/
│           │   └── cache-redis-instances.seed.ts
│           └── clickhouse/
│               └── {timestamp}-SeedCacheRedisInstance.ts
└── presentation/
    ├── controllers/
    │   ├── CacheRedisMonitoring.controller.ts
    │   └── index.ts
    └── dto/
        └── CacheRedisControllerDto.ts
```

---

## Entity Relationship Diagram

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ CACHE_REDIS_INSTANCES : "monitors"
    ORGANIZATIONS ||--o{ CACHE_MEMCACHE_INSTANCES : "monitors"
    ORGANIZATIONS ||--o{ CACHE_VALKEY_INSTANCES : "monitors"

    CACHE_REDIS_INSTANCES {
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
        uuid workspace_id
        uuid tenant_id
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    CACHE_MEMCACHE_INSTANCES {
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

    CACHE_VALKEY_INSTANCES {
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
    Agent["TFO-Agent\n(cache collector)"]
    OTLP["OTLP Ingestion\n/v1/metrics"]
    CH["ClickHouse\ndb_{engine}_metrics"]
    PG["PostgreSQL\ncache_{engine}_instances"]

    Agent -->|"OTLP/gRPC"| OTLP
    OTLP -->|"ingest pipeline"| CH

    FE["Frontend\nVue 3"]
    API["NestJS API\n/api/v2/cache-monitoring/{engine}"]

    FE -->|"GET /instances"| API
    FE -->|"GET /:id/metrics?metricNames=..."| API

    API -->|"TypeORM"| PG
    API -->|"ClickHouseService"| CH

    PG -->|"instance metadata"| API
    CH -->|"time-series points"| API
    API -->|"JSON response"| FE
```

---

## API Endpoints

All endpoints use the global `/api/v2/` prefix. Authentication requires JWT + `RequirePermissions`.

### Redis

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/cache-monitoring/redis` | `monitoring:cache-redis:read` | List all Redis instances |
| `GET` | `/cache-monitoring/redis/overview` | `monitoring:cache-redis:read` | Aggregated overview |
| `POST` | `/cache-monitoring/redis/instances` | `monitoring:cache-redis:write` | Register new instance |
| `GET` | `/cache-monitoring/redis/:id` | `monitoring:cache-redis:read` | Get instance detail |
| `GET` | `/cache-monitoring/redis/instances/:id/metrics` | `monitoring:cache-redis:read` | Time-series metrics |
| `GET` | `/cache-monitoring/redis/:id/metrics` | `monitoring:cache-redis:read` | Alias for metrics |

### Memcache

Same paths with `/cache-monitoring/memcache` prefix and `monitoring:cache-memcache:*` permissions.

### Valkey

Same paths with `/cache-monitoring/valkey` prefix and `monitoring:cache-valkey:*` permissions.

### Inventory

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/cache-monitoring/inventory` | `monitoring:cache-inventory:read` | List all instances (all types) |
| `GET` | `/cache-monitoring/inventory/stats` | `monitoring:cache-inventory:read` | Fleet statistics |
| `GET` | `/cache-monitoring/inventory/:id` | `monitoring:cache-inventory:read` | Get instance by ID |

#### Query Parameters (inventory list)

| Parameter | Type | Description |
|---|---|---|
| `types` | `redis\|memcache\|valkey` | Filter by engine type (can repeat) |
| `statuses` | `healthy\|degraded\|unreachable\|unknown` | Filter by status |
| `search` | string | Search by name or host |
| `page` | number | Page number (default: 1) |
| `pageSize` | number | Items per page (default: 20) |

---

## Metric Names

### Redis / Valkey Metrics

| Metric Name | Unit | Description |
|---|---|---|
| `db.redis.connected_clients` | count | Current connected clients |
| `db.redis.used_memory_bytes` | bytes | Memory used by Redis data |
| `db.redis.used_memory_rss_bytes` | bytes | Resident set size |
| `db.redis.memory_fragmentation_ratio` | ratio | Memory fragmentation ratio |
| `db.redis.ops_per_sec` | ops/s | Operations per second |
| `db.redis.hit_ratio` | percent | Keyspace hit ratio |
| `db.redis.evicted_keys_total` | count | Total evicted keys |
| `db.redis.expired_keys_total` | count | Total expired keys |
| `db.redis.keyspace_hits` | count | Keyspace hits |
| `db.redis.keyspace_misses` | count | Keyspace misses |
| `db.redis.total_commands_processed` | count | Total commands processed |
| `db.redis.uptime_seconds` | seconds | Server uptime |

Valkey uses identical metric names with `db.valkey.*` prefix.

### Memcache Metrics

| Metric Name | Unit | Description |
|---|---|---|
| `db.memcache.curr_connections` | count | Current connections |
| `db.memcache.bytes_used` | bytes | Memory currently used |
| `db.memcache.bytes_limit` | bytes | Total memory limit |
| `db.memcache.cmd_get` | count | Get commands |
| `db.memcache.cmd_set` | count | Set commands |
| `db.memcache.get_hits` | count | Get hits |
| `db.memcache.get_misses` | count | Get misses |
| `db.memcache.evictions` | count | Total evictions |
| `db.memcache.uptime_seconds` | seconds | Server uptime |

---

## Database Schema

### PostgreSQL Tables

All instance tables follow the same schema pattern:

```sql
CREATE TABLE cache_{engine}_instances (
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

CREATE INDEX idx_cache_{engine}_instances_org_status
    ON cache_{engine}_instances(organization_id, status);
CREATE INDEX idx_cache_{engine}_instances_org_type
    ON cache_{engine}_instances(organization_id, type);
CREATE INDEX idx_cache_{engine}_instances_last_seen
    ON cache_{engine}_instances(last_seen_at);
```

### ClickHouse Tables

```sql
CREATE TABLE {database}.db_{engine}_metrics
(
    timestamp       DateTime64(3),
    tenant_id       String,
    organization_id String,
    workspace_id    String,
    instance_id     String,
    host            String,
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

| Sub-Module | Range |
|---|---|
| cache-redis | `1723001*` |
| cache-memcache | `1723002*` |
| cache-valkey | `1723003*` |

### Running Migrations

```bash
# All cache migrations
pnpm db:migrate:postgres:cache
pnpm db:migrate:clickhouse:cache

# Specific engine
pnpm db:migrate:postgres -- --module cache-redis
```

### Migration Index Export Format

All index files MUST export a named array:

```typescript
// ✅ Correct
export const CacheRedisMigrations = [CreateCacheRedisInstances1723001000000];

// ❌ Wrong — will NOT be discovered by runner
export * from './1723001000000-CreateCacheRedisInstancesTable';
```

---

## Seed Data

Each sub-module seeds both PostgreSQL (instance records) and ClickHouse (7 days of hourly metrics):

```bash
pnpm db:seed
```

### Seed Instance IDs

| Engine | Instance ID |
|---|---|
| Redis | `a1000001-0001-0000-0000-000000000001` |
| Memcache | `a1000002-0001-0000-0000-000000000001` |
| Valkey | `a1000003-0001-0000-0000-000000000001` |

Seed data generates realistic traffic patterns: peak at 10am-2pm, low at 2am-6am using a sinusoidal model.

---

## CQRS Patterns

### Command: RegisterInstance

```typescript
// 1. Controller creates command
const cmd = new RegisterInstanceCommand(name, connectionConfig, orgId, workspaceId, tenantId, metadata);

// 2. Handler validates uniqueness
const existing = await instanceRepo.findByName(orgId, name);
if (existing) throw new BadRequestException(...);

// 3. Handler creates aggregate via factory
const instance = CacheInstance.register({ name, connectionConfig, organizationId: orgId });

// 4. Handler persists and publishes events
const saved = await instanceRepo.save(instance);
saved.getDomainEvents().forEach(e => eventBus.publish(e));
```

### Query: GetInstanceMetrics

```typescript
// Handler queries ClickHouse via metrics repository
const points = await metricsRepo.getTimeSeries({
  instanceId, organizationId,
  metricNames: ['db.redis.ops_per_sec', 'db.redis.hit_ratio'],
  startTime: from, endTime: to, stepSeconds: step
});
// Returns: Array<{ timestamp, metricName, value, labels }>
```

---

## Configuration

Environment variables required for cache monitoring:

| Variable | Description | Example |
|---|---|---|
| `REDIS_HOST` | Redis server hostname | `redis-primary.local` |
| `REDIS_PORT` | Redis server port | `6379` |
| `MEMCACHE_HOST` | Memcache hostname | `memcache-1.local` |
| `MEMCACHE_PORT` | Memcache port | `11211` |
| `VALKEY_HOST` | Valkey hostname | `valkey-1.local` |
| `VALKEY_PORT` | Valkey port | `6379` |
| `CLICKHOUSE_DB` | ClickHouse database | `telemetryflow_db` |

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
# Unit tests for cache modules
pnpm test -- --testPathPattern="monitoring/cache"

# With coverage
pnpm test:cov -- --testPathPattern="monitoring/cache"
```

### Test Structure

```typescript
// Arrange
const instance = CacheInstance.register({ name: 'redis-primary', connectionConfig, organizationId });

// Act
instance.updateStatus('healthy');

// Assert
expect(instance.status).toBe('healthy');
expect(instance.getDomainEvents()).toHaveLength(1);
```

### Key Test Scenarios

1. `CacheInstance.register()` — creates with `unknown` status, raises `CacheInstanceRegistered` event
2. `CacheInstance.updateStatus()` — raises `CacheInstanceStatusChanged` only when status changes
3. `CacheInstance.deregister()` — sets `deletedAt`, raises `CacheInstanceDeregistered`
4. `RegisterInstanceHandler` — rejects duplicate names within same organization
5. `GetOverviewHandler` — correctly tallies healthy/degraded/unreachable/unknown
6. `CacheInventoryService.listInstances()` — merges three repos, respects filters and pagination
7. `CacheInventoryService.getStats()` — aggregates `byType` and `byStatus`

---

## Module Registration

The three sub-modules and the inventory module must be registered in the parent monitoring module or `app.module.ts`:

```typescript
import { CacheRedisModule } from './cache/cache-redis/cache-redis.module';
import { CacheMemcacheModule } from './cache/cache-memcache/cache-memcache.module';
import { CacheValkeyModule } from './cache/cache-valkey/cache-valkey.module';
import { CacheInventoryModule } from './cache/cache-inventory/cache-inventory.module';

@Module({
  imports: [
    CacheRedisModule,
    CacheMemcacheModule,
    CacheValkeyModule,
    CacheInventoryModule,
  ],
})
export class MonitoringModule {}
```

Each sub-module exports its repositories so that `CacheInventoryModule` can inject them via import:

```typescript
// CacheInventoryModule imports all three engine modules
@Module({
  imports: [CacheRedisModule, CacheMemcacheModule, CacheValkeyModule],
  controllers: [CacheInventoryController],
  providers: [CacheInventoryService, CacheInventoryMapper],
  exports: [CacheInventoryService],
})
export class CacheInventoryModule {}
```

---

## Domain Invariants

The following business rules are enforced by the domain layer:

1. **Name uniqueness per organization**: No two instances of the same type may share a name within an organization.
2. **Status transition events**: Every status change raises a domain event — callers cannot silently mutate status.
3. **No-op protection**: `updateStatus()` is a no-op when the new status equals the current status.
4. **Soft delete only**: `deregister()` sets `deletedAt`; hard deletes are not supported.
5. **Reconstitution without events**: `CacheInstance.reconstitute()` restores from persistence without raising events (prevents replay on load).
6. **Sensitive field masking**: Passwords in `connectionConfig` are masked to `'********'` before API responses.
