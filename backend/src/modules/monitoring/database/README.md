# Database Monitoring Module

> Backend path: `backend/src/modules/monitoring/database/`
> Module family prefix: `DBM`

This module family provides end-to-end monitoring for 18 database engines organized into three tiers: **community/self-hosted**, **AWS managed (RDS)**, and **cloud-native** (Atlas, DynamoDB, Aurora). A shared inventory layer provides cross-engine registration, connection testing, and monitoring-rule management. The Query Analytics (QAN) engine delivers deep SQL-fingerprinting insights across all supported relational engines.

---

## Table of Contents

1. [Engine Overview](#engine-overview)
2. [Module Map](#module-map)
3. [DDD Layer Structure](#ddd-layer-structure)
4. [Shared Utility Layer](#shared-utility-layer)
5. [ClickHouse Table Strategy](#clickhouse-table-strategy)
6. [Aurora Topology Architecture](#aurora-topology-architecture)
7. [MongoDB Atlas Extension Pattern](#mongodb-atlas-extension-pattern)
8. [Query Analytics (QAN) Architecture](#query-analytics-qan-architecture)
9. [Inventory Module](#inventory-module)
10. [API Reference Summary](#api-reference-summary)
11. [Environment Variables](#environment-variables)
12. [Migration Ranges](#migration-ranges)
13. [Testing Strategy](#testing-strategy)
14. [Data Flow Diagrams](#data-flow-diagrams)

---

## Engine Overview

| # | Module Directory | Engine | Tier | Cloud | ClickHouse Tables |
|---|-----------------|--------|------|-------|-------------------|
| 1 | `db-postgresql` | PostgreSQL | Community | Self-hosted | `db_postgresql_metrics`, `db_postgresql_queries` |
| 2 | `db-mysql` | MySQL | Community | Self-hosted | `db_mysql_metrics`, `db_mysql_queries` |
| 3 | `db-clickhouse` | ClickHouse | Community | Self-hosted | `db_clickhouse_metrics`, `db_clickhouse_queries` |
| 4 | `db-mongodb-community` | MongoDB Community | Community | Self-hosted | `db_mongodb_metrics`, `db_mongodb_queries` |
| 5 | `db-mssql` | Microsoft SQL Server | Community | Self-hosted | `db_mssql_metrics`, `db_mssql_queries` |
| 6 | `db-mariadb` | MariaDB | Community | Self-hosted | `db_mariadb_metrics`, `db_mariadb_queries` |
| 7 | `db-percona` | Percona Server | Community | Self-hosted | `db_percona_metrics`, `db_percona_queries` |
| 8 | `db-cockroachdb` | CockroachDB | Community | Self-hosted | `db_cockroachdb_metrics`, `db_cockroachdb_queries` |
| 9 | `db-timescaledb` | TimescaleDB | Community | Self-hosted | `db_timescaledb_metrics`, `db_timescaledb_queries` |
| 10 | `db-sqlite3` | SQLite 3 | Community | Self-hosted | `db_sqlite3_metrics`, `db_sqlite3_integrity` |
| 11 | `db-aws-rds-postgresql` | AWS RDS PostgreSQL | AWS RDS | AWS | `db_rds_postgresql_metrics`, `db_rds_postgresql_pi_metrics`, `db_rds_postgresql_queries`, `db_rds_postgresql_events` |
| 12 | `db-aws-rds-mysql` | AWS RDS MySQL | AWS RDS | AWS | `db_rds_mysql_metrics`, `db_rds_mysql_queries`, `db_rds_mysql_events`, `db_rds_mysql_pi_metrics` |
| 13 | `db-aws-rds-mariadb` | AWS RDS MariaDB | AWS RDS | AWS | `db_rds_mariadb_metrics` |
| 14 | `db-aws-rds-aurora` | AWS Aurora (MySQL + PostgreSQL) | AWS Managed | AWS | `db_aurora_metrics`, `db_aurora_queries`, `db_aurora_events` |
| 15 | `db-aws-dynamodb` | AWS DynamoDB | AWS Native | AWS | `db_dynamodb_metrics`, `db_dynamodb_contributor_insights` |
| 16 | `db-mongodb-atlas` | MongoDB Atlas | Cloud Native | MongoDB Cloud | `db_mongodb_atlas_metrics`, `db_mongodb_atlas_queries` |
| 17 | `db-query-analytics` | QAN (cross-engine) | Shared | Any | `qan_query_samples`, `qan_query_stats` |
| 18 | `db-inventory` | DB Inventory | Platform | Any | `db_inventory_events` |

---

## Module Map

```
monitoring/database/
├── shared/
│   └── MetricsCache.ts           # Re-export from @/shared/cache/MetricsCache
├── db-inventory/                 # Cross-engine registration layer
├── db-query-analytics/           # QAN — SQL fingerprinting + slow query analytics
├── db-postgresql/                # Community PostgreSQL
├── db-mysql/                     # Community MySQL
├── db-clickhouse/                # Community ClickHouse monitoring
├── db-mongodb-community/         # Community MongoDB
├── db-mssql/                     # Microsoft SQL Server
├── db-mariadb/                   # MariaDB
├── db-percona/                   # Percona Server
├── db-cockroachdb/               # CockroachDB
├── db-timescaledb/               # TimescaleDB
├── db-sqlite3/                   # SQLite 3
├── db-aws-rds-postgresql/        # AWS RDS PostgreSQL (13-file standalone)
├── db-aws-rds-mysql/             # AWS RDS MySQL
├── db-aws-rds-mariadb/           # AWS RDS MariaDB
├── db-aws-rds-aurora/            # AWS Aurora — cluster topology + Global DB
├── db-aws-dynamodb/              # AWS DynamoDB — tables + GSI + DAX + Contributor Insights
└── db-mongodb-atlas/             # MongoDB Atlas — cloud tier metrics + Atlas Search
```

---

## DDD Layer Structure

Every engine module follows the same four-layer DDD structure:

```
db-{engine}/
├── domain/
│   ├── aggregates/               # Aggregate roots with consistency boundaries
│   ├── entities/                 # Sub-entities (e.g., AuroraInstance inside AuroraCluster)
│   ├── value-objects/            # Immutable VOs (InstanceId, ConnectionString, MetricName)
│   ├── events/                   # Domain events (InstanceRegistered, MetricCollected)
│   ├── repositories/             # Repository interfaces (contracts only, no framework deps)
│   └── services/                 # Domain services (pure business logic)
├── application/
│   ├── commands/                 # Write operations (Register, Deregister, IngestMetrics)
│   ├── queries/                  # Read operations (GetMetrics, ListInstances, GetTopology)
│   ├── handlers/                 # Command/Query handlers implementing CQRS
│   ├── event-handlers/           # Domain event subscribers
│   ├── dto/                      # Application-layer DTOs
│   └── services/                 # Application services (orchestration, caching)
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/             # TypeORM entities (PostgreSQL — config/state)
│   │   ├── repositories/         # Concrete repository implementations
│   │   ├── clickhouse/           # ClickHouse-specific repos (time-series data)
│   │   ├── migrations/           # SQL migration files
│   │   └── seeds/                # Development seed data
│   ├── services/                 # Technical services (AWS SDK wrappers, encryption)
│   ├── metrics/                  # Alert evaluators, metric collectors
│   └── messaging/                # NATS event processors
└── presentation/
    ├── controllers/              # REST controllers with Swagger decorators
    ├── dto/                      # Request/Response DTOs with class-validator
    ├── guards/                   # Authorization guards
    └── decorators/               # Custom decorators
```

All controllers use:
- `@ApiTags()`, `@ApiOperation()`, `@ApiResponse()` — Swagger documentation
- `@RequirePermissions('monitoring:db-{engine}:read|write')` — RBAC enforcement
- `@UseGuards(JwtAuthGuard, PermissionsGuard)` — authentication + authorization

---

## Shared Utility Layer

### MetricsCache (`shared/MetricsCache.ts`)

Re-exports `MetricsCache` and `getModuleCache` from the platform-wide `@/shared/cache/MetricsCache`. Every engine module uses this pattern to obtain a module-scoped cache instance:

```typescript
import { getModuleCache } from '@/shared/cache/MetricsCache';

@Injectable()
export class QueryAnalyticsService {
  private readonly cache = getModuleCache('db-query-analytics');

  async getCachedStats(key: string) {
    return this.cache.getOrSet(key, () => this.computeStats(key), 60_000);
  }
}
```

Do NOT import `ioredis` or `createClient` directly in service/application layers. All caching goes through `MetricsCache` / `getModuleCache()` which provides:
- L1 in-memory cache (60s TTL)
- L2 Redis cache (1800s TTL, DB 0)
- Automatic key prefixing (`tf:cache:`)

---

## ClickHouse Table Strategy

### DateTime Handling — CRITICAL Rule

**NEVER** pass ISO 8601 strings directly as `DateTime64(3)` typed parameters. ClickHouse cannot parse the `T` separator or the trailing `Z`. Instead, ALWAYS use `parseDateTime64BestEffort` in the SQL and pass raw `.toISOString()` strings in the params:

```typescript
// CORRECT
const query = `
  SELECT * FROM ${db}.db_rds_postgresql_metrics
  WHERE timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
    AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
`;
const params = {
  fromTime: from.toISOString(),   // "2026-01-01T00:00:00.000Z"
  toTime:   to.toISOString(),
};

// WRONG — runtime crash: "Cannot convert string to type DateTime64(3)"
const query = `WHERE timestamp >= {fromTime:DateTime64(3)}`;
const params = {
  fromTime: from.toISOString().replace('T', ' ').replace('Z', ''),
};
```

### Rollup Cascade

Each engine with high-frequency metrics follows a 4-tier rollup:

```
Raw data  →  1m materialized view  →  1h materialized view  →  1d materialized view
(< 6h)       (6h – 48h)              (48h – 30d)               (> 30d)
```

Example for Aurora:
```sql
-- Materialized views (auto-updated by ClickHouse MergeTree engine)
db_aurora_metrics_1m   -- AggregatingMergeTree, 1-minute buckets
db_aurora_metrics_1h   -- AggregatingMergeTree, 1-hour buckets
db_aurora_metrics_1d   -- AggregatingMergeTree, 1-day buckets
```

Repository pattern for table selection:

```typescript
selectTableForRange(from: Date, to: Date): string {
  const hours = (to.getTime() - from.getTime()) / (1000 * 60 * 60);
  if (hours <= 6)   return 'db_aurora_metrics';       // raw
  if (hours <= 48)  return 'db_aurora_metrics_1m';
  if (hours <= 720) return 'db_aurora_metrics_1h';    // 30 days
  return              'db_aurora_metrics_1d';
}
```

### Database Prefix Convention

All ClickHouse queries and migrations MUST qualify table names with the database:

```sql
-- CORRECT — in migration files
CREATE TABLE ${database}.db_rds_postgresql_metrics ( ... )

-- CORRECT — in repositories (via ClickHouseService.qualifyTable)
FROM ${this.clickhouse.qualifyTable('db_rds_postgresql_metrics')}

-- WRONG — creates table in 'default' database
CREATE TABLE db_rds_postgresql_metrics ( ... )
```

The database name is always sourced from `process.env.CLICKHOUSE_DB` (default: `telemetryflow_db`). Never hardcode it.

### TTL Policy

| Data Type | Raw TTL | Rollup Retention |
|-----------|---------|-----------------|
| RDS/Aurora metrics | 30 days | 1y (1d rollup) |
| DynamoDB metrics | 30 days | 1y (1d rollup) |
| SQLite3 metrics | 14 days | 90d (1h rollup) |
| Atlas metrics | 30 days | 1y (1d rollup) |
| QAN samples | 7 days | 90d (digest stats) |
| Inventory events | 90 days | — |

---

## Aurora Topology Architecture

AWS Aurora is a 13-file standalone module (`db-aws-rds-aurora/`) with no shared code with `db-aws-rds-postgresql`. This is intentional — Aurora's cluster/instance model, Global Database, Serverless v2, and Performance Insights PI API are fundamentally different from standard RDS.

### Cluster Data Model

```mermaid
erDiagram
  AuroraCluster {
    uuid id PK
    string cluster_identifier
    string engine
    string engine_version
    string endpoint
    string reader_endpoint
    string status
    boolean global_write_forwarding_enabled
    boolean iam_database_authentication_enabled
    uuid organization_id FK
  }

  AuroraInstance {
    uuid id PK
    uuid cluster_id FK
    string instance_identifier
    string db_instance_class
    string availability_zone
    boolean is_writer
    string status
  }

  AuroraGlobalCluster {
    uuid id PK
    string global_cluster_identifier
    string primary_cluster_arn
    boolean deletion_protection
    boolean storage_encrypted
  }

  AuroraCluster ||--o{ AuroraInstance : "has instances"
  AuroraGlobalCluster ||--o{ AuroraCluster : "replicates to"
```

### Topology Endpoint

The topology endpoint renders the cluster graph for the frontend's D3/ECharts topology view:

```
GET /api/v2/monitoring/db-aws-rds-aurora/clusters/:id/topology
```

Response shape:
```typescript
{
  cluster: AuroraCluster;
  instances: Array<{
    id: string;
    identifier: string;
    role: 'writer' | 'reader';
    az: string;
    instanceClass: string;
    status: string;
  }>;
  globalCluster?: {
    identifier: string;
    primaryArn: string;
    members: string[];
  };
}
```

The handler is in `AuroraCluster.controller.ts` → `GetClusterTopologyQuery` → `GetClusterTopologyHandler`:

```typescript
@Get(':id/topology')
@RequirePermissions('monitoring:db-aws-rds-aurora:read')
async getTopology(
  @Request() req: any,
  @Param('id', ParseUUIDPipe) id: string,
) {
  const { GetClusterTopologyQuery } = await import(
    '../../application/queries/get-cluster-topology.query'
  );
  return this.queryBus.execute(new GetClusterTopologyQuery(id, this.getOrgId(req)));
}
```

### Controller Organization (8 Controllers)

| Controller | Routes | Purpose |
|-----------|--------|---------|
| `AuroraCluster.controller` | `/clusters`, `/clusters/:id`, `/clusters/:id/topology` | CRUD + topology |
| `AuroraMetrics.controller` | `/clusters/:id/metrics` | Time-series metrics query |
| `AuroraPerformanceInsights.controller` | `/clusters/:id/pi/*` | PI wait events, top SQL |
| `AuroraEvents.controller` | `/clusters/:id/events` | Aurora maintenance/failover events |
| `AuroraIngest.controller` | `/ingest/*` | Agent → platform ingest endpoints |
| `AuroraServerless.controller` | `/clusters/:id/serverless` | v2 scaling ACU metrics |
| `AuroraGlobal.controller` | `/global-clusters` | Global Database read replicas |
| `AuroraFeatures.controller` | `/clusters/:id/features` | Blue/Green, Babelfish, ML services |

---

## MongoDB Atlas Extension Pattern

`db-mongodb-atlas` is a fully standalone module. It does NOT extend or import from `db-mongodb-community`. The two modules solve different problems:

| Aspect | `db-mongodb-community` | `db-mongodb-atlas` |
|--------|------------------------|-------------------|
| Connection | Direct TCP + TLS | Atlas Data API / Atlas Metrics API |
| Auth | MongoDB user/password | Atlas public+private API key (encrypted) |
| Metrics source | `db.serverStatus()`, `mongotop` | Atlas Monitoring REST API |
| Extra features | — | Atlas Search indexes, backup snapshots, cluster tiers |
| TypeORM entities | `MongodbInstance` | `AtlasConnectionEntity`, `AtlasClusterEntity`, `AtlasCollectionScheduleEntity` |

### Atlas-Specific Entities

```typescript
// AtlasConnectionEntity — stores encrypted API credentials
@Entity('atlas_connections')
export class AtlasConnectionEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  atlasGroupId: string;          // Atlas Project ID
  publicKey: string;             // Atlas API public key
  encryptedPrivateKey: string;   // AES-256-GCM encrypted
  encryptionIv: string;
  encryptionAuthTag: string;
  organizationId: string;
  workspaceId: string;
}

// AtlasClusterEntity — cluster discovery from Atlas API
@Entity('atlas_clusters')
export class AtlasClusterEntity {
  clusterType: 'REPLICASET' | 'SHARDED' | 'GEOSHARDED';
  providerName: 'AWS' | 'GCP' | 'AZURE' | 'TENANT';
  instanceSizeName: string;      // M0, M10, M30, ...
  regionName: string;
  diskSizeGb: number;
  backupEnabled: boolean;
  pitEnabled: boolean;           // Point-in-Time Recovery
  autoScalingCompute: boolean;
  autoScalingDisk: boolean;
  connectionStringSrv: string;
  connectionStringStd: string;
}
```

### Why Not Extend Community?

1. **No shared schema** — Atlas stores JSON from the REST API; Community stores raw BSON metrics.
2. **Different auth flow** — Atlas uses HMAC-signed API calls; Community uses MongoDB wire protocol.
3. **Different ClickHouse tables** — `db_mongodb_atlas_metrics` vs `db_mongodb_metrics` have different columns.
4. **Feature isolation** — Atlas collection schedules, search index sync, and backup snapshots have no equivalent in community.

If the requirement arises for shared domain types (e.g., shared `IMongoMetric` interface), introduce a shared domain VO in `shared/` — do NOT create direct module-to-module imports.

---

## Query Analytics (QAN) Architecture

The QAN module (`db-query-analytics`) provides normalized SQL analytics across PostgreSQL, MySQL, Aurora, RDS variants, and ClickHouse.

### SQL Fingerprinting

Fingerprinting normalizes query text to a canonical digest:
1. Strip string literals → `?`
2. Collapse numeric literals → `?`
3. Normalize whitespace
4. Strip leading comments
5. Lowercase keywords

```typescript
// QueryAnalyticsService.deriveTablesFromSql()
function fingerprint(sql: string): string {
  return sql
    .replace(/'[^']*'/g, '?')          // string literals
    .replace(/\b\d+(\.\d+)?\b/g, '?') // numeric literals
    .replace(/\s+/g, ' ')              // whitespace
    .replace(/\/\*.*?\*\//gs, '')      // block comments
    .trim()
    .toLowerCase();
}
```

The resulting digest is stored as `query_hash` (SHA-256 of fingerprint) in `qan_query_samples`.

### Configurable Slow Query Threshold

The slow query threshold is a runtime parameter — never hardcoded:

```typescript
// Passed from API request → service → repository
async listSlowQueries(params: {
  connectionId: string;
  organizationId: string;
  minDurationMs?: number;   // configurable threshold (default: 1000ms)
  from: Date;
  to: Date;
  page?: number;
  limit?: number;
}): Promise<{ items: SlowQueryResult[]; total: number }> { ... }
```

The frontend passes `minDurationMs` from the UI threshold slider. The backend never imposes a fixed threshold.

### Caching Pattern

QAN results are cached via `getModuleCache()` — not directly through ioredis:

```typescript
@Injectable()
export class QueryAnalyticsService {
  private readonly cache = getModuleCache('db-query-analytics');

  async getQueryDetail(id: string, orgId: string): Promise<QueryDetail> {
    const cacheKey = `qan:detail:${orgId}:${id}`;
    return this.cache.getOrSet(
      cacheKey,
      () => this.repo.getQueryDetail(id, orgId),
      300_000, // 5 minutes
    );
  }
}
```

### QAN ClickHouse Tables

```sql
-- Raw query samples (7-day TTL)
CREATE TABLE ${database}.qan_query_samples (
  timestamp       DateTime64(3),
  organization_id String,
  workspace_id    String,
  instance_id     String,
  engine_type     String,       -- 'postgresql' | 'mysql' | 'aurora' | ...
  query_hash      String,       -- SHA-256 of fingerprinted SQL
  query_text      String,
  duration_ms     Float64,
  rows_examined   UInt64,
  rows_sent       UInt64,
  db_name         String,
  db_user         String,
  labels          Map(String, String)
) ENGINE = MergeTree()
  PARTITION BY toYYYYMMDD(timestamp)
  ORDER BY (organization_id, instance_id, timestamp)
  TTL timestamp + INTERVAL 7 DAY;

-- Aggregated digest stats (90-day TTL)
CREATE TABLE ${database}.qan_query_stats (
  period_start    DateTime64(3),
  organization_id String,
  instance_id     String,
  query_hash      String,
  query_text      String,
  exec_count      UInt64,
  total_time_ms   Float64,
  avg_time_ms     Float64,
  p95_time_ms     Float64,
  p99_time_ms     Float64,
  max_time_ms     Float64,
  rows_examined   UInt64,
  rows_sent       UInt64
) ENGINE = SummingMergeTree()
  ORDER BY (organization_id, instance_id, query_hash, period_start)
  TTL period_start + INTERVAL 90 DAY;
```

---

## Inventory Module

`db-inventory` is the cross-engine registration layer. All database instances — regardless of engine — are registered here before engine-specific monitoring begins.

### Responsibilities

1. **Instance registration** — Stores connection config (encrypted credentials, host, port, engine type)
2. **Connection testing** — Ad-hoc and scheduled connectivity verification
3. **Monitoring rules** — Per-instance alert thresholds, collection intervals, enabled metrics
4. **Fleet stats** — Cross-engine count/status aggregates (by type, provider, status)
5. **Tag management** — Free-form key-value tags for filtering and grouping
6. **Event auditing** — All state changes written to `db_inventory_events` in ClickHouse

### Registration Flow

```mermaid
sequenceDiagram
  participant Frontend
  participant InventoryController
  participant RegisterInstanceHandler
  participant ConnectionTesterService
  participant InventoryRepository
  participant InventoryEventCHRepository

  Frontend->>InventoryController: POST /db-inventory/instances
  InventoryController->>RegisterInstanceHandler: execute(RegisterInstanceCommand)
  RegisterInstanceHandler->>ConnectionTesterService: testConnection(config)
  ConnectionTesterService-->>RegisterInstanceHandler: ConnectionTestResult
  RegisterInstanceHandler->>InventoryRepository: save(DatabaseInstance)
  RegisterInstanceHandler->>InventoryEventCHRepository: insert(REGISTERED event)
  InventoryController-->>Frontend: InstanceDto
```

### InventoryEventCHRepository — Non-Blocking Design

The ClickHouse event repository is intentionally non-blocking: if the `db_inventory_events` table does not exist yet (e.g., migration has not run), the insert silently logs a warning and continues. This prevents failed migrations from blocking all inventory write operations:

```typescript
async insert(event: InventoryEvent): Promise<void> {
  try {
    await this.client.insert({ ... });
  } catch (err) {
    // Non-blocking: log warning, do not re-throw
    this.logger.warn(`Failed to insert event: ${err?.message}`);
  }
}
```

### Supported Engine Types

The inventory registry supports all 18 engines via `TypeMetadataRegistryService`:

```typescript
const SUPPORTED_ENGINES = [
  'postgresql', 'mysql', 'clickhouse', 'mongodb', 'mssql', 'mariadb',
  'percona', 'cockroachdb', 'timescaledb', 'sqlite3',
  'aws-rds-postgresql', 'aws-rds-mysql', 'aws-rds-mariadb',
  'aws-rds-aurora', 'aws-dynamodb', 'mongodb-atlas',
];
```

---

## API Reference Summary

All endpoints use the global prefix `/api/v2/`. Controllers do NOT include `v2/` in `@Controller()`.

### Inventory

```
GET    /api/v2/monitoring/db-inventory/instances
POST   /api/v2/monitoring/db-inventory/instances
GET    /api/v2/monitoring/db-inventory/instances/:id
PATCH  /api/v2/monitoring/db-inventory/instances/:id
DELETE /api/v2/monitoring/db-inventory/instances/:id
POST   /api/v2/monitoring/db-inventory/instances/:id/test-connection
GET    /api/v2/monitoring/db-inventory/instances/:id/rules
POST   /api/v2/monitoring/db-inventory/instances/bulk
GET    /api/v2/monitoring/db-inventory/fleet/stats
GET    /api/v2/monitoring/db-inventory/types
```

### Aurora

```
GET    /api/v2/monitoring/db-aws-rds-aurora/clusters
POST   /api/v2/monitoring/db-aws-rds-aurora/clusters
GET    /api/v2/monitoring/db-aws-rds-aurora/clusters/:id
GET    /api/v2/monitoring/db-aws-rds-aurora/clusters/:id/topology
GET    /api/v2/monitoring/db-aws-rds-aurora/clusters/:id/metrics
GET    /api/v2/monitoring/db-aws-rds-aurora/clusters/:id/pi/top-sql
GET    /api/v2/monitoring/db-aws-rds-aurora/clusters/:id/pi/wait-events
GET    /api/v2/monitoring/db-aws-rds-aurora/clusters/:id/events
GET    /api/v2/monitoring/db-aws-rds-aurora/clusters/:id/serverless
GET    /api/v2/monitoring/db-aws-rds-aurora/global-clusters
```

### DynamoDB

```
GET    /api/v2/monitoring/db-aws-dynamodb/tables
POST   /api/v2/monitoring/db-aws-dynamodb/tables
GET    /api/v2/monitoring/db-aws-dynamodb/tables/:id
GET    /api/v2/monitoring/db-aws-dynamodb/tables/:id/metrics
GET    /api/v2/monitoring/db-aws-dynamodb/tables/:id/contributor-insights
GET    /api/v2/monitoring/db-aws-dynamodb/tables/:id/gsi
```

### SQLite3

```
GET    /api/v2/monitoring/db-sqlite3/instances
POST   /api/v2/monitoring/db-sqlite3/instances
GET    /api/v2/monitoring/db-sqlite3/instances/:id
GET    /api/v2/monitoring/db-sqlite3/instances/:id/metrics
GET    /api/v2/monitoring/db-sqlite3/instances/:id/integrity
POST   /api/v2/monitoring/db-sqlite3/instances/:id/integrity/trigger
```

### MongoDB Atlas

```
GET    /api/v2/monitoring/db-mongodb-atlas/connections
POST   /api/v2/monitoring/db-mongodb-atlas/connections
GET    /api/v2/monitoring/db-mongodb-atlas/connections/:id
PATCH  /api/v2/monitoring/db-mongodb-atlas/connections/:id
DELETE /api/v2/monitoring/db-mongodb-atlas/connections/:id
POST   /api/v2/monitoring/db-mongodb-atlas/connections/:id/test
POST   /api/v2/monitoring/db-mongodb-atlas/connections/:id/sync
GET    /api/v2/monitoring/db-mongodb-atlas/connections/:id/metrics
GET    /api/v2/monitoring/db-mongodb-atlas/connections/:id/slow-queries
GET    /api/v2/monitoring/db-mongodb-atlas/connections/:id/targeting-ratios
GET    /api/v2/monitoring/db-mongodb-atlas/connections/:id/alerts
GET    /api/v2/monitoring/db-mongodb-atlas/connections/:id/backups
GET    /api/v2/monitoring/db-mongodb-atlas/overview
```

### Query Analytics (QAN)

```
GET    /api/v2/monitoring/db-query-analytics/queries
GET    /api/v2/monitoring/db-query-analytics/queries/:id
GET    /api/v2/monitoring/db-query-analytics/queries/:id/examples
GET    /api/v2/monitoring/db-query-analytics/queries/:id/tables
GET    /api/v2/monitoring/db-query-analytics/queries/:id/distribution
GET    /api/v2/monitoring/db-query-analytics/queries/:id/sparkline
GET    /api/v2/monitoring/db-query-analytics/filters
```

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `CLICKHOUSE_HOST` | Yes | ClickHouse server hostname |
| `CLICKHOUSE_PORT` | No | HTTP port (default: 8123) |
| `CLICKHOUSE_USER` | Yes | ClickHouse user |
| `CLICKHOUSE_PASSWORD` | Yes | ClickHouse password |
| `CLICKHOUSE_DB` | Yes | Database name (default: `telemetryflow_db`) |
| `POSTGRES_HOST` | Yes | PostgreSQL hostname |
| `POSTGRES_PORT` | No | PostgreSQL port (default: 5432) |
| `POSTGRES_DB` | Yes | PostgreSQL database name |
| `POSTGRES_USER` | Yes | PostgreSQL user |
| `POSTGRES_PASSWORD` | Yes | PostgreSQL password |
| `AWS_REGION` | Conditional | Required for RDS/Aurora/DynamoDB modules |
| `AWS_ACCESS_KEY_ID` | Conditional | Required for AWS modules |
| `AWS_SECRET_ACCESS_KEY` | Conditional | Required for AWS modules |
| `CREDENTIAL_ENCRYPTION_KEY` | Yes | AES-256-GCM key for credential encryption (Atlas, RDS) |
| `DEFAULT_ORGANIZATION_ID` | Yes | Used in seeds and org validation on startup |

Never hardcode database names in SQL. Use `process.env.CLICKHOUSE_DB` or `ClickHouseService.qualifyTable()`.

---

## Migration Ranges

PostgreSQL migration IDs follow the project-wide range allocation:

| Module | PG Range | CH Range |
|--------|----------|----------|
| Monitoring base | `1711*` | `1711*` |
| SQLite3 | `17110*` | `17110*` |
| AWS RDS PostgreSQL | `17111*` | `17111*` |
| AWS RDS MySQL | `17112*` | `17112*` |
| AWS RDS MariaDB | `17113*` | `17113*` |
| AWS Aurora | `17114*` | `17114*` |
| AWS DynamoDB | `1724004*` | `1724004*` |
| DB Inventory | `17240*` | `17240*` |
| MongoDB Atlas | `17241*` | `17241*` |
| Query Analytics | `17242*` | `17242*` |

Run module-specific migrations:
```bash
pnpm db:migrate:postgres:monitoring
pnpm db:migrate:clickhouse:monitoring
```

---

## Testing Strategy

### Coverage Targets

| Layer | Target |
|-------|--------|
| Domain | >= 95% |
| Application (handlers/services) | >= 90% |
| Infrastructure (repositories) | >= 85% |
| Presentation (controllers) | >= 85% |

### Spec File Naming Convention

```
{Subject}.spec.ts              # Unit test
{Subject}.integration.spec.ts  # Integration test (real DB)
{Subject}.e2e.spec.ts          # E2E test (HTTP)
```

### Test Patterns

Every module has a `__tests__/` directory with:

| File | Purpose |
|------|---------|
| `{Engine}Domain.spec.ts` | Aggregate/entity/VO business logic |
| `{Engine}Handlers.spec.ts` | Command/Query handler unit tests |
| `{Engine}Monitoring.controller.spec.ts` | Controller endpoint unit tests |
| `{Engine}Events.spec.ts` | Domain event handler tests |
| `{Engine}Repositories.spec.ts` | Repository tests (mocked ClickHouse client) |
| `{Engine}Schedulers.spec.ts` | Scheduled job / cron handler tests |

### ClickHouse Repository Test Pattern

Mock the ClickHouse client at the service level — never make real network calls in unit tests:

```typescript
function makeClickhouseService(rows: unknown[] = []) {
  const jsonMock = jest.fn().mockResolvedValue(rows);
  const queryMock = jest.fn().mockResolvedValue({ json: jsonMock });
  const insertMock = jest.fn().mockResolvedValue(undefined);
  const client = { query: queryMock, insert: insertMock };
  return {
    svc: {
      getClient: () => client,
      qualifyTable: (t: string) => `telemetryflow_db.${t}`,
    } as any,
    client,
    queryMock,
    insertMock,
    jsonMock,
  };
}
```

Always assert that:
1. `query_params.fromTime` equals `.toISOString()` (not space-replaced)
2. SQL contains `parseDateTime64BestEffort({fromTime:String}, 3)`
3. Table name contains the database prefix

---

## Data Flow Diagrams

### Metric Ingestion Flow

```mermaid
sequenceDiagram
  participant TFOAgent
  participant IngestController
  participant IngestHandler
  participant ClickHouseService
  participant MetricsMV

  TFOAgent->>IngestController: POST /ingest/metrics (batch)
  IngestController->>IngestHandler: execute(IngestMetricsCommand)
  IngestHandler->>ClickHouseService: insert(db_engine_metrics)
  ClickHouseService-->>MetricsMV: AggregatingMergeTree auto-update
  IngestHandler-->>IngestController: success
  IngestController-->>TFOAgent: 202 Accepted
```

### Query Analytics Pipeline

```mermaid
flowchart TD
  A[Database pg_stat_statements / slow_query_log] --> B[TFO-Agent Collector]
  B --> C[QAN Ingest Endpoint]
  C --> D[QueryAnalytics.service.ts]
  D --> E{Fingerprint SQL}
  E --> F[Compute query_hash]
  F --> G[Insert qan_query_samples]
  G --> H[ClickHouse SummingMergeTree]
  H --> I[qan_query_stats MV]
  I --> J[QAN API /queries endpoint]
  J --> K[Frontend QAN View]
```

### Aurora Topology Data Flow

```mermaid
flowchart LR
  A[AWS CloudWatch Events] --> B[aurora-failover-detected.handler]
  C[AWS RDS API] --> D[sync-aurora-topology.handler]
  D --> E[(PostgreSQL: aurora_clusters)]
  D --> F[(PostgreSQL: aurora_instances)]
  D --> G[(ClickHouse: db_aurora_events)]
  E & F --> H[GetClusterTopologyQuery]
  H --> I[AuroraCluster.controller /topology]
  I --> J[Frontend D3 Topology View]
```
