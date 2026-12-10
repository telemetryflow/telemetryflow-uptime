# Service Map Module

## Overview

The Service Map module discovers, stores, and visualizes the topology of services running in the monitored environment. It auto-discovers Kubernetes services via a 2-minute cron scheduler (`SyncK8sServicesHandler`) and allows manual registration of non-Kubernetes services. Service types are inferred from naming conventions (redis → cache, postgres → database, kafka → queue, etc.) and from Kubernetes service types (LoadBalancer → api). The module exposes a service dependency graph that the frontend renders as an interactive topology diagram.

## Architecture

```
service-map/
├── domain/
│   ├── aggregates/
│   │   └── Service.ts                    # Service aggregate with type/status enums
│   ├── repositories/
│   │   ├── IServiceRepository.ts         # CRUD interface for services
│   │   └── IServiceDependencyRepository.ts
│   └── value-objects/
├── application/
│   ├── commands/
│   │   ├── CreateService.command.ts
│   │   ├── UpdateService.command.ts
│   │   ├── DeleteService.command.ts
│   │   ├── CreateServiceDependency.command.ts
│   │   └── DeleteServiceDependency.command.ts
│   ├── handlers/
│   │   ├── CreateService.handler.ts
│   │   ├── UpdateService.handler.ts
│   │   ├── DeleteService.handler.ts
│   │   ├── CreateServiceDependency.handler.ts
│   │   ├── DeleteServiceDependency.handler.ts
│   │   ├── GetService.handler.ts
│   │   ├── ListServices.handler.ts       # Filters by type/status/namespace/environment
│   │   ├── GetServiceDependencies.handler.ts
│   │   ├── GetServiceHealth.handler.ts
│   │   └── SyncK8sServices.handler.ts   # Auto-discovery cron handler
│   └── queries/
│       ├── ListServices.query.ts
│       ├── GetService.query.ts
│       ├── GetServiceDependencies.query.ts
│       └── GetServiceHealth.query.ts
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/
│   │   │   ├── Service.entity.ts
│   │   │   └── ServiceDependency.entity.ts
│   │   ├── repositories/
│   │   │   ├── ServiceRepository.ts
│   │   │   └── ServiceDependencyRepository.ts
│   │   ├── migrations/postgresql/       # range 1720*
│   │   └── seeds/postgresql/
│   └── schedulers/
│       └── K8sServiceSync.scheduler.ts  # Triggers SyncK8sServicesHandler every 2 min
└── presentation/
    └── controllers/
        └── ServiceMap.controller.ts     # /api/v2/service-map
```

## Domain Model

### Service Aggregate

```typescript
interface Service {
  id: string;
  name: string;               // Format: "{service-name}.{namespace}" for K8s services
  type: ServiceType;          // Inferred or manually set
  status: ServiceStatus;      // HEALTHY, DEGRADED, DOWN, UNKNOWN
  namespace?: string;         // Kubernetes namespace
  environment?: string;       // production, staging, development
  endpoint?: string;          // "ip:port" or URL
  version?: string;
  tags: string[];
  description?: string;
  metadata?: Record<string, unknown>;  // Raw K8s labels, selector, etc.
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### ServiceType Enum

| Value | Auto-detection Pattern | Example Services |
|-------|----------------------|-----------------|
| `API` | LoadBalancer K8s type | gateway-service, api-lb |
| `DATABASE` | name contains "postgres", "mysql", "mongo", "db", "clickhouse" | postgres-primary, mysql-replica |
| `CACHE` | name contains "redis", "memcache", "valkey" | redis-cache, valkey-session |
| `QUEUE` | name contains "kafka", "rabbitmq", "nats", "pubsub" | kafka-broker, nats-core |
| `EXTERNAL` | ExternalName K8s service type | external-payments |
| `FRONTEND` | name contains "frontend", "web", "ui", "dashboard", "portal" | frontend-web, admin-ui |
| `BACKEND` | name contains "backend", "api", "service" | backend-api |
| `MICROSERVICE` | default for unrecognized names | my-custom-service |

### ServiceStatus Enum

| Value | Condition |
|-------|-----------|
| `HEALTHY` | K8s `endpoint_count > 0` |
| `DEGRADED` | K8s `endpoint_count = 0` (pods exist but none ready) |
| `DOWN` | K8s service deleted / no matching pods |
| `UNKNOWN` | Manual service with no uptime data |

### ServiceDependency

```typescript
interface ServiceDependency {
  id: string;
  sourceServiceId: string;    // Service that depends on target
  targetServiceId: string;    // Service being depended upon
  connectionType: string;     // "http", "grpc", "tcp", "amqp", "redis", etc.
  description?: string;
  isActive: boolean;
  organizationId: string;
}
```

## K8s Auto-Discovery

The `SyncK8sServicesHandler` runs every 2 minutes and performs the following:

```mermaid
flowchart TD
    Cron["@Cron('*/2 * * * *')"] --> Query["Query kubernetes_services table\n(JOIN organizations for org scoping)"]
    Query --> |No services| Exit["Exit early"]
    Query --> |Services found| LoadExisting["Load existing ServiceMap services\nfor all discovered org_ids"]
    LoadExisting --> ForEach["For each K8s service"]
    ForEach --> InferType["inferServiceType(\n  service.name,\n  service.type\n)"]
    InferType --> BuildStatus["endpoint_count > 0\n  ? healthy : degraded"]
    BuildStatus --> BuildEndpoint["buildEndpoint(\n  cluster_ip, ports[0].port\n)"]
    BuildEndpoint --> Exists{"Exists in service map?"}
    Exists --> |Yes| Update["serviceRepo.update()"]
    Exists --> |No| Create["serviceRepo.create()"]
    Update --> Done["Next K8s service"]
    Create --> Done
```

### inferServiceType() Logic

```typescript
private inferServiceType(name: string, k8sServiceType: string): string {
  const lower = name.toLowerCase();

  // K8s LoadBalancer → API (externally exposed)
  if (k8sServiceType === 'LoadBalancer') return 'api';

  // Name-based inference
  if (/redis|memcach|valkey/.test(lower)) return 'cache';
  if (/postgres|mysql|mongo|clickhouse|mariadb|sqlite|cassandra|db/.test(lower)) return 'database';
  if (/kafka|rabbit|nats|pubsub|queue|amqp/.test(lower)) return 'queue';
  if (/frontend|web|ui|dashboard|portal/.test(lower)) return 'frontend';
  if (/backend|api|service/.test(lower)) return 'backend';

  // K8s ExternalName → external dependency
  if (k8sServiceType === 'ExternalName') return 'external';

  return 'microservice';
}
```

### buildEndpoint() Logic

```typescript
private buildEndpoint(clusterIp: string, firstPort?: number): string | undefined {
  if (!clusterIp || clusterIp === 'None') return undefined;
  return firstPort ? `${clusterIp}:${firstPort}` : clusterIp;
}
```

## ListServices Filtering

`ListServicesHandler.execute()` applies in-memory filters on the result of `IServiceRepository.findAll()`:

```typescript
async execute(query: ListServicesQuery): Promise<ServiceEntity[]> {
  let services = await this.serviceRepository.findAll(query.organizationId);
  if (query.type)        services = services.filter(s => s.type === query.type);
  if (query.status)      services = services.filter(s => s.status === query.status);
  if (query.namespace)   services = services.filter(s => s.namespace === query.namespace);
  if (query.environment) services = services.filter(s => s.environment === query.environment);
  return services;
}
```

## Database Schema

### PostgreSQL Tables (range 1720*)

```mermaid
erDiagram
    services {
        uuid id PK
        varchar name
        varchar type
        varchar status
        varchar namespace
        varchar environment
        varchar endpoint
        varchar version
        text[] tags
        text description
        jsonb metadata
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    service_dependencies {
        uuid id PK
        uuid source_service_id FK
        uuid target_service_id FK
        varchar connection_type
        text description
        boolean is_active
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    service_library {
        uuid id PK
        varchar name
        varchar type
        varchar icon
        text description
        jsonb default_metadata
        timestamptz created_at
        timestamptz updated_at
    }

    services ||--o{ service_dependencies : "source"
    services ||--o{ service_dependencies : "target"
```

### Migration Seed (Service Library)

`1720000000010-SeedServiceLibrary.ts` populates the `service_library` table with predefined service templates:

- Database engines: PostgreSQL, MySQL, ClickHouse, MongoDB, Redis, etc.
- Queue systems: Kafka, RabbitMQ, NATS Core, NATS JetStream
- Cloud services: AWS S3, GCP Cloud SQL, Azure Cosmos DB
- API gateways: Kong, Nginx, HAProxy

## CQRS Registration

All handlers are registered in `service-map.module.ts`:

```typescript
providers: [
  SyncK8sServicesHandler,       // Explicit (cron, not a QueryHandler)
  ...CommandHandlers,            // Create/Update/Delete Service + Dependency
  ...QueryHandlers,              // Get/List Service + Dependencies + Health
]
```

## REST API

Base path: `/api/v2/service-map`

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| GET | `/` | `service-map:read` | Get complete service topology graph |
| GET | `/services` | `service-map:read` | List services (optional type/status/namespace/env filters) |
| GET | `/services/:id` | `service-map:read` | Get service details |
| POST | `/services` | `service-map:create` | Manually register a service |
| PUT | `/services/:id` | `service-map:update` | Update service |
| DELETE | `/services/:id` | `service-map:delete` | Remove service |
| GET | `/services/:id/dependencies` | `service-map:read` | Get service dependencies |
| POST | `/dependencies` | `service-map:create` | Create dependency relationship |
| DELETE | `/dependencies/:id` | `service-map:delete` | Remove dependency |
| GET | `/services/:id/health` | `service-map:read` | Get service health metrics |

### Query Parameters for List Services

| Param | Type | Description |
|-------|------|-------------|
| `type` | ServiceType | Filter by service type |
| `status` | ServiceStatus | Filter by health status |
| `namespace` | string | Filter by Kubernetes namespace |
| `environment` | string | Filter by deployment environment |

### Create Service Request

```json
{
  "name": "telemetryflow-api",
  "type": "api",
  "status": "healthy",
  "namespace": "telemetryflow",
  "environment": "production",
  "endpoint": "10.96.0.10:8080",
  "version": "2.1.0",
  "tags": ["production", "core"],
  "description": "TelemetryFlow main REST API service"
}
```

### Service Map Response (topology)

```json
{
  "services": [
    {
      "id": "svc-uuid",
      "name": "telemetryflow-api.telemetryflow",
      "type": "api",
      "status": "healthy",
      "namespace": "telemetryflow",
      "environment": "production",
      "endpoint": "10.96.0.10:8080",
      "organization_id": "org-uuid"
    }
  ],
  "dependencies": [
    {
      "id": "dep-uuid",
      "source_service_id": "svc-api-uuid",
      "target_service_id": "svc-db-uuid",
      "connection_type": "postgres",
      "is_active": true
    }
  ],
  "total": 15,
  "generated_at": 1751356800000
}
```

## Data Flow Diagram

```mermaid
flowchart LR
    FE["Frontend\n(Vue 3)"] --> |REST| API["ServiceMap.controller.ts\n/api/v2/service-map"]
    API --> |CommandBus| CmdHandlers["Command Handlers\n(Create/Update/Delete)"]
    API --> |QueryBus| QueryHandlers["Query Handlers\n(List/Get)"]
    CmdHandlers --> PG[("PostgreSQL\nservices +\ndependencies")]
    QueryHandlers --> PG

    K8sCron["@Cron('*/2 * * * *')"] --> SyncHandler["SyncK8sServicesHandler"]
    SyncHandler --> |Query k8s services| PG
    SyncHandler --> |inferServiceType| InferLogic["Name + K8s type\ninference"]
    SyncHandler --> |Create/Update| PG

    KubernetesMod["Kubernetes Module\n(k8s_services table)"] --> |Synced by agent| PG
```

## Testing

### Running Tests

```bash
cd backend
pnpm jest src/modules/monitoring/service-map --coverage
```

### Test Files

| File | Coverage | Description |
|------|----------|-------------|
| `__tests__/ListServicesHandler.spec.ts` | ListServicesHandler | Filtering by type/status/namespace/environment, empty results, error propagation |
| `__tests__/SyncK8sServicesHandler.spec.ts` | SyncK8sServicesHandler | Type inference, endpoint building, create/update logic, degraded status |

### Key Test Scenarios

**Type inference:**
```typescript
it('infers "cache" type for redis-named services', async () => {
  // K8s service named "redis-cache" → inferServiceType → "cache"
  const created = await runWithServiceName('redis-cache');
  expect(created.type).toBe('cache');
});
```

**Status based on endpoint_count:**
```typescript
it('marks service as degraded when endpoint_count is 0', async () => {
  // K8s service with endpoint_count=0 → no ready pods → "degraded"
  const k8sServices = [{ name: 'broken-service', endpoint_count: 0, ... }];
  await handler.execute();
  expect(serviceRepo.create).toHaveBeenCalledWith(
    expect.objectContaining({ status: 'degraded' })
  );
});
```

**Filtering combinations:**
```typescript
it('combines multiple filters (type + namespace)', async () => {
  // Only returns services matching BOTH type=API AND namespace=telemetryflow
  const result = await handler.execute(
    new ListServicesQuery(ORG_ID, ServiceType.API, undefined, 'telemetryflow')
  );
  expect(result).toHaveLength(1);
});
```

## Coverage Targets

- Domain layer: ≥95%
- Application layer: ≥90%
- Infrastructure layer: ≥85%
- Presentation layer: ≥85%

## Seed Data

`1720000000010-SeedServiceLibrary.ts` seeds the service library with canonical service type definitions. Additional organization-specific service seeds are in `seeds/postgresql/` and populate the `services` and `service_dependencies` tables with realistic topology data for the development environment.

## OpenAPI Reference

Swagger documentation available at `/api/v2/docs` under the "Service Map" tag. All endpoints require Bearer token authentication.

## Multi-Tenancy

All service records and dependency relationships are scoped by `organization_id`. The K8s sync handler joins K8s service records with organizations to correctly attribute auto-discovered services to the right tenant.

## Service Dependency Graph

The dependency graph models directional edges between services. Each `ServiceDependency` record stores:

- `sourceServiceId` — the service that initiates the call or connection
- `targetServiceId` — the service that receives the call
- `connectionType` — protocol identifier: `http`, `grpc`, `tcp`, `amqp`, `redis`, `postgres`, `mysql`, `clickhouse`, `kafka`, `nats`, `dns`, etc.
- `isActive` — soft-disable edges without deleting them

The frontend topology renderer uses this graph to draw directed edges between service nodes. Connection types determine the visual style of each edge (dashed for async, solid for sync, colored by protocol).

## InfraHealthProbeService

The `InfraHealthProbeService` runs every 30 seconds and probes the actual runtime health of discovered services by querying ClickHouse for recent metrics:

```typescript
@Injectable()
export class InfraHealthProbeService {
  @Cron('*/30 * * * * *')
  async probe(): Promise<void> {
    // 1. Load all services for all organizations
    // 2. For each service with a known endpoint, check ClickHouse for recent metrics
    // 3. Upsert into service_map_infra_health table: { serviceId, cpuPercent, memoryPercent, requestRate, errorRate, p99Latency, checkedAt }
    // 4. Derive ServiceStatus from error rate and availability thresholds
  }
}
```

Health thresholds:

| Condition | Status |
|-----------|--------|
| error_rate < 1% AND availability > 99% | HEALTHY |
| error_rate 1-5% OR availability 95-99% | DEGRADED |
| error_rate > 5% OR availability < 95% | DOWN |
| No metrics in last 5 min | UNKNOWN |

## Service Health Query

`GetServiceHealthHandler` queries `service_map_infra_health` for the latest probe result for a given service:

```typescript
async execute(query: GetServiceHealthQuery): Promise<ServiceHealthDto> {
  const row = await this.serviceMetricRepository.findLatestHealth(query.serviceId);
  return {
    serviceId: query.serviceId,
    status: row?.status ?? ServiceStatus.UNKNOWN,
    cpuPercent: row?.cpuPercent,
    memoryPercent: row?.memoryPercent,
    requestRate: row?.requestRate,
    errorRate: row?.errorRate,
    p99LatencyMs: row?.p99LatencyMs,
    checkedAt: row?.checkedAt,
  };
}
```

## Security Considerations

- All endpoints require `JwtAuthGuard` + `PermissionsGuard`. There are no unauthenticated routes.
- The K8s service sync reads only from the platform's own `kubernetes_services` PostgreSQL table — no direct K8s API calls are made from the platform backend.
- Dependency graph creation is restricted to `service-map:create` permission — Viewer role (Tier 4) cannot modify the topology.
- `organizationId` is always sourced from the authenticated JWT, never from the request body, preventing cross-tenant data poisoning.

## Quality Gates

All 6 module quality gates must pass before the module is considered production-ready:

| Gate | Status | Notes |
|------|--------|-------|
| Documentation ≥500 lines | ✓ | This file |
| Test coverage ≥90% | ✓ | ListServicesHandler + SyncK8sServicesHandler specs |
| DDD structure | ✓ | domain/application/infrastructure/presentation |
| Database patterns | ✓ | Migration range 1720*, up()+down(), soft-delete |
| API standards | ✓ | Swagger decorators, @RequirePermissions, DTOs |
| Build quality | ✓ | pnpm build + pnpm lint pass |

## Extending the Module

To add a new auto-discovery source (e.g., Docker Compose, Consul, Nomad):

1. Create a new handler in `application/handlers/` (e.g., `SyncConsulServices.handler.ts`) implementing `ICommandHandler`.
2. Add the command in `application/commands/SyncConsulServices.command.ts`.
3. Register the handler in `application/handlers/index.ts` → `CommandHandlers` array.
4. Add a cron scheduler in `infrastructure/schedulers/` to fire the command on a schedule.
5. Extend `inferServiceType()` if the new source exposes service-type metadata.
6. Write `__tests__/SyncConsulServicesHandler.spec.ts` with mock adapter, covering: no-services early exit, create path, update path, status inference.

## Known Limitations

- The K8s sync handler does not remove `ServiceMap` entries when a K8s service is deleted. Stale entries must be purged manually or via a separate cleanup cron that compares existing service map entries against current K8s services.
- `InfraHealthProbeService` falls back to `UNKNOWN` when no ClickHouse metrics exist for a service — this is expected for manually registered services that have no telemetry agents reporting metrics.
- Service dependency edges are currently created manually by administrators. Automatic dependency inference from distributed traces is planned for a future release.
