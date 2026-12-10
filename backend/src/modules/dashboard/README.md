# Dashboard Module

The Dashboard module provides a full-featured dashboard builder for TelemetryFlow, supporting custom layouts, multiple widget types, dashboard templates, variable interpolation, public sharing, and ECharts-based visualizations.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [DDD Layer Structure](#ddd-layer-structure)
4. [Domain Model](#domain-model)
5. [Value Objects](#value-objects)
6. [Application Layer](#application-layer)
7. [Widget System](#widget-system)
8. [Dashboard Templates](#dashboard-templates)
9. [Shared Graphs](#shared-graphs)
10. [Public Dashboards](#public-dashboards)
11. [Database Schema](#database-schema)
12. [Migrations](#migrations)
13. [Seeds](#seeds)
14. [API Reference](#api-reference)
15. [Component Registry Integration](#component-registry-integration)
16. [ECharts Integration](#echarts-integration)
17. [Caching Strategy](#caching-strategy)
18. [Testing](#testing)
19. [Environment Variables](#environment-variables)
20. [Module Dependencies](#module-dependencies)

---

## Overview

The Dashboard module enables users to:

- Create, update, clone, and delete dashboards
- Add, update, and remove widgets within a dashboard
- Use pre-built templates across multiple categories (Kubernetes, Infrastructure, OTEL, Database, etc.)
- Share dashboards publicly via a token-protected link
- Share individual graphs publicly with a short-URL code
- Interpolate dashboard variables in widget queries
- Import and export dashboards as JSON
- Persist layout and widget state across sessions

---

## Architecture

The module follows Domain-Driven Design (DDD) with CQRS separation across four strict layers:

```
dashboard/
├── domain/           # Aggregates, value objects, events, repository interfaces
├── application/      # Commands, queries, handlers, services, templates
├── infrastructure/   # TypeORM entities, repositories, migrations, seeds
└── presentation/     # Controllers, DTOs, guards
```

Domain events are published via NestJS EventBus after each state mutation and can be consumed by other modules via NATS.

---

## DDD Layer Structure

### domain/

| Path | Purpose |
|------|---------|
| `aggregates/Dashboard.ts` | Root aggregate — owns widgets, layout, variables |
| `value-objects/DashboardId.ts` | UUID wrapper for aggregate identity |
| `value-objects/WidgetConfig.ts` | Widget configuration value object |
| `value-objects/DashboardVariable.ts` | Template variable definition |
| `events/DashboardCreated.event.ts` | Emitted when a dashboard is first created |
| `events/DashboardUpdated.event.ts` | Emitted when a dashboard is modified |
| `events/DashboardDeleted.event.ts` | Emitted when a dashboard is removed |
| `repositories/IDashboardRepository.ts` | Repository contract (interface) |

### application/

| Path | Purpose |
|------|---------|
| `commands/` | Write-side command definitions |
| `queries/` | Read-side query definitions |
| `handlers/` | Command and query handlers |
| `services/DashboardTemplate.service.ts` | In-memory template catalogue |
| `services/DashboardImportExport.service.ts` | JSON import/export logic |
| `services/SharedGraph.service.ts` | Share-token management |
| `services/WidgetData.service.ts` | Widget data fetch and transform |
| `templates/` | Built-in template definitions per category |

### infrastructure/

| Path | Purpose |
|------|---------|
| `entities/Dashboard.entity.ts` | TypeORM entity mapped to `dashboards` table |
| `entities/SharedGraph.entity.ts` | TypeORM entity mapped to `shared_graphs` table |
| `repositories/Dashboard.repository.ts` | Concrete TypeORM implementation |
| `persistence/migrations/` | PostgreSQL migration files |
| `persistence/seeds/` | Seed data for dashboards |

### presentation/

| Path | Purpose |
|------|---------|
| `controllers/Dashboard.controller.ts` | CRUD endpoints for dashboards |
| `controllers/Widget.controller.ts` | Widget add/update/remove endpoints |
| `controllers/DashboardTemplate.controller.ts` | Template browse endpoints |
| `controllers/SharedGraph.controller.ts` | Graph sharing endpoints |
| `controllers/PublicDashboard.controller.ts` | Unauthenticated public view |
| `controllers/PublicGraph.controller.ts` | Unauthenticated shared graph view |
| `dto/Dashboard.request.ts` | Request DTOs |
| `dto/Dashboard.response.ts` | Response DTOs |

---

## Domain Model

### Dashboard Aggregate

The `Dashboard` aggregate is the root entity in this module. It maintains:

- A list of `WidgetConfig` value objects (the widget panel grid)
- A list of `DashboardVariable` value objects for template variable substitution
- Layout configuration (grid vs. rows)
- Time range settings and auto-refresh intervals
- Access control (public flag, public token, export token)
- Favorite flag per organization

```typescript
class Dashboard {
  static create(params: CreateDashboardParams): Dashboard
  static reconstitute(props: DashboardProps): Dashboard

  update(params: Partial<UpdateParams>): void
  addWidget(widget: WidgetConfigProps): void
  updateWidget(widgetId: string, updates: Partial<WidgetConfigProps>): void
  removeWidget(widgetId: string): void
  toggleFavorite(): void
  generatePublicToken(): void
  generateExportToken(): void
  pullDomainEvents(): DomainEvent[]
}
```

**Invariants:**
- Dashboard name must be unique within an organization
- Version increments on every update
- Public token is a random 32-character hex string
- Widgets are stored in order

---

## Value Objects

### DashboardId

Wraps a UUID v4 string. Immutable after creation.

```typescript
DashboardId.generate()             // create new random ID
DashboardId.fromString(id: string) // reconstruct from stored value
id.toString()                      // extract raw string
id.equals(other: DashboardId)      // identity comparison
```

### WidgetConfig

Encapsulates the full configuration of a single panel on a dashboard, including:
- Widget type (timeseries, stat, table, pie, bar, heatmap, logs, traces, text, alert_list, service_map)
- Grid position and size (x, y, w, h)
- Data source queries with TFQL or PromQL expressions
- Visualization options (thresholds, unit, legend)
- Refresh and time override settings

### DashboardVariable

A template variable that can be interpolated into widget queries at runtime:
- Supported types: query, custom, constant, textbox, interval
- Optional multi-value and include-all support
- Values resolved at query time via TFQL

---

## Application Layer

### Commands

| Command | Handler | Purpose |
|---------|---------|---------|
| `CreateDashboardCommand` | `CreateDashboardHandler` | Create a new dashboard |
| `UpdateDashboardCommand` | `UpdateDashboardHandler` | Update metadata and layout |
| `DeleteDashboardCommand` | `DeleteDashboardHandler` | Soft-delete a dashboard |
| `CloneDashboardCommand` | `CloneDashboardHandler` | Deep-copy into a new dashboard |
| `ShareDashboardCommand` | `ShareDashboardHandler` | Enable/regenerate public token |
| `ToggleFavoriteCommand` | `ToggleFavoriteHandler` | Toggle favorite status |
| `WidgetCommandsCommand` | `WidgetCommandsHandler` | Add, update, remove widget |

### Queries

| Query | Handler | Purpose |
|-------|---------|---------|
| `GetDashboardQuery` | `GetDashboardHandler` | Fetch single dashboard by ID |
| `ListDashboardsQuery` | `ListDashboardsHandler` | Paginated list with filters |

### Application Services

**WidgetDataService** — Fetches and transforms widget data from ClickHouse or the alerts repository based on widget type. Results are cached in an L1 in-memory MetricsCache keyed by widget ID, organization, and time range.

**DashboardTemplateService** — Loads built-in templates from in-memory definitions. Supports filtering by category, mandatory flag, featured flag, and the OTEL/Monitoring/Kubernetes sub-categories.

**DashboardImportExportService** — Serializes a dashboard aggregate to a portable JSON representation and reconstructs it on import, generating a new UUID for the imported copy.

**SharedGraphService** — Manages share tokens and short-URL codes for public graph embeds.

---

## Widget System

### Supported Widget Types

| Type | Data Source | Description |
|------|-------------|-------------|
| `timeseries` | ClickHouse metrics | Line/area chart over time |
| `stat` | ClickHouse metrics | Single value with optional trend |
| `table` | ClickHouse metrics | Tabular data |
| `pie` | ClickHouse metrics | Pie/donut chart |
| `bar` | ClickHouse metrics | Bar chart |
| `heatmap` | ClickHouse metrics | Density heatmap |
| `logs` | ClickHouse logs | Log stream panel |
| `traces` | ClickHouse traces | Trace list panel |
| `text` | None | Static Markdown/HTML text |
| `alert_list` | PostgreSQL alerts | Active alert instances |
| `service_map` | ClickHouse traces | Dependency graph |

### Widget Query Resolution

1. Widget query expression is interpolated with current variable values
2. Time range is resolved from dashboard settings or widget override
3. ClickHouseService executes the query
4. Result is transformed to the widget-specific shape
5. Result is cached in MetricsCache with a 60-second TTL

---

## Dashboard Templates

Templates are defined in `application/templates/` and grouped by category:

| Category | File |
|----------|------|
| Application | `application.templates.ts` |
| Business | `business.templates.ts` |
| Cloud | `cloud.templates.ts` |
| Custom | `custom.templates.ts` |
| Database | `database.templates.ts` |
| Infrastructure | `infrastructure.templates.ts` |
| Kubernetes | `kubernetes.templates.ts` |
| Messaging | `messaging.templates.ts` |
| Monitoring | `monitoring.templates.ts` |
| Network | `network.templates.ts` |
| OpenTelemetry | `otel.templates.ts` |

Each template definition includes:
- `id` — unique slug
- `name` — display name
- `category` — grouping
- `description` — short description
- `tags` — searchable tags
- `isMandatory` — always provisioned for new orgs
- `isFeatured` — shown on the homepage picker
- `layout` — default widget layout
- `widgets` — pre-configured widget list

---

## Shared Graphs

The SharedGraph feature allows individual chart panels to be shared outside the platform:

1. User calls `POST /api/v2/dashboards/:id/graphs/:widgetId/share` to create a public token
2. A `SharedGraph` entity is persisted with an expiry and a 6-character short code
3. Anyone can load the graph data via `GET /api/v2/public/graphs/:token` (no auth required)
4. Short codes resolve via `GET /api/v2/public/graphs/s/:code`
5. Sharing can be revoked or the token regenerated

---

## Public Dashboards

Dashboards marked as public are accessible without authentication:

- `GET /api/v2/public/dashboards/:token` returns the full dashboard configuration
- The `publicToken` is generated by the `ShareDashboardCommand`
- Dashboard authors can revoke public access by updating `isPublic = false`

---

## Database Schema

### dashboards

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | Primary key |
| organization_id | UUID | FK to organizations |
| workspace_id | UUID | Optional workspace scope |
| name | VARCHAR(255) | Unique per org |
| description | TEXT | Optional |
| layout | JSONB | `{ type, columns }` |
| widgets | JSONB | Array of WidgetConfig |
| variables | JSONB | Array of DashboardVariable |
| time_range | JSONB | `{ from, to }` |
| refresh_interval | INTEGER | Seconds; 0 = manual |
| tags | TEXT[] | Searchable tags |
| is_public | BOOLEAN | Public share enabled |
| public_token | VARCHAR | Random hex token |
| export_token | VARCHAR | Export link token |
| is_favorite | BOOLEAN | Per-org favorite |
| version | INTEGER | Optimistic concurrency |
| created_by | UUID | FK to users |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |
| deleted_at | TIMESTAMP | Soft delete |

### shared_graphs

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | Primary key |
| dashboard_id | UUID | FK to dashboards |
| widget_id | VARCHAR | Widget panel ID |
| organization_id | UUID | Owning org |
| token | VARCHAR | Public access token |
| short_code | VARCHAR(6) | Short URL code |
| expires_at | TIMESTAMP | Optional expiry |
| created_by | UUID | FK to users |
| created_at | TIMESTAMP | |

### dashboard_templates

| Column | Type | Notes |
|--------|------|-------|
| id | VARCHAR | Slug-based unique key |
| name | VARCHAR | Display name |
| category | VARCHAR | Template category |
| description | TEXT | |
| is_built_in | BOOLEAN | System vs. user template |
| definition | JSONB | Full template JSON |

### user_dashboard_preferences

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | Primary key |
| user_id | UUID | FK to users |
| organization_id | UUID | FK to organizations |
| dashboard_id | UUID | FK to dashboards |
| is_favorite | BOOLEAN | |

---

## Migrations

| File | Description |
|------|-------------|
| `1710000000002-CreateDashboardTables.ts` | dashboards, dashboard_templates, user_dashboard_preferences |
| `1710000000003-AddExportTokenToDashboards.ts` | Adds export_token column and index |
| `1710000000004-CreateSharedGraphs.ts` | shared_graphs table |

All migrations implement non-empty `up()` and `down()` methods using TypeORM QueryRunner.

---

## Seeds

**DashboardsSeed** creates sample dashboards scoped to the default organization:

- Requires IAM seeds to run first (organizations and users must exist)
- Idempotent: checks by organization + name before inserting
- Creates dashboards covering infrastructure, Kubernetes, and application monitoring

Run via:
```bash
pnpm db:seed
```

---

## API Reference

All endpoints are under `/api/v2/`. Authentication requires a valid JWT bearer token unless otherwise noted.

### Dashboard CRUD

| Method | Path | Description |
|--------|------|-------------|
| GET | `/dashboards` | List dashboards with pagination and filters |
| POST | `/dashboards` | Create a new dashboard |
| GET | `/dashboards/:id` | Get dashboard by ID |
| PATCH | `/dashboards/:id` | Update dashboard |
| DELETE | `/dashboards/:id` | Soft-delete dashboard |
| POST | `/dashboards/:id/clone` | Clone dashboard |
| POST | `/dashboards/:id/share` | Enable/regenerate public share token |
| POST | `/dashboards/:id/favorite` | Toggle favorite |
| DELETE | `/dashboards/:id/favorite` | Remove from favorites |

### Widget Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/dashboards/:id/widgets` | Add widget |
| PUT | `/dashboards/:id/widgets/:widgetId` | Update widget |
| DELETE | `/dashboards/:id/widgets/:widgetId` | Remove widget |

### Template Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/dashboard-templates` | List all templates |
| GET | `/dashboard-templates/categories` | Categories with template counts |
| GET | `/dashboard-templates/mandatory` | Mandatory templates |
| GET | `/dashboard-templates/featured` | Featured templates |
| GET | `/dashboard-templates/otel` | OpenTelemetry templates |
| GET | `/dashboard-templates/monitoring` | Monitoring templates |
| GET | `/dashboard-templates/kubernetes` | Kubernetes templates |
| GET | `/dashboard-templates/by-category` | Templates grouped by category |
| GET | `/dashboard-templates/:id` | Get template by ID |

### Shared Graph Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/dashboards/:id/graphs/:widgetId/share` | Get share state |
| POST | `/dashboards/:id/graphs/:widgetId/share` | Share a graph |
| DELETE | `/dashboards/:id/graphs/:widgetId/share` | Unshare a graph |
| POST | `/dashboards/:id/graphs/:widgetId/share/regenerate` | Regenerate token |

### Public Endpoints (no auth)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/public/dashboards/:token` | Get public dashboard |
| GET | `/public/graphs/:token` | Get shared graph data |
| GET | `/public/graphs/s/:code` | Resolve short code |

---

## Component Registry Integration

The Dashboard module's frontend uses the component registry for widget rendering.

- **Graph Registry** — `DSH1####` IDs cover timeseries, stat, gauge, bar, pie widget graphs
- **Stat Panel Registry** — `DSH2####` IDs cover summary stat panels on the dashboard list view
- **DataTable Registry** — `DSH3####` IDs cover dashboard list and template search tables

Composables used:
- `useGraphFromRegistry(graphId)` → `ChartSeries[]`
- `useStatPanelsFromRegistry(ids, valueMap)` → `StatPanelConfig[]`
- `useDataTableFromRegistry(datatableId)` → columns + pagination

---

## ECharts Integration

Widgets are rendered on the frontend using `vue-echarts` (ECharts 5.6+). Chart type mapping:

| WidgetType | ECharts series type |
|-----------|---------------------|
| timeseries | `line` or `bar` |
| stat | Custom `gauge` or text |
| pie | `pie` |
| bar | `bar` |
| heatmap | `heatmap` with calendar |
| table | Not ECharts — uses NaiveUI DataTable |
| logs | Not ECharts — uses NaiveUI log stream |

All chart configurations go through `RegistryGraphPanel.vue` which normalises the ECharts option object.

---

## Caching Strategy

Widget data is cached with a two-level strategy:

| Level | Backend | TTL | Key |
|-------|---------|-----|-----|
| L1 | In-process MetricsCache | 60s | `widgetId + orgId + timeRange + variables` |
| L2 | Redis DB 0 | 1800s | `tf:cache:dashboard:{key}` |

Cache is invalidated on widget update and dashboard delete events.

---

## Testing

Test coverage requirements:
- Domain layer: 95%
- Application layer: 90%
- Infrastructure layer: 85%
- Presentation layer: 85%

Run all tests:
```bash
pnpm test --testPathPattern=dashboard
```

Run with coverage:
```bash
pnpm test:cov --testPathPattern=dashboard
```

Spec files are located in `__tests__/`:
- `Dashboard.spec.ts` — Aggregate unit tests
- `DashboardId.spec.ts` — Value object tests
- `CreateDashboard.handler.spec.ts` — Command handler tests
- `DeleteDashboard.handler.spec.ts` — Delete handler with authorization checks
- `DashboardTemplate.spec.ts` — Template service tests

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_HOST` | `localhost` | PostgreSQL host |
| `POSTGRES_PORT` | `5432` | PostgreSQL port |
| `POSTGRES_DB` | `telemetryflow` | PostgreSQL database name |
| `POSTGRES_USER` | — | PostgreSQL username |
| `POSTGRES_PASSWORD` | — | PostgreSQL password |
| `CLICKHOUSE_HOST` | `localhost` | ClickHouse host |
| `CLICKHOUSE_PORT` | `8123` | ClickHouse HTTP port |
| `CLICKHOUSE_DB` | `telemetryflow_db` | ClickHouse database |
| `REDIS_HOST` | `localhost` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |

---

## Module Dependencies

The Dashboard module imports:

| Module | Reason |
|--------|--------|
| `ClickHouseModule` | Widget data queries |
| `AlertingModule` | Alert list widget data |
| `CacheModule` | L2 Redis cache |
| `CqrsModule` | Command/query bus |

Domain events emitted by this module:

| Event | Consumer |
|-------|---------|
| `DashboardCreatedEvent` | (none currently) |
| `DashboardUpdatedEvent` | (none currently) |
| `DashboardDeletedEvent` | Cache invalidation |
