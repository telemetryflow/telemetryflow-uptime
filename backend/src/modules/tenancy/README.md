# Tenancy Module

## Overview

The Tenancy module manages the hierarchical multi-tenant structure of the TelemetryFlow Uptime. It owns four first-class domain concepts — Regions, Organizations, Workspaces, and Tenants — arranged in a strict four-level containment tree: every Organization belongs to exactly one Region, every Workspace belongs to exactly one Organization, and every Tenant belongs to exactly one Workspace.

This hierarchy is the structural backbone of TelemetryFlow's multi-tenancy model. Every user, API key, telemetry stream, alert rule, and retention policy is ultimately scoped to a position in this tree. The module exposes full CRUD REST endpoints for all four levels, enforces activation/deactivation lifecycle transitions, and emits domain events that trigger downstream provisioning when a new Organization is created.

The module follows strict Domain-Driven Design (DDD) and Clean Architecture principles. The domain layer (aggregates, value objects, events, repository interfaces) is completely free of framework dependencies. Infrastructure concerns (TypeORM, NestJS DI) are confined to the infrastructure layer. Business logic lives only in the aggregates. The application layer contains one event handler — `OrganizationProvisioningHandler` — that automatically creates default retention policies and scheduled report definitions when a new organization is registered.

## Architecture

```mermaid
graph TB
    subgraph Presentation["Presentation Layer"]
        RC[RegionsController]
        OC[OrganizationsController]
        WC[WorkspacesController]
        TC[TenantsController]
    end

    subgraph Application["Application Layer"]
        OPH[OrganizationProvisioningHandler]
    end

    subgraph Domain["Domain Layer"]
        RA[Region Aggregate]
        OA[Organization Aggregate]
        WA[Workspace Aggregate]
        TA[Tenant Aggregate]
        REVO[RegionCreatedEvent]
        OEVO[OrganizationCreatedEvent]
        WEVO[WorkspaceCreatedEvent]
        TEVO[TenantCreatedEvent]
        IRI[IRegionRepository]
        IOI[IOrganizationRepository]
        IWI[IWorkspaceRepository]
        ITI[ITenantRepository]
    end

    subgraph Infrastructure["Infrastructure Layer"]
        RR[RegionRepository]
        OR[OrganizationRepository]
        WR[WorkspaceRepository]
        TR[TenantRepository]
        RE[RegionEntity]
        OE[OrganizationEntity]
        WE[WorkspaceEntity]
        TE[TenantEntity]
    end

    DB[(PostgreSQL)]

    RC --> IRI
    OC --> IOI
    WC --> IWI
    TC --> ITI

    RA --> REVO
    OA --> OEVO
    WA --> WEVO
    TA --> TEVO

    OEVO -->|consumed by| OPH
    OPH -->|provisions| RetentionPolicyEntity
    OPH -->|provisions| ReportDefinitionEntity

    IRI -.->|implemented by| RR
    IOI -.->|implemented by| OR
    IWI -.->|implemented by| WR
    ITI -.->|implemented by| TR

    RR --> RE --> DB
    OR --> OE --> DB
    WR --> WE --> DB
    TR --> TE --> DB
```

### Tenant Hierarchy

```mermaid
graph TD
    Region["Region\n(Geographic / logical zone)\ncode: us-east-1"] --> Organization["Organization\n(Business entity)\ncode: devopscorner"]
    Organization --> Workspace["Workspace\n(Isolated environment)\ncode: dev / prod"]
    Workspace --> Tenant["Tenant\n(Data isolation unit)\ncode: default"]
```

Every piece of platform data is scoped through this hierarchy:

1. **Region** — A geographic or logical deployment zone (e.g., `us-east-1`, `ap-southeast-3`). Regions are top-level containers with no parent.
2. **Organization** — A business entity that operates within a region. Analogous to an AWS account or GCP project. Organizations have a unique `code` (lowercase alphanumeric with hyphens).
3. **Workspace** — An isolated environment within an organization, typically representing SDLC stages such as `dev`, `staging`, or `production`.
4. **Tenant** — A named isolation unit within a workspace. Enables sub-organization data partitioning.

## Domain Model

### Region Aggregate

**File**: `domain/aggregates/Region.ts`

The `Region` aggregate represents a geographic or logical deployment zone. It is the root of the containment hierarchy and has no parent entity.

**Invariants**:

- `name` must be between 1 and 100 characters.
- `code` must be unique across all regions (enforced by DB unique index).
- `code` is immutable after creation — it is not exposed in `UpdateRegionDto`.
- A region can be activated or deactivated; deactivation does not cascade to child organizations.
- Soft-delete is implemented via `deletedAt`; hard-delete is not supported via the aggregate.

**Methods**:

- `Region.create(name, code, description)` — factory, emits `RegionCreatedEvent`.
- `Region.reconstitute(...)` — rehydrates from persistence without emitting events.
- `updateDetails(name?, description?)` — partial update.
- `activate()` / `deactivate()` — lifecycle transitions.
- `delete()` — sets `deletedAt` timestamp.

**Value Object**: `RegionId` — wraps a UUID string, validates non-empty, generates via `randomUUID()`.

### Organization Aggregate

**File**: `domain/aggregates/Organization.ts`

The `Organization` aggregate represents a business entity. It belongs to a `Region` via `regionId` and owns zero or more `Workspace` instances.

**Invariants**:

- `name` must be between 2 and 100 characters.
- `code` must be unique platform-wide, lowercase alphanumeric with hyphens, 2–50 characters.
- `regionId` is required and must reference a valid Region.
- `domain` is optional and capped at 255 characters.
- On creation, emits `OrganizationCreatedEvent` which triggers automatic provisioning of 14 default retention policies and 3 default report definitions.

**Methods**:

- `Organization.create(name, code, regionId, description?, domain?)` — factory, emits `OrganizationCreatedEvent`.
- `Organization.reconstitute(...)` — rehydrates without events.
- `updateDetails(name?, description?, domain?)` — partial update.
- `changeRegion(regionId)` — move to a different region.
- `activate()` / `deactivate()` — lifecycle transitions.
- `delete()` — soft-delete timestamp.

**Value Object**: `OrganizationId` — wraps a UUID string, validates non-empty.

### Workspace Aggregate

**File**: `domain/aggregates/Workspace.ts`

The `Workspace` aggregate represents an isolated environment within an Organization. It belongs to an `Organization` via `organizationId` and owns zero or more `Tenant` instances.

**Invariants**:

- `name` must be between 2 and 100 characters.
- `code` must be unique platform-wide, lowercase alphanumeric with hyphens, 2–50 characters.
- `organizationId` is required.

**Methods**:

- `Workspace.create(name, code, organizationId, description?)` — factory, emits `WorkspaceCreatedEvent`.
- `Workspace.reconstitute(...)` — rehydrates without events.
- `updateDetails(name?, description?)` — partial update.
- `activate()` / `deactivate()` — lifecycle transitions.
- `delete()` — soft-delete timestamp.

**Value Object**: `WorkspaceId` — wraps a UUID string.

### Tenant Aggregate

**File**: `domain/aggregates/Tenant.ts`

The `Tenant` aggregate represents the finest-grained isolation unit within a Workspace. It belongs to a `Workspace` via `workspaceId`.

**Invariants**:

- `name` must be between 2 and 100 characters.
- `code` must be unique platform-wide, lowercase alphanumeric with hyphens, 2–50 characters.
- `workspaceId` is required.

**Methods**:

- `Tenant.create(name, code, workspaceId, description?)` — factory, emits `TenantCreatedEvent`.
- `Tenant.reconstitute(...)` — rehydrates without events.
- `updateDetails(name?, description?)` — partial update.
- `activate()` / `deactivate()` — lifecycle transitions.
- `delete()` — soft-delete timestamp.

**Value Object**: `TenantId` — wraps a UUID string.

## API Endpoints

All endpoints are served under the global prefix `/api/v2/` and require JWT authentication via `JwtAuthGuard` and authorization via `PermissionsGuard`.

### Regions (`/api/v2/tenancy/regions`)

| Method | Path                              | Permission       | Description                               |
| ------ | --------------------------------- | ---------------- | ----------------------------------------- |
| GET    | `/tenancy/regions`                | `regions:read`   | List all regions                          |
| GET    | `/tenancy/regions/:id`            | `regions:read`   | Get a region by UUID                      |
| POST   | `/tenancy/regions`                | `regions:write`  | Create a new region                       |
| PATCH  | `/tenancy/regions/:id`            | `regions:write`  | Update region details (name, description) |
| DELETE | `/tenancy/regions/:id`            | `regions:delete` | Soft-delete a region                      |
| PATCH  | `/tenancy/regions/:id/activate`   | `regions:write`  | Set `isActive = true`                     |
| PATCH  | `/tenancy/regions/:id/deactivate` | `regions:write`  | Set `isActive = false`                    |

### Organizations (`/api/v2/tenancy/organizations`)

| Method | Path                                    | Permission             | Description                                    |
| ------ | --------------------------------------- | ---------------------- | ---------------------------------------------- |
| GET    | `/tenancy/organizations`                | `organizations:read`   | List all organizations, filter by `?regionId=` |
| GET    | `/tenancy/organizations/:id`            | `organizations:read`   | Get an organization by UUID                    |
| POST   | `/tenancy/organizations`                | `organizations:write`  | Create a new organization                      |
| PATCH  | `/tenancy/organizations/:id`            | `organizations:write`  | Update organization details                    |
| DELETE | `/tenancy/organizations/:id`            | `organizations:delete` | Soft-delete an organization                    |
| PATCH  | `/tenancy/organizations/:id/activate`   | `organizations:write`  | Activate an organization                       |
| PATCH  | `/tenancy/organizations/:id/deactivate` | `organizations:write`  | Deactivate an organization                     |
| PATCH  | `/tenancy/organizations/:id/region`     | `organizations:write`  | Move organization to a different region        |

### Workspaces (`/api/v2/tenancy/workspaces`)

| Method | Path                                 | Permission          | Description                                       |
| ------ | ------------------------------------ | ------------------- | ------------------------------------------------- |
| GET    | `/tenancy/workspaces`                | `workspaces:read`   | List all workspaces, filter by `?organizationId=` |
| GET    | `/tenancy/workspaces/:id`            | `workspaces:read`   | Get a workspace by UUID                           |
| POST   | `/tenancy/workspaces`                | `workspaces:write`  | Create a new workspace                            |
| PATCH  | `/tenancy/workspaces/:id`            | `workspaces:write`  | Update workspace details                          |
| DELETE | `/tenancy/workspaces/:id`            | `workspaces:delete` | Soft-delete a workspace                           |
| PATCH  | `/tenancy/workspaces/:id/activate`   | `workspaces:write`  | Activate a workspace                              |
| PATCH  | `/tenancy/workspaces/:id/deactivate` | `workspaces:write`  | Deactivate a workspace                            |

### Tenants (`/api/v2/tenancy/tenants`)

| Method | Path                              | Permission       | Description                                 |
| ------ | --------------------------------- | ---------------- | ------------------------------------------- |
| GET    | `/tenancy/tenants`                | `tenants:read`   | List all tenants, filter by `?workspaceId=` |
| GET    | `/tenancy/tenants/:id`            | `tenants:read`   | Get a tenant by UUID                        |
| POST   | `/tenancy/tenants`                | `tenants:write`  | Create a new tenant                         |
| PATCH  | `/tenancy/tenants/:id`            | `tenants:write`  | Update tenant details                       |
| DELETE | `/tenancy/tenants/:id`            | `tenants:delete` | Soft-delete a tenant                        |
| PATCH  | `/tenancy/tenants/:id/activate`   | `tenants:write`  | Activate a tenant                           |
| PATCH  | `/tenancy/tenants/:id/deactivate` | `tenants:write`  | Deactivate a tenant                         |

## Commands & Queries (CQRS)

The tenancy module does not use the standard CQRS command/query bus pattern for its read/write operations. Controllers inject repository interfaces directly (bypassing the CommandBus/QueryBus) and call aggregate factory methods or repository methods inline. This is a deliberate simplification for a data-management module with no complex cross-aggregate business logic.

The one exception is the `OrganizationProvisioningHandler`, which is a CQRS `EventsHandler` and uses `IEventHandler<OrganizationCreatedEvent>`.

| Handler                           | Type          | Trigger                    | What It Does                                                                                                                                                        |
| --------------------------------- | ------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OrganizationProvisioningHandler` | Event Handler | `OrganizationCreatedEvent` | Auto-provisions 14 default retention policies and 3 default report definitions for the new org. Idempotent — skips records that already exist by `dataType` / name. |

### Provisioned Defaults on Organization Creation

**Retention Policies (14)**:

| Data Type                        | TTL (days) |
| -------------------------------- | ---------- |
| `metrics`                        | 90         |
| `logs`                           | 30         |
| `traces`                         | 30         |
| `exemplars`                      | 14         |
| `alerts`                         | 90         |
| `uptime`                         | 90         |
| `audit_logs`                     | 90         |
| `kubernetes_metrics`             | 30         |
| `llm_usage_raw`                  | 90         |
| `network_map_connection_metrics` | 30         |
| `network_map_traffic`            | 30         |
| `service_map_metrics`            | 30         |
| `signal_correlations`            | 7          |
| `vm_metrics`                     | 30         |

**Report Definitions (3)**:

| Report                      | Schedule                  | Type            |
| --------------------------- | ------------------------- | --------------- |
| Daily Uptime Summary        | Daily at 08:00 UTC        | `uptime`        |
| Weekly Observability Report | Monday at 08:00 UTC       | `observability` |
| Monthly Executive Report    | 1st of month at 08:00 UTC | `executive`     |

## Database Schema

The tenancy module maps to four PostgreSQL tables, created by IAM module migrations in the `1700*` range.

### Entity Relationship Diagram

```mermaid
erDiagram
    regions {
        uuid id PK
        varchar name
        varchar code UK
        text description
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    organizations {
        uuid organization_id PK
        varchar name
        varchar code UK
        text description
        varchar domain
        uuid region_id FK
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    workspaces {
        uuid workspace_id PK
        varchar name
        varchar code UK
        text description
        uuid organization_id FK
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    tenants {
        uuid tenant_id PK
        varchar name
        varchar code UK
        text description
        uuid workspace_id FK
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    regions ||--o{ organizations : "has many"
    organizations ||--o{ workspaces : "has many"
    workspaces ||--o{ tenants : "has many"
```

### Table Details

#### `regions`

| Column        | Type           | Nullable | Notes                    |
| ------------- | -------------- | -------- | ------------------------ |
| `id`          | `uuid`         | No       | PK, generated UUID       |
| `name`        | `varchar(100)` | No       | Display name             |
| `code`        | `varchar(50)`  | No       | Unique, e.g. `us-east-1` |
| `description` | `text`         | Yes      | Optional description     |
| `is_active`   | `boolean`      | No       | Default `true`           |
| `created_at`  | `timestamptz`  | No       | Auto-set                 |
| `updated_at`  | `timestamptz`  | No       | Auto-updated             |
| `deleted_at`  | `timestamptz`  | Yes      | Soft-delete              |

#### `organizations`

| Column            | Type           | Nullable | Notes                       |
| ----------------- | -------------- | -------- | --------------------------- |
| `organization_id` | `uuid`         | No       | PK                          |
| `name`            | `varchar(100)` | No       | Display name                |
| `code`            | `varchar(50)`  | No       | Unique, e.g. `devopscorner` |
| `description`     | `text`         | Yes      | Optional                    |
| `domain`          | `varchar(255)` | Yes      | e.g. `telemetridata.id`      |
| `region_id`       | `uuid`         | No       | FK → `regions.id`           |
| `is_active`       | `boolean`      | No       | Default `true`              |
| `created_at`      | `timestamptz`  | No       | Auto-set                    |
| `updated_at`      | `timestamptz`  | No       | Auto-updated                |
| `deleted_at`      | `timestamptz`  | Yes      | Soft-delete                 |

Indexes: `idx_code`, `idx_region_id`.

#### `workspaces`

| Column            | Type           | Nullable | Notes                                |
| ----------------- | -------------- | -------- | ------------------------------------ |
| `workspace_id`    | `uuid`         | No       | PK                                   |
| `name`            | `varchar(100)` | No       | Display name                         |
| `code`            | `varchar(50)`  | No       | Unique, e.g. `dev`                   |
| `description`     | `text`         | Yes      | Optional                             |
| `organization_id` | `uuid`         | No       | FK → `organizations.organization_id` |
| `is_active`       | `boolean`      | No       | Default `true`                       |
| `created_at`      | `timestamptz`  | No       | Auto-set                             |
| `updated_at`      | `timestamptz`  | No       | Auto-updated                         |
| `deleted_at`      | `timestamptz`  | Yes      | Soft-delete                          |

Index: `idx_organization_id`.

#### `tenants`

| Column         | Type           | Nullable | Notes                          |
| -------------- | -------------- | -------- | ------------------------------ |
| `tenant_id`    | `uuid`         | No       | PK                             |
| `name`         | `varchar(100)` | No       | Display name                   |
| `code`         | `varchar(50)`  | No       | Unique                         |
| `description`  | `text`         | Yes      | Optional                       |
| `workspace_id` | `uuid`         | No       | FK → `workspaces.workspace_id` |
| `is_active`    | `boolean`      | No       | Default `true`                 |
| `created_at`   | `timestamptz`  | No       | Auto-set                       |
| `updated_at`   | `timestamptz`  | No       | Auto-updated                   |
| `deleted_at`   | `timestamptz`  | Yes      | Soft-delete                    |

Index: `idx_workspace_id`.

## Events

### Domain Events Emitted

| Event Class                | Event Name                     | Payload Fields                                  | Producer                |
| -------------------------- | ------------------------------ | ----------------------------------------------- | ----------------------- |
| `RegionCreatedEvent`       | `tenancy.region.created`       | `regionId`, `name`, `code`                      | `Region.create()`       |
| `OrganizationCreatedEvent` | `tenancy.organization.created` | `organizationId`, `name`, `code`, `regionId`    | `Organization.create()` |
| `WorkspaceCreatedEvent`    | `tenancy.workspace.created`    | `workspaceId`, `name`, `code`, `organizationId` | `Workspace.create()`    |
| `TenantCreatedEvent`       | `tenancy.tenant.created`       | `tenantId`, `name`, `code`, `workspaceId`       | `Tenant.create()`       |

### Domain Events Consumed

| Event                      | Handler                           | Action                                                                                                                                                                                                                                              |
| -------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OrganizationCreatedEvent` | `OrganizationProvisioningHandler` | Creates 14 retention policies + 3 report definitions for the new organization. Uses `Promise.allSettled` so retention and reporting provisioning are independent. Failures are logged at ERROR level but do not throw (the org is already created). |

### Event Flow

```mermaid
sequenceDiagram
    participant Controller as OrganizationsController
    participant Repo as OrganizationRepository
    participant DB as PostgreSQL
    participant Handler as OrganizationProvisioningHandler
    participant RetentionDB as retention_policies table
    participant ReportDB as report_definitions table

    Controller->>Repo: save(organization)
    Repo->>DB: INSERT organizations
    Controller->>Handler: OrganizationCreatedEvent (via NestJS EventBus)
    Handler->>RetentionDB: INSERT 14 default policies
    Handler->>ReportDB: INSERT 3 default report definitions
```

Events are published directly via `AggregateRoot.addDomainEvent()` and dispatched through the NestJS CQRS `EventBus`.

## Cache Strategy

The Tenancy module does not implement a cache layer. All reads go directly to PostgreSQL via TypeORM repositories. The four tables are small (typically fewer than 1,000 rows across all levels), and query latency is not a bottleneck.

If caching becomes necessary, the recommended approach is to use the platform's dual-layer cache (L1 in-memory 60s, L2 Redis DB 0 1800s with prefix `tf:cache:`) and invalidate on `*Created`, `*Updated`, and `*Deleted` events.

## Error Handling

Controllers use `NotFoundException` and `ConflictException` from `@nestjs/common`. The global exception filter in `main.ts` maps these to HTTP responses.

| Scenario                                   | Error Type                              | HTTP Status |
| ------------------------------------------ | --------------------------------------- | ----------- |
| Resource not found by ID                   | `NotFoundException`                     | 404         |
| Code already in use (uniqueness violation) | `ConflictException`                     | 409         |
| Missing required fields                    | `ValidationError` (class-validator)     | 400         |
| Invalid UUID in path param                 | `BadRequestException` (`ParseUUIDPipe`) | 400         |
| Missing/invalid JWT                        | `UnauthorizedException`                 | 401         |
| Insufficient permissions                   | `ForbiddenException`                    | 403         |
| Organization provisioning failure          | Logged at ERROR, not re-thrown          | —           |

## Configuration

The Tenancy module reads database connection parameters from the shared TypeORM configuration. No module-specific environment variables are required.

| Environment Variable | Required | Description                                 |
| -------------------- | -------- | ------------------------------------------- |
| `POSTGRES_HOST`      | Yes      | PostgreSQL host (via shared TypeORM config) |
| `POSTGRES_PORT`      | Yes      | PostgreSQL port                             |
| `POSTGRES_DB`        | Yes      | Database name                               |
| `POSTGRES_USER`      | Yes      | Database user                               |
| `POSTGRES_PASSWORD`  | Yes      | Database password                           |

Cross-module provisioning on organization creation requires that the `RetentionPolicyEntity` and `ReportDefinitionEntity` tables already exist (i.e., the `retention` and `reporting` modules' migrations must have run before the `tenancy` module's seeders add organizations).

## Testing

### Test Files

| File                                                 | Type        | Coverage Focus                                                                        |
| ---------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| `__tests__/Organization.spec.ts`                     | Unit        | Aggregate invariants, factory methods, state transitions                              |
| `__tests__/OrganizationId.spec.ts`                   | Unit        | Value object construction and validation                                              |
| `__tests__/Tenant.spec.ts`                           | Unit        | Tenant aggregate behavior                                                             |
| `__tests__/Workspace.spec.ts`                        | Unit        | Workspace aggregate behavior                                                          |
| `__tests__/Region.spec.ts`                           | Unit        | Region aggregate behavior                                                             |
| `__tests__/OrganizationProvisioning.handler.spec.ts` | Unit        | Provisioning handler — verifies retention policies and report definitions are created |
| `__tests__/Organizations.controller.spec.ts`         | Integration | Controller layer with mocked repositories                                             |

### Running Tests

```bash
# Run all tenancy module tests
pnpm test --testPathPattern=modules/tenancy

# Run with coverage
pnpm test:cov --testPathPattern=modules/tenancy

# Run a single file
pnpm test backend/src/modules/tenancy/__tests__/Organization.spec.ts
```

### Coverage Targets

Per platform quality gates:

- Domain layer: ≥ 95%
- Application layer: ≥ 90%
- Infrastructure layer: ≥ 85%
- Presentation layer: ≥ 85%
- Overall: ≥ 90%

### Test Patterns

All tests follow the Arrange-Act-Assert pattern:

```typescript
describe("Organization", () => {
  it("should emit OrganizationCreatedEvent on creation", () => {
    // Arrange
    const regionId = RegionId.create();

    // Act
    const org = Organization.create("My Org", "my-org", regionId);

    // Assert
    expect(org.getUncommittedEvents()).toHaveLength(1);
    expect(org.getUncommittedEvents()[0]).toBeInstanceOf(
      OrganizationCreatedEvent,
    );
  });
});
```

## Security

### Authentication and Authorization

All endpoints require:

1. **JWT Bearer Token** — enforced by `JwtAuthGuard`.
2. **Permission Check** — enforced by `PermissionsGuard` + `@RequirePermissions()`.

Permission format: `resource:action` (e.g., `organizations:read`, `regions:write`).

### Role Mapping (5-Tier RBAC)

| Tier | Role                | Read | Write | Delete |
| ---- | ------------------- | ---- | ----- | ------ |
| 1    | Super Administrator | Yes  | Yes   | Yes    |
| 2    | Administrator       | Yes  | Yes   | Yes    |
| 3    | Developer           | Yes  | Yes   | No     |
| 4    | Viewer              | Yes  | No    | No     |
| 5    | Demo                | Yes  | No    | No     |

### Multi-Tenancy Isolation

The tenancy module itself manages the isolation model rather than enforcing it per-query. Other modules enforce `organization_id` scoping on their own data. The tenancy module's own CRUD endpoints do not currently scope list queries by the caller's `organization_id` — they return all records (suitable for admin operations). If you add non-admin access, add `organization_id` filtering to repository queries.

### Data Integrity

- All `code` fields use unique database indexes.
- Soft-delete (`deleted_at`) is used throughout — no data is permanently removed via the API.
- Foreign key constraints enforce hierarchy integrity: `organizations.region_id` → `regions.id`, `workspaces.organization_id` → `organizations.organization_id`, `tenants.workspace_id` → `workspaces.workspace_id`.

## Module Dependencies

```mermaid
graph LR
    TenancyModule --> TypeOrmModule
    TenancyModule --> CqrsModule
    TenancyModule --> AuthModule["@/modules/auth\n(JwtAuthGuard, PermissionsGuard)"]
    TenancyModule --> RetentionModule["@/modules/retention\n(RetentionPolicyEntity)"]
    TenancyModule --> ReportingModule["@/modules/reporting\n(ReportDefinitionEntity)"]
```

| Dependency            | Why                                                                                                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TypeOrmModule`       | Database access for all four entities. Also imports `RetentionPolicyEntity` and `ReportDefinitionEntity` for the provisioning handler.                                              |
| `CqrsModule`          | EventBus for dispatching and handling `OrganizationCreatedEvent`.                                                                                                                   |
| `@/modules/auth`      | `JwtAuthGuard` validates JWT tokens; `PermissionsGuard` enforces `@RequirePermissions()`.                                                                                           |
| `@/modules/retention` | `RetentionPolicyEntity` is written by `OrganizationProvisioningHandler`. Tenancy imports the entity class directly (no circular module dependency because it uses the entity only). |
| `@/modules/reporting` | `ReportDefinitionEntity` is written by `OrganizationProvisioningHandler`. Same pattern as retention.                                                                                |

### Exports

The Tenancy module exports its four repository DI tokens so other modules can inject them without re-declaring the entity:

```typescript
exports: [
  "ITenancyRegionRepository",
  "ITenancyOrganizationRepository",
  "ITenancyWorkspaceRepository",
  "ITenancyTenantRepository",
];
```

## Additional Documentation

- `docs/ERD.md` — Entity relationship diagram
- `docs/DFD.md` — Data flow diagram
- `docs/MODULE.md` — Detailed module specification with full RBAC table and migration ranges
