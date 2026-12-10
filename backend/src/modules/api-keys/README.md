# API Keys Module

## Overview

The API Keys module provides secure programmatic access credentials for TelemetryFlow Uptime. It manages the full lifecycle of API keys — creation, rotation, activation, deactivation, revocation, and deletion — and provides two authentication guards for different access patterns: `ApiKeyGuard` for management API access, and `IngestionAuthGuard` for high-volume OTLP/telemetry ingestion.

Every API key in TelemetryFlow is represented by three independent cryptographic components that are generated together but stored and transmitted separately:

1. **Key ID** (`tfk_` prefix + 32–64 hex chars) — the public identifier, analogous to a username. Stored as plaintext in the `api_key_id` column.
2. **Key Secret** (`tfs_` prefix + 64 hex chars) — the authentication secret, analogous to a password. Stored as a SHA-256 hash in `api_key_secret`. Never recoverable after creation.
3. **Encryption Key** (32-byte hex string) — a per-key AES-256-GCM encryption key. Encrypted with the platform `ENCRYPTION_KEY` before storage. Used by agents and collectors to authenticate alongside the Key ID and Key Secret.

All three raw values are returned **once only** at creation time (or after rotation). The platform never stores or returns the raw Key Secret or raw Encryption Key after that point.

The module also includes a Redis-backed fixed-window rate limiter (`IngestionRateLimiterService`) that enforces per-key request limits (default 100 req/min in production, 1000 req/min in non-production environments) on ingestion endpoints.

## Architecture

```mermaid
graph TB
    subgraph Presentation["Presentation Layer"]
        AKC[ApiKeysController POST GET PATCH DELETE]
    end

    subgraph Guards["Guards"]
        AKG[ApiKeyGuard x-api-key header]
        IAG[IngestionAuthGuard Basic Auth or TFO custom headers]
    end

    subgraph Application["Application Layer CQRS"]
        subgraph Commands
            CC[CreateApiKeyCommand]
            UC[UpdateApiKeyCommand]
            AC[ActivateApiKeyCommand]
            DAC[DeactivateApiKeyCommand]
            RC[RevokeApiKeyCommand]
            ROC[RotateApiKeyCommand]
            DC[DeleteApiKeyCommand]
        end
        subgraph Queries
            GAQ[GetApiKeyQuery]
            LAQ[ListApiKeysQuery]
        end
    end

    subgraph Domain["Domain Layer"]
        AK[ApiKey Aggregate]
        AKI[ApiKeyId Value Object]
        KP[KeyPrefix Value Object tfk_ tfs_]
        CAKE[ApiKeyCreatedEvent]
        REKE[ApiKeyRevokedEvent]
        ROTE[ApiKeyRotatedEvent]
        DELE[ApiKeyDeletedEvent]
        REPO[IApiKeyRepository]
    end

    subgraph Infrastructure["Infrastructure Layer"]
        AKE[ApiKeyEntity TypeORM]
        AKR[ApiKeyRepository]
        AKS[ApiKeyService high-level facade]
        AKES[ApiKeyEncryptionService AES-256-GCM]
        AKRL[IngestionRateLimiterService Redis fixed-window]
    end

    DB[(PostgreSQL api_keys table)]
    Redis[(Redis DB 1 rate_limit keys)]

    AKC -->|CommandBus QueryBus| Commands
    AKC -->|CommandBus QueryBus| Queries
    AKG --> REPO
    IAG --> REPO
    IAG --> AKES
    IAG --> AKRL
    Commands --> AK
    Queries --> REPO
    AK --> CAKE
    AK --> REKE
    AK --> ROTE
    DELE -->|emitted by handler| DC
    REPO -.->|implemented by| AKR
    AKR --> AKE --> DB
    AKRL --> Redis
    AKES -->|encrypts encrypt_key| AKE
```

## Domain Model

### ApiKey Aggregate

**File**: `domain/aggregates/ApiKey.ts`

The `ApiKey` aggregate is the single aggregate root in this module. It encapsulates all key state and enforces business invariants.

**State fields** (via `ApiKeyProps`):
- `name` — display name, up to 255 characters.
- `description` — optional description, up to 1000 characters.
- `keyType` — `standard` or `service`. Service keys are used for machine-to-machine auth.
- `apiKeyId` — the raw `tfk_` prefix key ID (stored as plaintext).
- `keyPrefix` — `KeyPrefix` value object (`tfk_` or `tfs_`).
- `apiKeySecret` — SHA-256 hash of the raw `tfs_` secret. One-way hash, never decryptable.
- `keyHint` — last 4 characters of the raw secret, for display-only identification.
- `encryptKey` — the per-key AES-256-GCM encryption key, stored encrypted with platform `ENCRYPTION_KEY`.
- `isSystem` — boolean; system keys cannot be revoked or deleted.
- `permissions` — array of permission strings (supports wildcards: `telemetry:*`).
- `scopes` — array of scope strings (e.g., `agent`, `collector`, `otlp`).
- `rateLimit` — optional per-key requests-per-minute limit.
- `expiresAt` — optional expiration timestamp.
- `lastUsedAt`, `lastUsedIp` — usage tracking fields.
- `usageCount` — cumulative usage counter.
- `isActive` — whether the key is currently active.
- `organizationId`, `workspaceId`, `tenantId` — multi-tenancy scoping.
- `createdBy` — UUID of the creating user.
- `revokedAt`, `revokedBy`, `revocationReason` — revocation audit trail.
- `rotatedAt`, `rotatedBy`, `rotationCount` — rotation audit trail.
- `metadata` — arbitrary JSON object for caller-defined fields.

**Business invariants**:
- System keys (`isSystem=true`) cannot be revoked or deactivated. Attempting to do so throws an `Error`.
- A key cannot be rotated if it is inactive (`!isActive`). `RotateApiKeyHandler` throws `BadRequestException`.
- A key that is already revoked cannot be revoked again. `revoke()` throws if `!isActive`.
- Permission checks support wildcard matching: `hasPermission('telemetry:metrics:write')` returns `true` if the key has `telemetry:*` or `telemetry:metrics:*` in its permissions array.

**Factory methods**:
- `ApiKey.create(props)` — generates all three key components, hashes the secret, emits `ApiKeyCreatedEvent`, returns `ApiKeyCreatedKeys { apiKey, rawKeyId, rawKeySecret, rawEncryptionKey }`.
- `ApiKey.reconstitute(idOrProps, maybeProps?)` — rehydrates from persistence without emitting events. Supports both single-object and two-argument signatures for backward compatibility.

**Mutation methods**:
- `rotate(rotatedBy)` — generates new `rawKeySecret` and `rawEncryptionKey`, increments `rotationCount`. Returns the new raw values. Emits `ApiKeyRotatedEvent`.
- `revoke(revokedBy, reason?)` — sets `isActive=false`, records revocation metadata. Emits `ApiKeyRevokedEvent`.
- `activate()` — clears revocation fields, sets `isActive=true`.
- `deactivate()` — sets `isActive=false` without revocation tracking.
- `update(props)` — updates name, description, permissions, scopes, rateLimit, expiresAt.
- `recordUsage(ipAddress?)` — increments `usageCount`, updates `lastUsedAt` and `lastUsedIp`.
- `validateKey(rawKey)` — SHA-256 hashes `rawKey` and compares to stored `apiKeySecret`. Returns boolean.

### Value Objects

**ApiKeyId** (`domain/value-objects/ApiKeyId.ts`): Wraps a UUID string. Generated via `ApiKeyId.create()` using `randomUUID()`. Supports `ApiKeyId.fromString(id)` for reconstitution.

**KeyPrefix** (`domain/value-objects/KeyPrefix.ts`): Typed enum wrapper for key prefixes.

| Prefix | Enum Value | Meaning |
|--------|-----------|---------|
| `tfk_` | `KeyPrefixType.KEY_ID` | Key identifier prefix |
| `tfs_` | `KeyPrefixType.SECRET_ID` | Key secret prefix |

Factories: `KeyPrefix.key()`, `KeyPrefix.secret()`, `KeyPrefix.fromString(value)`. Throws `Error` on unrecognized prefix.

### Repository Interface

**File**: `domain/repositories/IApiKeyRepository.ts`

| Method | Signature | Description |
|--------|-----------|-------------|
| `save` | `(apiKey: ApiKey) => Promise<void>` | Upsert (insert or update) |
| `findById` | `(id: string) => Promise<ApiKey or null>` | Lookup by UUID |
| `findByKeyHash` | `(keyHash: string) => Promise<ApiKey or null>` | Lookup by SHA-256 hash of secret — used by auth guards |
| `findByName` | `(name, organizationId) => Promise<ApiKey or null>` | Uniqueness check |
| `findAll` | `(filter, page, limit) => Promise<PaginatedApiKeys>` | Paginated filtered list |
| `findByOrganization` | `(organizationId, options?) => Promise<{items, total}>` | Org-scoped paginated list |
| `delete` | `(id: string) => Promise<void>` | Hard delete |
| `countByOrganization` | `(organizationId) => Promise<number>` | Count keys for org |
| `findExpiringKeys` | `(days) => Promise<ApiKey[]>` | Keys expiring within N days |
| `updateLastUsed` | `(id, ip, usedAt?) => Promise<void>` | Fire-and-forget usage tracking |
| `existsByName` | `(organizationId, name) => Promise<boolean>` | Name uniqueness |

## API Endpoints

All endpoints are served under `/api/v2/api-keys/` and require JWT authentication (`JwtAuthGuard`) and permission authorization (`PermissionsGuard`).

| Method | Path | Permission | Response | Description |
|--------|------|-----------|----------|-------------|
| POST | `/api/v2/api-keys` | `api-keys:write` | 201 Created | Create a new API key. Raw keys returned once only. |
| GET | `/api/v2/api-keys` | `api-keys:read` | 200 OK | List keys for the caller's organization (paginated) |
| GET | `/api/v2/api-keys/:id` | `api-keys:read` | 200 OK | Get a single API key by UUID |
| PATCH | `/api/v2/api-keys/:id` | `api-keys:write` | 200 OK | Update name, description, permissions, scopes, rateLimit, expiresAt |
| POST | `/api/v2/api-keys/:id/rotate` | `api-keys:write` | 200 OK | Rotate the key secret. New raw keys returned once only. |
| POST | `/api/v2/api-keys/:id/activate` | `api-keys:write` | 200 OK | Re-activate a deactivated key |
| POST | `/api/v2/api-keys/:id/deactivate` | `api-keys:write` | 200 OK | Temporarily deactivate a key |
| POST | `/api/v2/api-keys/:id/revoke` | `api-keys:write` | 204 No Content | Permanently revoke a key (soft revoke) |
| DELETE | `/api/v2/api-keys/:id` | `api-keys:delete` | 204 No Content | Hard-delete a key record |

### POST `/api/v2/api-keys` — Create

Request body (`CreateApiKeyRequestDto`):

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | Yes | Display name (max 255 chars) |
| `description` | string | No | Optional description (max 1000 chars) |
| `keyType` | `standard` or `service` | No | Default: `standard` |
| `workspaceId` | UUID | No | Optional workspace scoping |
| `permissions` | string[] | No | Permission strings, e.g. `['telemetry:write', 'monitoring:read']` |
| `scopes` | string[] | No | Scope strings, e.g. `['agent', 'otlp']` |
| `rateLimit` | number | No | Requests per minute (minimum: 1) |
| `expiresAt` | ISO 8601 string | No | Optional expiration date |

Response includes `rawApiKeyId`, `rawApiKeySecret`, `rawEncryptKey` — these are shown only once.

### GET `/api/v2/api-keys` — List

Query parameters (`ListApiKeysQueryDto`):

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | number | 1 | Page number |
| `pageSize` | number | 20 | Records per page (max 100) |
| `isActive` | boolean | — | Filter by active status |
| `keyType` | `standard` or `service` | — | Filter by key type |
| `search` | string | — | Search name or description |

### POST `/api/v2/api-keys/:id/revoke` — Revoke

Optional body (`RevokeApiKeyRequestDto`):

| Field | Type | Description |
|-------|------|-------------|
| `reason` | string | Optional reason for revocation |

## Commands & Queries (CQRS)

### Commands

| Command Class | Handler | Description |
|--------------|---------|-------------|
| `CreateApiKeyCommand` | `CreateApiKeyHandler` | Creates a new key, encrypts the per-key encryption key, persists, publishes `ApiKeyCreatedEvent` |
| `UpdateApiKeyCommand` | `UpdateApiKeyHandler` | Updates mutable fields (name, description, permissions, scopes, rateLimit, expiresAt) |
| `ActivateApiKeyCommand` | `ActivateApiKeyHandler` | Calls `apiKey.activate()`, persists |
| `DeactivateApiKeyCommand` | `DeactivateApiKeyHandler` | Calls `apiKey.deactivate()`, persists |
| `RevokeApiKeyCommand` | `RevokeApiKeyHandler` | Calls `apiKey.revoke()`, verifies org ownership and non-system status, publishes `ApiKeyRevokedEvent` |
| `RotateApiKeyCommand` | `RotateApiKeyHandler` | Calls `apiKey.rotate()`, encrypts new encryption key, persists, publishes `ApiKeyRotatedEvent` |
| `DeleteApiKeyCommand` | `DeleteApiKeyHandler` | Verifies org ownership and non-system status, hard-deletes from DB, publishes `ApiKeyDeletedEvent` |

### Queries

| Query Class | Handler | Description |
|------------|---------|-------------|
| `GetApiKeyQuery` | `GetApiKeyHandler` | Fetches a single key by ID, verifies org ownership, returns `ApiKeyResponseDto` |
| `ListApiKeysQuery` | `ListApiKeysHandler` | Fetches paginated list via `findByOrganization()`, returns `PaginatedApiKeysResponse` |

### CreateApiKey Flow

```mermaid
sequenceDiagram
    participant C as Controller
    participant Bus as CommandBus
    participant H as CreateApiKeyHandler
    participant AK as ApiKey.create()
    participant ES as ApiKeyEncryptionService
    participant Repo as ApiKeyRepository
    participant EB as EventBus

    C->>Bus: CreateApiKeyCommand
    Bus->>H: execute(command)
    H->>Repo: findByName(name, orgId) -- uniqueness check
    H->>AK: ApiKey.create(props)
    AK-->>H: apiKey + rawKeyId + rawKeySecret + rawEncryptionKey
    H->>ES: encrypt(rawEncryptionKey)
    ES-->>H: encryptedKey
    H->>AK: setEncryptKey(encryptedKey)
    H->>Repo: save(apiKey)
    H->>EB: publish(ApiKeyCreatedEvent)
    H-->>C: ApiKeyCreatedResponseDto (includes raw keys)
```

## Database Schema

The module uses a single PostgreSQL table `api_keys`, created by three migrations in the `1708*` range.

### Entity Relationship Diagram

```mermaid
erDiagram
    organizations {
        uuid organization_id PK
    }
    workspaces {
        uuid workspace_id PK
    }
    users {
        uuid id PK
    }
    api_keys {
        uuid id PK
        uuid organization_id FK
        uuid workspace_id FK_nullable
        varchar_255 name
        text description
        varchar_50 key_type
        varchar_128 api_key_id
        varchar_10 key_prefix
        varchar_256 api_key_secret
        varchar_20 key_hint
        text encrypt_key
        boolean is_system
        jsonb permissions
        jsonb scopes
        int rate_limit
        boolean is_active
        timestamptz expires_at
        timestamptz last_used_at
        inet last_used_ip
        bigint usage_count
        uuid created_by FK
        timestamptz revoked_at
        uuid revoked_by
        text revocation_reason
        timestamptz rotated_at
        uuid rotated_by
        int rotation_count
        jsonb metadata
        timestamptz created_at
        timestamptz updated_at
    }

    organizations ||--o{ api_keys : "has many"
    workspaces |o--o{ api_keys : "optionally scoped to"
    users ||--o{ api_keys : "created by"
```

### `api_keys` Table Columns

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | `uuid` | No | PK — UUID generated by application |
| `organization_id` | `uuid` | No | FK → `organizations.organization_id` ON DELETE CASCADE |
| `workspace_id` | `uuid` | Yes | FK → `workspaces.workspace_id` ON DELETE SET NULL |
| `name` | `varchar(255)` | No | Display name |
| `description` | `text` | Yes | Optional description |
| `key_type` | `varchar(50)` | No | `standard` or `service` |
| `api_key_id` | `varchar(128)` | Yes | Raw `tfk_` prefix public identifier |
| `key_prefix` | `varchar(10)` | No | `tfs_` (stored prefix) |
| `api_key_secret` | `varchar(256)` | No | SHA-256 hash of raw `tfs_` secret. Unique. |
| `key_hint` | `varchar(20)` | No | Last 4 chars of raw secret, display only |
| `encrypt_key` | `text` | Yes | Per-key AES-256-GCM key, encrypted with platform `ENCRYPTION_KEY` |
| `is_system` | `boolean` | No | System keys cannot be deleted or revoked |
| `permissions` | `jsonb` | No | Array of permission strings |
| `scopes` | `jsonb` | No | Array of scope strings |
| `rate_limit` | `integer` | Yes | Requests per minute limit |
| `is_active` | `boolean` | No | Default `true` |
| `expires_at` | `timestamptz` | Yes | Optional expiration |
| `last_used_at` | `timestamptz` | Yes | Last successful auth timestamp |
| `last_used_ip` | `inet` | Yes | IP address of last successful auth |
| `usage_count` | `bigint` | No | Default 0 |
| `created_by` | `uuid` | No | FK → `users.id` ON DELETE RESTRICT |
| `revoked_at` | `timestamptz` | Yes | Set on revocation |
| `revoked_by` | `uuid` | Yes | User who revoked the key |
| `revocation_reason` | `text` | Yes | Optional revocation reason |
| `rotated_at` | `timestamptz` | Yes | Last rotation timestamp |
| `rotated_by` | `uuid` | Yes | User who last rotated the key |
| `rotation_count` | `integer` | No | Default 0 |
| `metadata` | `jsonb` | Yes | Arbitrary caller-defined metadata |
| `created_at` | `timestamptz` | No | Auto-set on insert |
| `updated_at` | `timestamptz` | No | Auto-updated via trigger |

### Indexes

| Index Name | Columns | Unique | Partial |
|------------|---------|--------|---------|
| `IDX_api_keys_api_key_secret` | `api_key_secret` | Yes | — |
| `IDX_api_keys_api_key_id` | `api_key_id` | Yes | `WHERE api_key_id IS NOT NULL` |
| `IDX_api_keys_organization_id` | `organization_id` | No | — |
| `IDX_api_keys_organization_active` | `organization_id, is_active` | No | — |
| `IDX_api_keys_key_prefix` | `key_prefix` | No | — |
| `IDX_api_keys_workspace_id` | `workspace_id` | No | `WHERE workspace_id IS NOT NULL` |

### Migration History

| Migration ID | Class | Purpose |
|-------------|-------|---------|
| `1708000000001` | `CreateApiKeysTable1708000000001` | Creates `api_keys` table with `key_hash` column, FKs, and indexes |
| `1708000000002` | `AddApiKeyExtendedFields1708000000002` | Renames `key_hash` → `api_key_secret`; adds `api_key_id`, `encrypt_key`, `is_system` columns |
| `1708000000003` | `WidenApiKeySecretColumn1708000000003` | Widens `api_key_secret` from `varchar(128)` to `varchar(256)` to accommodate scrypt hash format |

All migrations implement `up()` and `down()` methods via `BaseMigration`.

## Events

### Domain Events Emitted

| Event Class | Fields | Emitted When |
|-------------|--------|--------------|
| `ApiKeyCreatedEvent` | `apiKeyId`, `name`, `keyPrefix`, `organizationId`, `workspaceId?`, `createdBy`, `permissions`, `expiresAt?` | `ApiKey.create()` in `CreateApiKeyHandler` |
| `ApiKeyRevokedEvent` | `apiKeyId`, `name`, `organizationId`, `revokedBy`, `reason?` | `apiKey.revoke()` in `RevokeApiKeyHandler` |
| `ApiKeyRotatedEvent` | `apiKeyId`, `name`, `organizationId`, `rotatedBy`, `previousKeyPrefix`, `newKeyPrefix` | `apiKey.rotate()` in `RotateApiKeyHandler` |
| `ApiKeyDeletedEvent` | `apiKeyId`, `name`, `organizationId`, `deletedBy` | Published directly by `DeleteApiKeyHandler` after hard delete |

### Events Consumed

The API Keys module does not consume events from other modules. It is a producer only.

### Event Usage

Events are published to the NestJS CQRS `EventBus`. Other modules (e.g., `audit`) subscribe to these events to log security audit records:

```typescript
// Example: Audit module subscribes to ApiKeyCreatedEvent
@EventsHandler(ApiKeyCreatedEvent)
export class ApiKeyCreatedAuditHandler implements IEventHandler<ApiKeyCreatedEvent> {
  async handle(event: ApiKeyCreatedEvent): Promise<void> {
    await this.auditService.logData('create_api_key', AuditEventResult.SUCCESS, {
      resource: 'api_keys',
      resourceId: event.apiKeyId,
      organizationId: event.organizationId,
    });
  }
}
```

## Cache Strategy

The API Keys module does not use Redis for data caching. Reads go directly to PostgreSQL. However, the `IngestionRateLimiterService` uses Redis for rate limit counters:

| Redis Usage | Database | Key Format | TTL |
|-------------|----------|-----------|-----|
| Rate limit counter | Redis DB 1 (configured via `REDIS_RATE_LIMIT_DB`) | `rate_limit:{apiKeyId}:{windowStart}` | 120 seconds (2× window for safety) |

Window: 60 seconds (fixed-window algorithm using Redis `INCR` + `EXPIRE`).

**Fail-open**: If Redis is unavailable, `IngestionRateLimiterService.check()` returns `{ allowed: true }` and logs a WARN. Ingestion is never blocked by Redis failures.

### Rate Limit Response Headers

When `IngestionAuthGuard` passes, these headers are set on the response:

| Header | Value |
|--------|-------|
| `X-RateLimit-Limit` | Effective limit (per-key override or default) |
| `X-RateLimit-Remaining` | Requests remaining in the current window |
| `X-RateLimit-Reset` | Unix timestamp (seconds) when the window resets |
| `Retry-After` | Seconds until the next window (only on 429 responses) |

## Error Handling

| Scenario | Error Type | HTTP Status |
|----------|-----------|-------------|
| API key not found | `NotFoundException` | 404 |
| Caller's org doesn't own the key | `ForbiddenException` | 403 |
| Key name already exists in org | `ConflictException` | 409 |
| Attempt to revoke/delete system key | `BadRequestException` | 400 |
| Attempt to rotate a revoked key | `BadRequestException` | 400 |
| Expired API key used in guard | `UnauthorizedException` | 401 |
| Revoked API key used in guard | `UnauthorizedException` | 401 |
| Invalid key format in guard | `UnauthorizedException` | 401 |
| Rate limit exceeded | `HttpException` | 429 |
| Encryption key mismatch (IngestionAuth) | `UnauthorizedException` | 401 |
| Malformed Basic Auth header | `UnauthorizedException` | 401 |

## Configuration

| Environment Variable | Required | Description |
|---------------------|----------|-------------|
| `ENCRYPTION_KEY` | Yes | Platform-level AES-256 key, min 32 chars. Used to encrypt per-key `encrypt_key` values. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `TELEMETRYFLOW_API_KEY_ID` | No | Default system key ID (`tfk_` prefix). Used in seeds. |
| `TELEMETRYFLOW_API_KEY_SECRET` | No | Default system key secret (`tfs_` prefix). Used in seeds. |
| `REDIS_HOST` | Yes | Redis host for rate limiter |
| `REDIS_PORT` | Yes | Redis port (default: 6379) |
| `REDIS_PASSWORD` | No | Redis password |
| `REDIS_RATE_LIMIT_DB` | No | Redis DB number for rate limiter (default: 1) |
| `POSTGRES_*` | Yes | Standard PostgreSQL connection vars |
| `NODE_ENV` | No | If `production` (or unset), default rate limit is 100 req/min; otherwise 1000 req/min |

## Testing

### Test Files

| File | Type | Coverage Focus |
|------|------|----------------|
| `domain/__tests__/ApiKey.spec.ts` | Unit | Aggregate invariants, key generation, rotation, revocation, permission wildcards |
| `domain/__tests__/KeyPrefix.spec.ts` | Unit | KeyPrefix value object construction and validation |
| `application/handlers/__tests__/GetApiKey.handler.spec.ts` | Unit | Handler authorization and not-found behavior |
| `application/handlers/__tests__/ListApiKeys.handler.spec.ts` | Unit | Pagination and filtering |
| `application/handlers/__tests__/UpdateApiKey.handler.spec.ts` | Unit | Field mutation and org ownership check |
| `application/handlers/__tests__/ActivateApiKey.handler.spec.ts` | Unit | Activate lifecycle |
| `application/handlers/__tests__/ApiKeyAuditEvents.spec.ts` | Unit | Domain event emission for audit integration |
| `guards/__tests__/IngestionAuth.guard.spec.ts` | Unit | Both auth schemes, validation, rate limiting |
| `guards/__tests__/IngestionAuthGuardProperty.spec.ts` | Property-based | Key format invariants via fast-check |
| `infrastructure/services/__tests__/ApiKey.service.spec.ts` | Unit | Service facade methods |
| `infrastructure/services/__tests__/IngestionRateLimiter.service.spec.ts` | Unit | Fixed-window counter, TTL, environment-based limit selection |
| `infrastructure/services/__tests__/IngestionRateLimiterServiceProperty.spec.ts` | Property-based | Rate limiter boundary conditions via fast-check |

### Running Tests

```bash
# All api-keys module tests
pnpm test --testPathPattern=modules/api-keys

# With coverage
pnpm test:cov --testPathPattern=modules/api-keys

# Domain tests only
pnpm test --testPathPattern=modules/api-keys/domain

# Property-based tests
pnpm test --testPathPattern=pbt.spec.ts
```

### Coverage Targets

Per platform quality gates:
- Domain layer: >= 95%
- Application handlers: >= 90%
- Guards: >= 90%
- Infrastructure services: >= 85%
- Overall: >= 90%

### Test Examples

```typescript
describe('ApiKey aggregate', () => {
  it('should generate three separate key components on create', () => {
    const { apiKey, rawKeyId, rawKeySecret, rawEncryptionKey } = ApiKey.create({
      name: 'My Key',
      keyType: 'standard',
      permissions: ['telemetry:read'],
      organizationId: 'org-uuid',
      createdBy: 'user-uuid',
    });

    expect(rawKeyId).toMatch(/^tfk_[0-9a-f]{32}$/);
    expect(rawKeySecret).toMatch(/^tfs_[0-9a-f]{64}$/);
    expect(rawEncryptionKey).toMatch(/^[0-9a-f]{64}$/);
    expect(apiKey.getApiKeySecret()).not.toBe(rawKeySecret);  // stored as hash
  });

  it('should block revocation of system keys', () => {
    const { apiKey } = ApiKey.create({ ..., isSystem: true });
    expect(() => apiKey.revoke('user-uuid')).toThrow('System API keys cannot be revoked');
  });

  it('should match permissions with wildcard', () => {
    const { apiKey } = ApiKey.create({ permissions: ['telemetry:*'], ... });
    expect(apiKey.hasPermission('telemetry:metrics:write')).toBe(true);
    expect(apiKey.hasPermission('monitoring:read')).toBe(false);
  });
});
```

## Security

### Authentication Schemes

**ApiKeyGuard** (`guards/ApiKey.guard.ts`): Used for management API access. Extracts the raw key from:
1. `x-api-key` header (checked first)
2. `api_key` query parameter
3. `Authorization: ApiKey <token>` header

Validates format (`/^tf[ks]_[A-Za-z0-9]{32,64}$/`), SHA-256 hashes the raw key, looks up by `api_key_secret` hash, checks `isActive`, `revokedAt`, and `expiresAt`. Attaches `req.apiKey` with org context.

**IngestionAuthGuard** (`guards/IngestionAuth.guard.ts`): Used for telemetry ingestion endpoints (OTLP, agent callbacks). Supports two schemes:

Scheme 1 — HTTP Basic Auth (agents and services):
```
Authorization: Basic base64(keyId:keySecret)
X-TelemetryFlow-Encryption-Key: <raw encrypt key>
```

Scheme 2 — Custom Headers (TFO Collector / `tfoexporter`, which does not carry the encryption key):
```
X-TelemetryFlow-Key-ID: tfk_...
X-TelemetryFlow-Key-Secret: tfs_...
```

After credential validation, `IngestionAuthGuard` verifies the `encrypt_key` matches the stored encrypted value (Basic Auth scheme only) and then runs rate limiting. The `organizationId` is always resolved from the stored API key record — never trusted from a request header.

### Key Security Properties

- **Raw secrets never stored**: `api_key_secret` stores only the SHA-256 hash. The raw `tfs_` secret is irrecoverable after creation.
- **Encryption key protection**: Each key's encryption key is encrypted with `ENCRYPTION_KEY` (AES-256-GCM with random IV + auth tag) before storage. Platform compromise alone does not expose all per-key encryption keys if `ENCRYPTION_KEY` is managed separately.
- **Key format validation**: Both guards reject keys that do not match the regex `/^tf[ks]_[A-Za-z0-9]{32,64}$/` before any database lookup.
- **Usage tracking**: `updateLastUsed()` is called fire-and-forget on every successful authentication to avoid adding latency to the auth path.

### Multi-Tenancy

All command and query handlers verify that `apiKey.getOrganizationId() === command.organizationId`. A key from one organization cannot be accessed, updated, or deleted by a user from a different organization even if the UUID is known. Handlers throw `ForbiddenException` on mismatch.

### System Keys

Keys marked `is_system=true` are provisioned by the seed runner and cannot be deleted or revoked via the REST API. Attempting to do so returns HTTP 400. System keys are used for TFO-Agent and TFO-Collector machine-to-machine authentication.

## Module Dependencies

```mermaid
graph LR
    ApiKeysModule --> TypeOrmModule
    ApiKeysModule --> CqrsModule
    ApiKeysModule --> ConfigModule
    ApiKeysModule -->|JwtAuthGuard PermissionsGuard| AuthModule["@/modules/auth"]
    OTLP["@/modules/metrics traces logs"] -->|IngestionAuthGuard| ApiKeysModule
    AgentModule["@/modules/agent"] -->|IngestionAuthGuard| ApiKeysModule
    OtherModules["Other modules needing key validation"] -->|ApiKeyService| ApiKeysModule
```

| Dependency | Why |
|------------|-----|
| `TypeOrmModule` | Persistence for `ApiKeyEntity` |
| `CqrsModule` | `CommandBus`, `QueryBus`, `EventBus` for CQRS handlers |
| `ConfigModule` | `ConfigService` for `ENCRYPTION_KEY`, Redis connection settings, `NODE_ENV` |
| `@/modules/auth` | `JwtAuthGuard` + `PermissionsGuard` on management endpoints |
| External Redis | Used by `IngestionRateLimiterService` for rate-limit counters |

### Exports

`ApiKeysModule` exports the following tokens so other modules can inject them:

```typescript
exports: [
  API_KEY_REPOSITORY,        // Symbol — inject IApiKeyRepository
  API_KEY_ENCRYPTION_SERVICE, // Symbol — inject ApiKeyEncryptionService
  API_KEY_SERVICE,            // Symbol — inject ApiKeyService (high-level facade)
  INGESTION_RATE_LIMITER_SERVICE, // Symbol — inject IngestionRateLimiterService
  ApiKeyGuard,               // Class — for use in other module guards
  IngestionAuthGuard,        // Class — for use on ingestion endpoints in other modules
]
```

### ApiKeyService Facade

`ApiKeyService` (`infrastructure/services/ApiKey.service.ts`) provides a simplified API for other modules that need to manage keys programmatically (e.g., auto-provisioning system keys during IAM setup):

```typescript
// Inject in another module
constructor(
  @Inject(API_KEY_SERVICE)
  private readonly apiKeyService: ApiKeyService,
) {}

// Create a key programmatically
const result = await this.apiKeyService.createApiKey({
  name: 'Service Key',
  keyType: 'service',
  permissions: ['telemetry:write'],
  organizationId: org.id,
  createdBy: SYSTEM_USER_ID,
});
// result.rawApiKeyId, result.rawApiKeySecret, result.rawEncryptKey — use once
```

### Seed Data

The `DefaultApiKeysSeed` provisions 6 API keys across 2 organizations at startup:
- 2 system keys (`is_system=true`) — one per org, uses `TELEMETRYFLOW_API_KEY_ID` / `TELEMETRYFLOW_API_KEY_SECRET` / `ENCRYPTION_KEY` from `.env`
- 2 production keys
- 2 staging keys

Seeds are idempotent: if a key with the same `api_key_secret` hash already exists, `api_key_id` and `permissions` are refreshed in-place.

## Additional Documentation

- `infrastructure/services/README.md` — Deep dive on `ApiKeyEncryptionService`, `IngestionRateLimiterService`, and the three-key model
