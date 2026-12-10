# CLAUDE.md — Backend (NestJS DDD/CQRS · PostgreSQL + ClickHouse)

> Backend-specific patterns for TelemetryFlow. Loaded automatically when working under `backend/`. Universal rules (Agent Committee, security audit, RBAC, graphify) live in the repo-root `CLAUDE.md`.

### Dual Database Architecture

**PostgreSQL** (Relational state):

- IAM data (users, roles, permissions, tenants)
- Configuration (dashboards, alerts, retention policies)
- Application state (subscriptions, API keys)
- Migration runner: `backend/src/database/postgres/migration-runner.ts`
- Seed runner: `backend/src/database/postgres/seed-runner.ts`

**ClickHouse** (Time-series analytics):

- Metrics, logs, traces (OTLP ingestion)
- Monitoring data (VMs, Kubernetes, uptime checks)
- Audit logs (immutable time-series)
- Migration runner: `backend/src/database/clickhouse/migration-runner.ts`
- Seed runner: `backend/src/database/clickhouse/seed-runner.ts`

**Migration ID Ranges** (to avoid conflicts):

- IAM: `1700*`, Auth: `1706*`, Notification: `1707*`, API-Keys: `1708*`
- Audit/SSO: `1709*`, Dashboard/Alerting: `1710*`, Monitoring: `1711*`
- Tenancy: `1715*`, Retention: `1717*`, Subscription: `1718*`, Uptime: `1719*`
- Status-Page/Service-Map: `1720*`, LLM/Network-Map: `1721*`, Reporting: `1722*`
- DB Monitoring: `1724*`, Cache Monitoring: `17230*`
- Cache: Redis `1723001*`, Memcache `1723002*`, Valkey `1723003*`
- Queueing: Kafka `1723004*`, Confluent `1723005*`, RabbitMQ `1723006*`
- Pub/Sub: Redis `1723007*`, MQTT `1723008*`, Google `1723009*`
- NATS: Core `1723010*`, JetStream `1723011*`

### Migration System

**CRITICAL**: All migration index files MUST export named arrays for runners to discover them:

```typescript
// ✅ Correct - will be discovered
export const AuthMigrations = [
  /* ... */
];

// ❌ Wrong - will NOT be discovered (only exports)
export * from "./migrations";
```

**ClickHouse migrations MUST use database prefix**:

```sql
-- ✅ Correct
CREATE TABLE ${database}.my_table ( ... )

-- ❌ Wrong - creates table in 'default' database
CREATE TABLE my_table ( ... )
```

**ClickHouse DateTime64 — NEVER compare against raw ISO 8601 strings**:

ClickHouse `DateTime64(3)` columns cannot parse ISO 8601 strings (e.g. `2026-06-22T22:42:38.547Z`). Passing `{param:String}` directly against a `DateTime64` column causes `Cannot convert string to type DateTime64(3)` runtime errors. ALWAYS wrap datetime string parameters with `parseDateTime64BestEffort`:

```sql
-- ✅ Correct - explicit parse with millisecond precision
WHERE timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
  AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
WHERE period_start BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                       AND parseDateTime64BestEffort({toTime:String}, 3)

-- ❌ Wrong - runtime crash on ISO 8601 input
WHERE timestamp >= {fromTime:String}
WHERE period_start BETWEEN {fromTime:String} AND {toTime:String}
```

This applies to ALL ClickHouse query code: repositories, services, controllers with inline SQL, and seed/migration logic. The frontend sends ISO 8601 strings (`new Date().toISOString()`), so every ClickHouse query boundary must use `parseDateTime64BestEffort`.

**ClickHouse DateTime64 — NEVER compare against `now()` (use `now64(3)`)**:

Comparing a `DateTime64` column with `now() - INTERVAL x` (a plain `DateTime` constant) makes MergeTree min-max part-pruning silently discard **every part**, returning **0 rows even when fresh data exists** (verified on ClickHouse 26.x: `logs WHERE timestamp >= now() - INTERVAL 7 DAY` → 0 rows; with `now64(3)` → 10k+ rows). All telemetry `timestamp` columns and `uptime_checks.checked_at` are DateTime64. ALWAYS use `now64(3)`:

```sql
-- ✅ Correct
WHERE timestamp >= now64(3) - INTERVAL 24 HOUR

-- ❌ Wrong — silently returns 0 rows (all parts pruned)
WHERE timestamp >= now() - INTERVAL 24 HOUR
```

`now64(3)` is also safe against plain `DateTime` columns (e.g. rollup `hour` columns), so prefer it universally in time-window filters.

**ClickHouse epoch-millis output — `toUnixTimestamp64Milli` needs `DateTime64`, NOT `DateTime`**:

When emitting a bucketed timestamp as UTC epoch **milliseconds** (the format the frontend charts expect), NEVER wrap a `DateTime`-returning expression in `toUnixTimestamp64Milli()`. `toStartOfInterval(ts, INTERVAL n SECOND|MINUTE|HOUR)` returns a **`DateTime`** (second precision), so `toUnixTimestamp64Milli(toStartOfInterval(...))` throws **`Code 43 ILLEGAL_TYPE_OF_ARGUMENT` ("Expected DateTime64, got DateTime")** at query runtime — the whole query fails and a fail-closed handler silently returns empty series (charts render but never populate, even with real data). This is invisible to `tsc`/`pnpm build`; it only appears when the SQL runs.

```sql
-- ✅ Correct — DateTime bucket → epoch ms
SELECT toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL 15 SECOND)) * 1000 AS ts_ms
-- ✅ Also correct — if you truly have a DateTime64 value
SELECT toUnixTimestamp64Milli(some_datetime64_col) AS ts_ms
-- ❌ Wrong — Code 43 at runtime, query dies, series come back empty
SELECT toUnixTimestamp64Milli(toStartOfInterval(timestamp, INTERVAL 15 SECOND)) AS ts_ms
```

**MANDATORY runtime-verify for any NEW/edited ClickHouse query (STANDARD — not optional):** a green `tsc`/`pnpm build` does NOT prove a ClickHouse query is valid — CH type errors (this one, `parseDateTime64BestEffort` misuse, `now()` vs `now64(3)`, `JSONExtract` on unsupported builds, ORDER-BY key ALTERs) only surface at query execution. Before a query-bearing feature is "done", **run the exact SQL against a live ClickHouse** (e.g. `kubectl -n observability exec clickhouse-shard0-0 -- clickhouse-client -q "<query>"`) with representative params and confirm it returns rows — OR hit the endpoint and confirm the response is non-empty when data exists. Reva/Exel MUST do this for every new ClickHouse query. "It compiles" is never sufficient for ClickHouse SQL.

**ClickHouse key columns cannot be ALTER UPDATEd**:

`instance_id`, `organization_id`, `metric_name`, and `timestamp` are typically part of the `ORDER BY` sort key in MergeTree tables. ClickHouse rejects `ALTER TABLE ... UPDATE` on these columns (`CANNOT_UPDATE_COLUMN`). To fix wrong key-column values, use `INSERT ... SELECT` with corrected values + `ALTER TABLE ... DELETE` for old rows.

**Organization ID alignment**:

All telemetry data (metrics, QAN, logs) MUST be stored with the same `organization_id` as the PostgreSQL `users.organization_id`. The `DEFAULT_ORGANIZATION_ID` env var is validated against the `organizations` table at startup (`app.module.ts`). If the env var points to a non-existent org, the system falls back to a DB lookup. NEVER hardcode org IDs in agents or seeds — always resolve from the platform.

**Instance ID alignment**:

The TFO-Agent generates deterministic UUIDs for monitored instances. These MUST match the `database_instances.id` in PostgreSQL. If they diverge, metrics stored in ClickHouse become invisible because the frontend queries with the platform's instance_id. When registering a new monitored instance, use the agent's deterministic ID as the primary key, not a random UUID.

**Module-specific migrations**:

```bash
# Run specific module migrations
pnpm db:migrate:postgres:iam
pnpm db:migrate:clickhouse:k8s
pnpm db:migrate:clickhouse:audit

# View pending migrations
pnpm db:migrate:postgres:show
pnpm db:migrate:clickhouse:show

# Revert last migration (use with caution)
pnpm db:migrate:postgres:revert
pnpm db:migrate:clickhouse:revert
```

### CQRS Pattern

Commands (write operations) and Queries (read operations) are separated:

```typescript
// Command - changes state
@CommandHandler(CreateUserCommand)
export class CreateUserHandler implements ICommandHandler<CreateUserCommand> {
  async execute(command: CreateUserCommand): Promise<User> {
    // 1. Validate business rules
    // 2. Load aggregate
    // 3. Execute domain logic
    // 4. Publish domain events
    // 5. Persist changes
  }
}

// Query - reads state
@QueryHandler(GetUserQuery)
export class GetUserHandler implements IQueryHandler<GetUserQuery> {
  async execute(query: GetUserQuery): Promise<UserDto> {
    // Direct read from database (no domain logic)
  }
}
```

### Domain Events

Domain events are published via NATS for cross-module communication:

```typescript
// Publish event
aggregate.publishEvent(new UserCreatedEvent(userId, email));

// Event processor (infrastructure layer)
@EventsHandler(UserCreatedEvent)
export class UserCreatedHandler implements IEventHandler<UserCreatedEvent> {
  async handle(event: UserCreatedEvent) {
    // Handle side effects (e.g., send welcome email)
  }
}
```

### Cache Strategy

Dual-layer caching:

- **L1 (In-Memory)**: 60s TTL - hot data cache
- **L2 (Valkey DB 0, Redis-compatible)**: 1800s TTL - distributed cache. **Valkey is the default** cache backend; Redis is supported as a drop-in secondary (same protocol/client).
- Key prefix: `tf:cache:`
- Cache invalidation via domain events

### Queue System

BullMQ on Valkey/Redis DB 1 (Valkey default, Redis-compatible):

- `otlp-ingestion` (concurrency: 10)
- `domain-events` (concurrency: 5)
- `telemetry-processing` (concurrency: 10)
- `alerts` (concurrency: 5)
- `notifications` (concurrency: 3)
- `reports` (concurrency: 3)

### TypeORM Entities

Standard patterns:

- UUID primary keys
- Soft delete (`@DeleteDateColumn()`)
- JSONB columns for flexible data
- Multi-tenancy columns (`organization_id`, `workspace_id`)
- Indexes on query fields

### Testing Strategy

- **Unit tests**: Domain layer business logic (Jest)
- **Integration tests**: Application layer handlers
- **BDD tests**: API endpoints (Newman/Postman)
- **Property-based tests**: Correctness properties (fast-check)

### Backend File Naming

| Type                 | Pattern                        | Example                             |
| -------------------- | ------------------------------ | ----------------------------------- |
| Aggregate            | `{Entity}.ts` (PascalCase)     | `User.ts`                           |
| Value Object         | `{Name}.ts`                    | `UserId.ts`                         |
| Domain Event         | `{Entity}{Action}.event.ts`    | `UserCreated.event.ts`              |
| Repository Interface | `I{Entity}Repository.ts`       | `IUserRepository.ts`                |
| Command              | `{Action}{Entity}.command.ts`  | `CreateUser.command.ts`             |
| Query                | `{Action}{Entity}.query.ts`    | `GetUser.query.ts`                  |
| Handler              | `{Action}{Entity}.handler.ts`  | `CreateUser.handler.ts`             |
| Entity (TypeORM)     | `{Entity}.entity.ts`           | `User.entity.ts`                    |
| Repository impl      | `{Entity}Repository.ts`        | `UserRepository.ts`                 |
| Controller           | `{Entity}.controller.ts`       | `User.controller.ts`                |
| Migration            | `{timestamp}-{Description}.ts` | `1704240000001-CreateUsersTable.ts` |
| Unit test            | `{Subject}.spec.ts`            | `User.spec.ts`                      |

Action verbs: `Create`, `Update`, `Delete`, `Get`, `List`

| Seed | `{timestamp}-seed-{module}-{entity}.ts` | `1700000000001-seed-iam-user.ts` |
| DTO | `{Action}{Entity}.request.ts` / `.response.ts` | `CreateUser.request.ts` |

### Infrastructure / Config Naming

| Type           | Pattern                            | Example                                             |
| -------------- | ---------------------------------- | --------------------------------------------------- |
| Docker compose | `docker-compose.{name}.yml`        | `docker-compose.telemetryflow.yml`                  |
| Helm templates | kebab-case directory per service   | `templates/cache-valkey/statefulset.yaml`           |
| Env vars       | SCREAMING_SNAKE_CASE + tech prefix | `CLICKHOUSE_HOST`, `VALKEY_PORT`, `BULLMQ_REDIS_DB` |
| K8s manifests  | `{deployment}-{env}.yaml`          | `tfo-staging.yaml`                                  |

### Database Naming

- Tables: snake_case plural (`users`, `user_roles`)
- Junction tables: singular_singular (`user_role`, `role_permission`)
- Columns: snake_case (`user_id`, `created_at`, `updated_at`, `deleted_at`)
- FKs: `{entity}_id` (e.g., `user_id`)
- Env vars: SCREAMING*SNAKE_CASE with tech prefixes (`POSTGRES*`, `CLICKHOUSE*`, `OTEL*`)

## Backend Development Patterns

### Aggregate Pattern

```typescript
// Private constructor + static factories
export class User extends AggregateRoot {
  private constructor(id: UserId, email: Email, ...) { ... }

  static create(email: Email, ...): User {
    const user = new User(UserId.generate(), email, ...);
    user.addDomainEvent(new UserCreatedEvent(user.id, email));
    return user;
  }

  static reconstitute(id: UserId, email: Email, ...): User {
    return new User(id, email, ...); // No events on reconstitute
  }

  // Getters only — NO setters
  get email(): Email { return this._email; }
}
```

### DI Pattern (inject interfaces, not implementations)

```typescript
// Module registration
{ provide: 'IUserRepository', useClass: UserRepository }

// Injection
constructor(@Inject('IUserRepository') private readonly repo: IUserRepository) {}
```

### Error Handling

- `DomainError` for business rule violations (→ HTTP 400)
- Application errors (e.g., `UserNotFoundError`) → HTTP 404
- Global exception filter maps errors to HTTP responses
- Validation in 3 layers: domain (VOs/aggregates), input (DTOs via `class-validator`), business rules (handlers)

## Module Quality Gates

All 6 gates MUST pass before a module is considered complete:

1. **Documentation (100%)**: README 500+ lines, ERD, DFD, TESTING docs, OpenAPI spec
2. **Test Coverage (≥90%)**: Domain ≥95%, Application ≥90%, Infrastructure ≥85%, Presentation ≥85%
3. **DDD Structure (100%)**: All 4 layers with proper subdirs + barrel `index.ts` exports
4. **Database Patterns**: Migrations with `up()` AND `down()`, env vars only, FK + indexes + soft-delete
5. **API Standards**: Swagger decorators, `@RequirePermissions`, `class-validator` DTOs
6. **Build & Quality**: `pnpm build` + `pnpm lint` + `pnpm test` all pass with 0 errors
