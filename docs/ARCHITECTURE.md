# TelemetryFlow Uptime -- System Architecture

> 📚 **[Documentation Home](./README.md)** — part of the TelemetryFlow Uptime v2.6.0 Wiki

- **Version:** 2.6.0
- **API Prefix:** `/api/v2`
- **License:** Apache-v2.0 -- Telemetri Data Indonesia

**TelemetryFlow Uptime** is a full-stack monorepo providing Uptime
Monitoring, Status Pages, Identity and Access Management (IAM), Alerting,
Notifications, an AI Assistant (BYOLLM), and Audit management. The backend
follows Domain-Driven Design with CQRS, and the frontend is a Vue 3 SPA served
through Nginx.

> TelemetryFlow Uptime does **not** ingest OTLP telemetry. There is no
> collector, no agent, no tracing backend, and no gRPC ingest port. Uptime
> checks are performed by the backend's own scheduler.

---

## 1. High-Level Architecture

The system is a containerised full-stack application. A browser communicates
with an Nginx reverse-proxy that serves the Vue 3 SPA and forwards API requests
to the NestJS backend. The backend persists relational data in PostgreSQL,
time-series / analytics data in ClickHouse, uses Valkey for the L2 cache and a
dedicated Valkey instance for BullMQ job queues, with Redis available for
sessions.

```mermaid
flowchart TB
    subgraph Client
        User["User / Browser"]
    end

    subgraph DockerNet["Docker Network (172.151.0.0/16)"]
        Nginx["Nginx<br/>:8080<br/>Frontend SPA"]
        Backend["NestJS API<br/>:3000"]
        PG["PostgreSQL<br/>:5432"]
        CH["ClickHouse<br/>:8123 / :9000"]
        Redis["Redis<br/>:6379"]
        Valkey["Valkey (L2 cache)<br/>:6380"]
        QueueValkey["Queue-Valkey (BullMQ)<br/>:6381"]
    end

    User --> Nginx
    Nginx -- "Static assets" --> User
    Nginx -- "/api/v2/*" --> Backend
    Backend --> PG
    Backend --> CH
    Backend --> Redis
    Backend --> Valkey
    Backend --> QueueValkey
```

All services run on a dedicated Docker bridge network
(`telemetryflow_platform_net`, subnet `172.151.0.0/16`) and are orchestrated via
`docker compose` with profile-based activation (`core`, `tools`).

---

## 2. Monorepo Structure

The project uses **pnpm workspaces** with **Turborepo** for build
orchestration.

```
telemetryflow-uptime/
├── backend/                        # NestJS API (TypeScript)
│   ├── src/
│   │   ├── main.ts                 # Bootstrap, Swagger, Bull Board
│   │   ├── app.module.ts           # Root module -- registers all modules
│   │   ├── app.controller.ts       # Health / version endpoints
│   │   ├── database/               # Migration & seed runners
│   │   │   ├── postgres/           # PostgreSQL migrations + seeds
│   │   │   ├── clickhouse/         # ClickHouse migrations + seeds
│   │   │   └── typeorm.config.ts
│   │   ├── health/                 # Health-check module
│   │   ├── logger/                 # Winston-based structured logging
│   │   ├── modules/                # Domain modules
│   │   │   ├── alerting/
│   │   │   ├── audit/
│   │   │   ├── auth/
│   │   │   ├── iam/
│   │   │   ├── llm/                 # BYOLLM providers + Ask-TFO-Assistant
│   │   │   ├── monitoring/
│   │   │   │   ├── uptime/          # Uptime Monitoring (HTTP/TCP/Ping)
│   │   │   │   └── status-page/     # Status Pages & Incidents
│   │   │   ├── notification/
│   │   │   └── tenancy/
│   │   └── shared/                 # Cross-cutting infrastructure
│   │       ├── cache/              # Cache module (Valkey/Redis)
│   │       ├── clickhouse/         # ClickHouse client module
│   │       ├── domain/             # DDD base classes
│   │       ├── dto/                # Shared DTOs
│   │       ├── errors/             # Domain / application errors
│   │       ├── filters/            # HTTP exception filters
│   │       ├── pipes/              # Custom validation pipes
│   │       ├── queue/              # BullMQ queue module
│   │       ├── secrets/            # SecretsService (env / AWS SSM)
│   │       ├── security/           # Security utilities
│   │       ├── utils/
│   │       └── validation/
│   ├── nest-cli.json
│   ├── tsconfig.json
│   └── package.json
├── frontend/                       # Vue 3 SPA (Vite + UnoCSS)
│   ├── src/
│   │   ├── api/                    # API client layer (/api/v2)
│   │   ├── components/             # Reusable UI components
│   │   ├── composables/            # Vue composition functions
│   │   ├── platform/              # Shared platform UI (nav, charts, i18n)
│   │   ├── plugins/                # Vue plugins
│   │   ├── router/                 # Vue Router (default -> Uptime)
│   │   ├── store/                  # Pinia stores
│   │   │   ├── auth.ts
│   │   │   ├── uptime.ts
│   │   │   ├── alerts.ts
│   │   │   ├── llm.ts
│   │   │   └── app.ts
│   │   ├── views/                  # Page-level views
│   │   │   ├── account/
│   │   │   ├── alerts/
│   │   │   ├── ai/                 # Ask TFO-Assistant
│   │   │   ├── audit/
│   │   │   ├── auth/
│   │   │   ├── iam/
│   │   │   ├── monitoring/
│   │   │   │   ├── uptime/
│   │   │   │   └── status-page/
│   │   │   ├── public/             # Public status page
│   │   │   ├── settings/           # Setup + Notifications + AI-Agents
│   │   │   └── tenancy/
│   │   └── main.ts
│   ├── vite.config.ts
│   ├── uno.config.ts
│   └── package.json
├── config/                         # External configuration
│   ├── nginx/
│   ├── postgresql/
│   └── clickhouse/
├── scripts/                        # Operational scripts
│   ├── bootstrap.sh
│   ├── db-cleanup.sh
│   ├── generate-secrets.js
│   └── init-volumes.sh
├── docker-compose.yml
├── Dockerfile.backend
├── Dockerfile.frontend
├── turbo.json
├── pnpm-workspace.yaml
├── Makefile
└── package.json
```

---

## 3. Backend Module Architecture

The backend is composed of the domain modules registered in `AppModule`. Each
module encapsulates its own presentation, application, domain, and
infrastructure layers. The diagram below shows module imports (dependencies).

```mermaid
flowchart BT
    subgraph Foundational["Foundational Layer"]
        AuditModule["AuditModule"]
        CacheModule["CacheModule<br/>(shared)"]
        QueueModule["QueueModule<br/>(shared)"]
        ClickHouseModule["ClickHouseModule<br/>(shared)"]
    end

    subgraph Core["Core Platform Layer"]
        AuthModule["AuthModule"]
        IAMModule["IAMModule"]
        TenancyModule["TenancyModule"]
    end

    subgraph Domain["Domain Feature Layer"]
        UptimeModule["UptimeModule"]
        StatusPageModule["StatusPageModule"]
        AlertingModule["AlertingModule"]
        NotificationModule["NotificationModule<br/>(Global)"]
    end

    subgraph Platform["Platform Services Layer"]
        LLMModule["LLMModule<br/>(BYOLLM / Ask-TFO-Assistant)"]
    end

    AuthModule --> AuditModule
    AuthModule --> CacheModule
    AuthModule --> IAMModule

    IAMModule --> AuditModule

    UptimeModule --> AlertingModule

    StatusPageModule -.-> NotificationModule
    AlertingModule -.-> NotificationModule
    LLMModule --> CacheModule
```

### Module Summary

| Module                 | Responsibility                                                             | Key Controllers                                                                      |
| ---------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **AuthModule**         | Authentication, JWT, MFA, sessions, password reset, OAuth login            | `AuthController`, `MfaController`, `PasswordResetController`                         |
| **IAMModule**          | Users, roles, permissions, groups (scoped to Uptime/Status Page)           | `UserController`, `RoleController`, `PermissionController`                           |
| **TenancyModule**      | Region, Organization, Workspace, Tenant provisioning                       | `RegionsController`, `OrganizationsController`, `WorkspacesController`               |
| **UptimeModule**       | HTTP/TCP/Ping uptime monitors, check scheduling, result persistence        | `MonitorController`                                                                  |
| **StatusPageModule**   | Public status pages, incidents, subscriber management                      | `StatusPageController`, `PublicStatusPageController`                                 |
| **AlertingModule**     | Condition-based alert rules, rule templates, alert instances, evaluation   | `AlertRulesController`, `AlertInstancesController`                                   |
| **NotificationModule** | Notification channels + settings, email delivery (SMTP) (Global module)    | `NotificationChannelsController`, `NotificationsController`                          |
| **AuditModule**        | Audit log persistence and retrieval, audit interceptor                     | `AuditController`                                                                    |
| **LLMModule**          | BYOLLM providers, Ask-TFO-Assistant chat + conversations, insights         | `LLMProvidersController`, `ChatController`, `InsightsController`                     |
| **CacheModule**        | Valkey/Redis-backed caching service                                        | --                                                                                   |

---

## 4. DDD Layer Architecture

Every domain module follows the same four-layer structure. Dependencies point
inward: outer layers depend on inner layers, never the reverse. The Domain
layer defines repository interfaces (ports); the Infrastructure layer provides
concrete implementations (adapters), satisfying the Dependency Inversion
Principle.

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer"]
        direction LR
        Controllers["Controllers"]
        DTOs["DTOs"]
    end

    subgraph Application["Application Layer"]
        direction LR
        Commands["Commands"]
        Queries["Queries"]
        CommandHandlers["Command Handlers"]
        QueryHandlers["Query Handlers"]
        AppServices["Application Services"]
    end

    subgraph Domain["Domain Layer"]
        direction LR
        Aggregates["Aggregates"]
        Entities["Entities"]
        ValueObjects["Value Objects"]
        DomainEvents["Domain Events"]
        RepoInterfaces["Repository Interfaces"]
        DomainServices["Domain Services"]
    end

    subgraph Infrastructure["Infrastructure Layer"]
        direction LR
        TypeORMRepo["TypeORM Repositories"]
        CHRepo["ClickHouse Repositories"]
        Schedulers["Schedulers"]
        Checkers["Checkers"]
        ExternalProviders["External Providers"]
    end

    Presentation --> Application
    Application --> Domain
    Infrastructure -.->|"implements"| RepoInterfaces
    Infrastructure --> Domain

    style Domain fill:#e8f4e8,stroke:#2d7a2d
    style Presentation fill:#e8e8f4,stroke:#2d2d7a
    style Application fill:#f4f4e8,stroke:#7a7a2d
    style Infrastructure fill:#f4e8e8,stroke:#7a2d2d
```

### Layer Directory Layout (per module)

```
module-name/
├── domain/
│   ├── aggregates/            # Aggregate roots (e.g., Monitor, Organization)
│   ├── entities/              # Domain entities
│   ├── value-objects/         # Value objects (e.g., OrganizationId, TenantId)
│   ├── events/                # Domain events
│   ├── repositories/          # Repository interface tokens
│   └── services/              # Domain services
├── application/
│   ├── commands/              # CQRS command definitions
│   ├── handlers/              # Command + query handlers
│   └── services/              # Application-level services
├── infrastructure/
│   ├── persistence/           # TypeORM entities + repositories
│   │   ├── entities/          # ORM entity classes
│   │   ├── migrations/        # Database migrations
│   │   ├── seeds/             # Seed data
│   │   └── *Repository.ts     # Repository implementations
│   ├── schedulers/            # Cron-based schedulers
│   ├── checkers/              # Uptime checkers (e.g., HttpChecker)
│   ├── services/              # Infrastructure services
│   ├── providers/             # External provider adapters
│   ├── guards/                # Custom guards
│   └── messaging/             # Event processors
├── presentation/
│   └── controllers/           # NestJS controllers
├── config/                    # Module-specific configuration
├── dto/                       # Request/response DTOs
├── guards/                    # Exported guards
├── strategies/                # Passport strategies
├── templates/                 # Email templates
└── module-name.module.ts      # NestJS module definition
```

### Shared DDD Base Classes

The `shared/domain/` directory provides reusable DDD primitives:

| Class              | File                             | Purpose                                 |
| ------------------ | -------------------------------- | --------------------------------------- |
| `AggregateRoot<T>` | `shared/domain/AggregateRoot.ts` | Base class with domain event collection |
| `Entity`           | `shared/domain/Entity.ts`        | Base entity with identity               |
| `ValueObject`      | `shared/domain/ValueObject.ts`   | Immutable value object base             |
| `DomainEvent`      | `shared/domain/DomainEvent.ts`   | Domain event base class                 |

---

## 5. CQRS Flow

The application uses the **CQRS** (Command Query Responsibility Segregation)
pattern via `@nestjs/cqrs`. Write operations are dispatched as Commands
through the `CommandBus`; read operations are dispatched as Queries through the
`QueryBus`. Each has a dedicated handler.

```mermaid
sequenceDiagram
    participant Client
    participant Controller
    participant CommandBus
    participant CommandHandler
    participant Repository
    participant Database

    Client->>Controller: POST /api/v2/uptime/monitors
    Controller->>CommandBus: execute(new CreateMonitorCommand(...))
    CommandBus->>CommandHandler: handle(command)
    CommandHandler->>Repository: save(aggregate)
    Repository->>Database: INSERT (PostgreSQL / ClickHouse)
    Database-->>Repository: OK
    Repository-->>CommandHandler: aggregate
    CommandHandler-->>CommandBus: result
    CommandBus-->>Controller: result
    Controller-->>Client: 201 Created

    Note over Client,Database: Read Path

    participant QueryBus
    participant QueryHandler
    participant ReadModel

    Client->>Controller: GET /api/v2/uptime/monitors
    Controller->>QueryBus: execute(new ListMonitorsQuery(...))
    QueryBus->>QueryHandler: handle(query)
    QueryHandler->>ReadModel: find(query)
    ReadModel-->>QueryHandler: data
    QueryHandler-->>QueryBus: result
    QueryBus-->>Controller: result
    Controller-->>Client: 200 OK
```

### Example: UptimeModule Commands

| Command                | Handler                | Description                  |
| ---------------------- | ---------------------- | ---------------------------- |
| `CreateMonitorCommand` | `CreateMonitorHandler` | Create a new uptime monitor  |
| `UpdateMonitorCommand` | `UpdateMonitorHandler` | Update monitor configuration |
| `DeleteMonitorCommand` | `DeleteMonitorHandler` | Remove a monitor             |
| `PauseMonitorCommand`  | `PauseMonitorHandler`  | Pause check scheduling       |
| `ResumeMonitorCommand` | `ResumeMonitorHandler` | Resume check scheduling      |

---

## 6. Uptime Check Flow

The `UptimeModule` uses `@nestjs/schedule` to run periodic health checks. The
`UptimeCheckerScheduler` triggers the appropriate checker for each active
monitor. Results are written to both PostgreSQL (entity state) and ClickHouse
(time-series analytics). If a status change is detected, the `AlertingModule`
evaluates the relevant alert rules.

```mermaid
sequenceDiagram
    participant Scheduler as UptimeCheckerScheduler
    participant HttpChecker as HttpChecker
    participant Monitor as Monitor (Aggregate)
    participant PGRepo as MonitorRepository<br/>(PostgreSQL)
    participant CHRepo as UptimeCheckClickHouseRepository<br/>(ClickHouse)
    participant Alerting as AlertingModule

    Scheduler->>Scheduler: Cron tick (interval per monitor)
    Scheduler->>HttpChecker: check(url, options)
    HttpChecker->>HttpChecker: HTTP request + latency measurement
    HttpChecker-->>Scheduler: CheckResult{status, latency, statusCode}

    Scheduler->>Monitor: recordCheckResult(CheckResult)
    Monitor->>Monitor: Detect status change (up/down/degraded)

    Scheduler->>PGRepo: save(Monitor state)
    PGRepo->>PGRepo: UPDATE PostgreSQL

    Scheduler->>CHRepo: insert(uptime_checks)
    CHRepo->>CHRepo: INSERT into ClickHouse

    alt Status changed
        Monitor->>Alerting: Evaluate alert rules
        Alerting->>Alerting: Check alert conditions
        Alerting->>Alerting: Create AlertInstance if triggered
        Alerting->>Alerting: Send notification via NotificationModule
    end
```

### Key Infrastructure Components

| Component                         | Purpose                                          |
| --------------------------------- | ------------------------------------------------ |
| `UptimeCheckerScheduler`          | Cron-based scheduler for all active monitors     |
| `HttpChecker` / TCP / Ping        | Performs the configured health check             |
| `MonitorRepository`               | PostgreSQL persistence for monitor configuration |
| `UptimeCheckClickHouseRepository` | ClickHouse persistence for time-series analytics |

### Domain Aggregates

| Aggregate      | Description                                                                          |
| -------------- | ------------------------------------------------------------------------------------ |
| `Monitor`      | Root aggregate representing a single uptime monitor with its configuration and state |
| `UptimeCheck`  | Represents a single check result with timing, status, and response details           |

---

## 7. Status Page Public Flow

The `StatusPageModule` exposes an unauthenticated public endpoint at
`/api/v2/public/status/:slug` that renders the current status page along with
active incidents and associated monitors.

```mermaid
sequenceDiagram
    participant Browser
    participant API as PublicStatusPageController
    participant SPRepo as StatusPageRepository
    participant IncRepo as IncidentRepository

    Browser->>API: GET /api/v2/public/status/:slug
    API->>SPRepo: findBySlug(slug)
    SPRepo-->>API: StatusPage entity

    alt Page not found
        API-->>Browser: 404 Not Found
    end

    API->>IncRepo: findActiveByStatusPageId(pageId)
    IncRepo-->>API: Incident[]

    API->>SPRepo: findMonitorsByStatusPageId(pageId)
    SPRepo-->>API: Monitor[]

    API-->>Browser: 200 OK
    Note right of API: Response body:<br/>{ statusPage, incidents, monitors }
```

### Status Page Entities

| Entity       | Description                                                     |
| ------------ | --------------------------------------------------------------- |
| `StatusPage` | Page configuration: slug, title, description, theme, custom CSS |
| `Incident`   | Active or resolved incidents linked to a status page            |
| `Subscriber` | Users subscribed to status page updates                         |

---

## 8. Multi-Tenancy Architecture

The tenancy model follows a four-level hierarchy. Every data entity in the
system is scoped by `organizationId` at the database level, ensuring complete
tenant isolation.

```mermaid
flowchart TB
    subgraph Hierarchy["Tenancy Hierarchy"]
        Region["Region<br/><i>e.g. asia-southeast1</i>"]
        Tenant["Tenant<br/><i>Top-level billing entity</i>"]
        Organization["Organization<br/><i>Data isolation boundary</i>"]
        Workspace["Workspace<br/><i>Feature-level grouping</i>"]
    end

    Region --> Tenant
    Tenant --> Organization
    Organization --> Workspace

    subgraph Scoped["Scoped Resources"]
        Monitors["Uptime Monitors"]
        StatusPages["Status Pages"]
        AlertRules["Alert Rules"]
        Users["Users / Roles / Permissions"]
    end

    Workspace --> Monitors
    Workspace --> StatusPages
    Organization --> AlertRules
    Organization --> Users
```

### Tenancy Domain Model

| Aggregate      | Value Object     | Description                                   |
| -------------- | ---------------- | --------------------------------------------- |
| `Region`       | `RegionId`       | Geographic or infrastructure region           |
| `Tenant`       | `TenantId`       | Top-level billing entity within a region      |
| `Organization` | `OrganizationId` | Data isolation boundary; scopes all entities  |
| `Workspace`    | `WorkspaceId`    | Feature-level grouping within an organization |

All repository queries include `organizationId` filtering to enforce tenant
isolation at the application layer. The IAM module manages role assignments and
permissions within each organizational scope.

---

## 9. Data Flow Diagram

This diagram illustrates how data flows through the system, from the user
request to the various storage backends.

```mermaid
flowchart LR
    subgraph Client
        FE["Vue 3 SPA<br/>(Browser)"]
    end

    subgraph Proxy
        Nginx["Nginx<br/>:8080"]
    end

    subgraph API["NestJS Backend :3000"]
        Controllers["Controllers"]
        Handlers["CQRS Handlers"]
        Schedulers["Uptime Schedulers"]
    end

    subgraph Storage["Data Stores"]
        PG["PostgreSQL<br/>Entities, Relations,<br/>Configuration"]
        CH["ClickHouse<br/>uptime_checks,<br/>audit_logs, llm_usage"]
        RD["Redis<br/>Sessions"]
        VK["Valkey<br/>L2 cache"]
        QVK["Queue-Valkey<br/>BullMQ jobs"]
    end

    subgraph External
        SMTP["SMTP Server<br/>Email Delivery"]
        LLM["BYOLLM Providers<br/>Claude, OpenAI, etc."]
    end

    FE --> Nginx
    Nginx --> Controllers
    Controllers --> Handlers
    Handlers --> PG
    Handlers --> CH
    Handlers --> RD
    Handlers --> VK
    Handlers --> QVK
    Schedulers --> PG
    Schedulers --> CH
    Handlers --> SMTP
    Handlers --> LLM

    style Storage fill:#f9f,stroke:#333
    style External fill:#9ff,stroke:#333
```

### Storage Responsibility Matrix

| Store             | Responsibility                                                     | Examples                                                 |
| ----------------- | ------------------------------------------------------------------ | -------------------------------------------------------- |
| **PostgreSQL**    | Primary relational store for all entities, configuration, IAM data | Users, Roles, Monitors, Alert Rules, Status Pages        |
| **ClickHouse**    | Time-series and analytics storage                                  | Uptime check results, audit logs, LLM usage analytics    |
| **Redis**         | Session store + BullMQ fallback                                    | Session data, rate limiting                              |
| **Valkey**        | L2 application cache (`allkeys-lru`)                               | Frequently queried entities, computed values            |
| **Queue-Valkey**  | Dedicated BullMQ backing store (`noeviction`)                     | Uptime-check / alert / notification background jobs      |

---

## 10. Authentication and Authorization Flow

Authentication uses JWT tokens issued by the `AuthModule`. Every request to a
protected endpoint passes through `JwtAuthGuard` followed by `PermissionsGuard`.
A global default-deny guard rejects any route that declares neither
authentication nor `@Public`.

```mermaid
sequenceDiagram
    participant Client
    participant AuthGuard as JwtAuthGuard
    participant PermGuard as PermissionsGuard
    participant Controller
    participant AuthService

    Note over Client,AuthService: Login Phase

    Client->>AuthService: POST /api/v2/auth/login {email, password}
    AuthService->>AuthService: Validate credentials
    AuthService->>AuthService: Check MFA if enabled
    AuthService-->>Client: 200 { accessToken, refreshToken }

    Note over Client,AuthService: Authenticated Request Phase

    Client->>AuthGuard: GET /api/v2/uptime/monitors<br/>Authorization: Bearer {token}
    AuthGuard->>AuthGuard: Verify JWT signature + expiry
    AuthGuard->>AuthGuard: Attach user to request
    AuthGuard->>PermGuard: Forward authenticated request
    PermGuard->>PermGuard: Check required permissions<br/>against user roles
    PermGuard->>Controller: Forward authorized request
    Controller-->>Client: 200 OK
```

### Auth Guards

| Guard                 | Purpose                                                 |
| --------------------- | ------------------------------------------------------- |
| `DefaultDenyGuard`    | Global zero-trust guard; denies unguarded routes        |
| `JwtAuthGuard`        | Validates JWT Bearer tokens                             |
| `PermissionsGuard`    | Checks user permissions against required @Permissions() |
| `SuperAdminGuard`     | Restricts access to super-admin endpoints               |
| `LLMRateLimiterGuard` | Rate limiting specific to LLM/AI endpoints              |

### Supported Authentication Methods

- Email + Password login
- Multi-Factor Authentication (TOTP-based MFA)
- OAuth2 login (configurable providers)
- Password reset flow with email verification
- Session management with device tracking

---

## 11. Docker Network Architecture

All services communicate over the `telemetryflow_platform_net` bridge network
with static IP assignments in the `172.151.0.0/16` subnet.

```mermaid
flowchart TB
    subgraph Docker["Docker Network: telemetryflow_platform_net (172.151.0.0/16)"]
        FE["frontend<br/>172.151.151.15<br/>:8080 -> :80"]
        BE["backend<br/>172.151.151.10<br/>:3000"]
        PG["postgres<br/>172.151.151.20<br/>:5432"]
        CH["clickhouse<br/>172.151.151.40<br/>:8123 / :9000"]
        RD["redis<br/>172.151.151.50<br/>:6379"]
        VK["valkey<br/>172.151.151.51<br/>:6380"]
        QVK["queue-valkey<br/>172.151.151.52<br/>:6381"]
    end

    FE --> BE
    BE --> PG
    BE --> CH
    BE --> RD
    BE --> VK
    BE --> QVK
```

### Container Details

| Service          | Image                                        | Host Port  | Static IP      | Health Check      |
| ---------------- | -------------------------------------------- | ---------- | -------------- | ----------------- |
| **frontend**     | telemetryflow/telemetryflow-uptime-viz  | 8080       | 172.151.151.15 | HTTP `/health`    |
| **backend**      | telemetryflow/telemetryflow-uptime           | 3000       | 172.151.151.10 | HTTP `/health`    |
| **postgres**     | postgres:18-alpine                           | 5432       | 172.151.151.20 | `pg_isready`      |
| **clickhouse**   | clickhouse/clickhouse-server:26.7            | 8123, 9000 | 172.151.151.40 | HTTP `/ping`      |
| **redis**        | redis:8-alpine                               | 6379       | 172.151.151.50 | `redis-cli ping`  |
| **valkey**       | valkey/valkey:9-alpine                       | 6380       | 172.151.151.51 | `valkey-cli ping` |
| **queue-valkey** | valkey/valkey:9-alpine                       | 6381       | 172.151.151.52 | `valkey-cli ping` |

### Docker Compose Profiles

| Profile | Services                                                                   |
| ------- | -------------------------------------------------------------------------- |
| `core`  | postgres, clickhouse, redis, valkey, queue-valkey, backend, frontend       |
| `tools` | portainer (optional management UI)                                         |

---

## 12. Technology Stack

### Backend

| Category          | Technology                          | Version |
| ----------------- | ----------------------------------- | ------- |
| Runtime           | Node.js                             | 24.x    |
| Framework         | NestJS                              | 11.x    |
| Language          | TypeScript                          | 5.9     |
| ORM               | TypeORM                             | --      |
| CQRS              | @nestjs/cqrs                        | --      |
| Scheduling        | @nestjs/schedule                    | --      |
| Authentication    | Passport.js, @nestjs/jwt            | --      |
| Validation        | class-validator, class-transformer  | --      |
| API Documentation | Swagger / OpenAPI (@nestjs/swagger) | --      |
| Logging           | Winston                             | --      |
| Queue             | BullMQ                              | --      |
| Testing           | Jest                                | --      |

### Frontend

| Category         | Technology              |
| ---------------- | ----------------------- |
| Framework        | Vue 3 (Composition API) |
| Build Tool       | Vite                    |
| State Management | Pinia                   |
| Routing          | Vue Router              |
| CSS Engine       | UnoCSS                  |
| HTTP Client      | Axios / Fetch           |
| Testing          | Vitest                  |

### Data Stores

| Store      | Purpose                              | Version     |
| ---------- | ------------------------------------ | ----------- |
| PostgreSQL | Primary relational database          | 18 (Alpine) |
| ClickHouse | Time-series analytics, audit logs    | 26.7        |
| Redis      | Session store, BullMQ fallback       | 8 (Alpine)  |
| Valkey     | L2 cache + dedicated BullMQ queue    | 9 (Alpine)  |

### Infrastructure

| Category          | Technology                  |
| ----------------- | --------------------------- |
| Container Runtime | Docker                      |
| Orchestration     | Docker Compose (profiles)   |
| Reverse Proxy     | Nginx                       |
| Build System      | Turborepo + pnpm workspaces |
| Package Manager   | pnpm 10.24                  |
| CI/CD             | Makefile-based pipeline     |

### External Integrations

| Integration       | Purpose                                                               |
| ----------------- | --------------------------------------------------------------------- |
| SMTP (Nodemailer) | Email delivery for notifications, verification, alerts                |
| BYOLLM Providers  | AI chat and insights (Claude, OpenAI, Gemini, Bedrock, Ollama, …)     |
| OAuth2 Providers  | Social login                                                          |

---

## Appendix: Request Lifecycle

Every HTTP request passes through the following NestJS middleware and
interceptor pipeline before reaching a controller:

```mermaid
flowchart TB
    A["Incoming Request"] --> B["RequestContextMiddleware<br/><i>Attaches correlation ID, request metadata</i>"]
    B --> C["ValidationPipe (global)<br/><i>Transforms + validates DTOs</i>"]
    C --> D["DefaultDenyGuard + JwtAuthGuard<br/><i>Zero-trust + JWT validation</i>"]
    D --> E["PermissionsGuard<br/><i>Checks role-based permissions</i>"]
    E --> F["Controller<br/><i>Handles request, dispatches CQRS</i>"]
    F --> G["AuditInterceptor (global)<br/><i>Logs action to audit trail</i>"]
    G --> H["HttpLoggingInterceptor (global)<br/><i>Structured request/response logging</i>"]
    H --> I["HttpExceptionFilter (global)<br/><i>Normalises error responses</i>"]
    I --> J["Outgoing Response"]
```
