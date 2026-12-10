# Auth Module

The Auth module provides the complete authentication and authorization infrastructure for TelemetryFlow Uptime. It handles registration, login, JWT token lifecycle, multi-factor authentication (MFA), OAuth 2.0, Single Sign-On (SSO), email verification, password management, session management, device tracking, and security event logging.

---

## Architecture

```mermaid
graph TD
  Client -->|REST| AuthController
  Client -->|REST| MfaController
  Client -->|REST| PasswordResetController
  Client -->|REST| EmailVerificationController
  Client -->|REST| OrganizationController
  Client -->|REST| AdminManagementController

  AuthController --> CqrsModule
  CqrsModule --> CommandHandlers
  CqrsModule --> QueryHandlers

  CommandHandlers --> AuthService
  CommandHandlers --> MfaService
  CommandHandlers --> SessionService
  CommandHandlers --> TokenService

  AuthService --> UserEntity[(PostgreSQL users)]
  SessionService --> SessionEntity[(PostgreSQL sessions)]
  MfaService --> DeviceEntity[(PostgreSQL devices)]
  SecurityLogService --> SecurityLogEntity[(PostgreSQL security_logs)]

  AuthService --> CacheModule[(Redis — JWT blocklist)]
  RateLimiterService --> CacheModule
  SsoModule -->|OAuth/SAML| ExternalProviders
```

### Layer Structure

```
auth/
├── application/               # CQRS layer
│   ├── commands/              # 15 write commands
│   ├── handlers/              # 14 command handlers + 1 query handler
│   └── queries/               # SetupMFA query
├── infrastructure/
│   └── persistence/
│       ├── entities/          # Session, Device, SecurityLog, InviteToken
│       ├── migrations/        # 6 PostgreSQL migrations (range 1706*)
│       └── seeds/             # Default seed data
├── presentation/
│   └── decorators/            # current-user.decorator
├── controllers/               # HTTP controllers (flat layout)
├── decorators/                # permissions.decorator, skip-jwt.decorator
├── dto/                       # Request/Response DTOs with class-validator
├── guards/                    # JwtAuth, Permissions, RateLimit, SuperAdmin
├── services/                  # 14 domain services
├── strategies/                # JwtStrategy (Passport)
├── templates/                 # Email HTML templates
└── auth.module.ts
```

---

## Domain Model

```mermaid
erDiagram
  User ||--o{ Session : "has"
  User ||--o{ Device : "registers"
  User ||--o{ SecurityLog : "generates"
  User ||--o{ InviteToken : "creates"

  Session {
    uuid id PK
    uuid user_id FK
    string token_hash
    string ip_address
    string user_agent
    boolean is_active
    timestamp expires_at
    timestamp created_at
    timestamp revoked_at
  }

  Device {
    uuid id PK
    uuid user_id FK
    string fingerprint
    string name
    string ip_address
    boolean is_trusted
    timestamp last_seen_at
    timestamp created_at
  }

  SecurityLog {
    uuid id PK
    uuid user_id FK
    string event_type
    string ip_address
    string user_agent
    jsonb metadata
    timestamp created_at
  }

  InviteToken {
    uuid id PK
    uuid created_by FK
    uuid organization_id FK
    string token
    string email
    timestamp expires_at
    int max_uses
    int used_count
    timestamp created_at
  }
```

---

## API Endpoints

All endpoints are prefixed with `/api/v2`.

### Core Authentication — `POST /auth/*`

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/auth/register` | Register a new user account | Public |
| POST | `/auth/login` | Login with email + password | Public |
| POST | `/auth/refresh` | Refresh access token using refresh token | Public |
| POST | `/auth/logout` | Invalidate session and revoke tokens | JWT |
| GET | `/auth/me` | Get current authenticated user profile | JWT |
| POST | `/auth/invites` | Create organization invite token | JWT + Permission |
| POST | `/auth/change-password` | Change password for authenticated user | JWT |

### Multi-Factor Authentication — `POST /auth/mfa/*`

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/auth/mfa/setup` | Generate TOTP secret and QR code | JWT |
| POST | `/auth/mfa/verify` | Verify TOTP code during login | Public (post-login) |
| POST | `/auth/mfa/enable` | Enable MFA after verifying TOTP setup | JWT |
| POST | `/auth/mfa/disable` | Disable MFA (requires TOTP confirmation) | JWT |
| GET | `/auth/mfa/status` | Get MFA enrollment status | JWT |
| POST | `/auth/mfa/setup` | Initialize MFA setup flow | JWT |
| POST | `/auth/mfa/verify-setup` | Confirm TOTP code to complete setup | JWT |
| DELETE | `/auth/mfa` | Remove MFA entirely | JWT |
| POST | `/auth/mfa/recovery-codes/regenerate` | Regenerate backup recovery codes | JWT |

### OAuth 2.0 — `POST /auth/oauth/*`

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/auth/oauth/login` | Initiate OAuth login flow | Public |
| POST | `/auth/oauth/callback` | Handle OAuth provider callback | Public |

### Single Sign-On — `POST /auth/sso/*`

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/auth/sso/login` | Initiate SSO login (SAML/OIDC) | Public |
| POST | `/auth/sso/callback` | Handle SSO provider callback | Public |

### Email Verification — `POST /auth/verify-email/*`

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/auth/verify-email/resend` | Resend verification email | JWT |

### Password Management — `POST /auth/password/*`

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/auth/password/forgot` | Request password reset (email link) | Public |
| POST | `/auth/password/validate-token` | Validate reset token before use | Public |
| POST | `/auth/password/reset` | Reset password using token | Public |
| POST | `/auth/password/change` | Change password (authenticated) | JWT |
| POST | `/auth/password/reminder` | Send password reminder | Public |
| POST | `/auth/password-reset/request` | Alias: request reset via main controller | Public |
| POST | `/auth/password-reset/confirm` | Alias: confirm reset via main controller | Public |
| POST | `/auth/password-reminder/request` | Alias: reminder via main controller | Public |

### Device Management — `GET /auth/devices/*`

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/auth/devices` | List trusted devices | JWT |
| POST | `/auth/devices/:deviceId` | Trust a device | JWT |
| DELETE | `/auth/devices/:deviceId` | Revoke device trust | JWT |

### Session Management — `GET /auth/sessions/*`

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | `/auth/sessions` | List active sessions | JWT |
| DELETE | `/auth/sessions` | Revoke all sessions (logout everywhere) |JWT |
| DELETE | `/auth/sessions/:sessionId` | Revoke a specific session | JWT |

### Admin Management

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/auth/admin/users` | Admin: create or deactivate users | JWT + SuperAdmin |

### Organization Auth

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/auth/organizations/switch` | Switch active organization context | JWT |

---

## Commands and Queries

### Commands (Write Operations)

| Command | Handler | Description |
|---------|---------|-------------|
| `RegisterCommand` | `RegisterHandler` | Create user, hash password (Argon2), send verification email |
| `VerifyEmailCommand` | `VerifyEmailHandler` | Mark email as verified |
| `LogoutCommand` | `LogoutHandler` | Revoke session and add JWT to blocklist |
| `ChangePasswordCommand` | `ChangePasswordHandler` | Verify current password, hash new password |
| `RequestPasswordResetCommand` | `RequestPasswordResetHandler` | Generate reset token, send email |
| `ConfirmPasswordResetCommand` | `ConfirmPasswordResetHandler` | Validate token, hash new password |
| `RequestPasswordReminderCommand` | `RequestPasswordReminderHandler` | Send reminder to inactive account |
| `EnableMFACommand` | `EnableMFAHandler` | Verify TOTP, persist encrypted secret |
| `DisableMFACommand` | `DisableMFAHandler` | Remove TOTP secret after verification |
| `VerifyMFACommand` | `VerifyMFAHandler` | Validate TOTP code or recovery code |
| `OAuthLoginCommand` | `OAuthLoginHandler` | Initiate OAuth flow with provider |
| `OAuthCallbackCommand` | `OAuthCallbackHandler` | Exchange OAuth code for tokens |
| `SSOLoginCommand` | `SSOLoginHandler` | Initiate SSO flow |
| `SSOCallbackCommand` | `SSOCallbackHandler` | Handle SSO assertion |
| `SendVerificationEmailCommand` | `SendVerificationEmailHandler` | Send or resend verification email |

### Queries (Read Operations)

| Query | Handler | Description |
|-------|---------|-------------|
| `SetupMFAQuery` | `SetupMFAHandler` | Generate TOTP provisioning URI and QR code |

---

## Database Schema

### PostgreSQL Migrations (Migration ID Range: `1706*`)

| Migration ID | Name | Description |
|-------------|------|-------------|
| 1706000000001 | CreateAuthTokensTable | JWT refresh tokens and blocklist |
| 1706000000002 | CreateUserSessionsTable | Active session tracking |
| 1706000000003 | CreateKnownDevicesTable | Device fingerprinting and trust |
| 1706000000004 | CreateSecurityLogsTable | Security event audit trail |
| 1706000000005 | AddMfaFailureTracking | MFA failure counters per user |
| 1706000000006 | CreateInviteTokensTable | Organization invitation tokens |

### Entity: Session

```sql
CREATE TABLE "sessions" (
  "id"           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id"      UUID NOT NULL REFERENCES users(id),
  "token_hash"   VARCHAR(255) NOT NULL,
  "ip_address"   VARCHAR(45),
  "user_agent"   TEXT,
  "is_active"    BOOLEAN NOT NULL DEFAULT TRUE,
  "expires_at"   TIMESTAMPTZ NOT NULL,
  "created_at"   TIMESTAMPTZ NOT NULL DEFAULT now(),
  "revoked_at"   TIMESTAMPTZ
);
CREATE INDEX "IDX_sessions_user_id" ON "sessions" ("user_id");
CREATE INDEX "IDX_sessions_token_hash" ON "sessions" ("token_hash");
```

### Entity: Device

```sql
CREATE TABLE "devices" (
  "id"            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id"       UUID NOT NULL REFERENCES users(id),
  "fingerprint"   VARCHAR(255) NOT NULL,
  "name"          VARCHAR(255),
  "ip_address"    VARCHAR(45),
  "is_trusted"    BOOLEAN NOT NULL DEFAULT FALSE,
  "last_seen_at"  TIMESTAMPTZ,
  "created_at"    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "IDX_devices_user_id" ON "devices" ("user_id");
CREATE UNIQUE INDEX "IDX_devices_user_fingerprint" ON "devices" ("user_id", "fingerprint");
```

### Entity: SecurityLog

```sql
CREATE TABLE "security_logs" (
  "id"           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  "user_id"      UUID REFERENCES users(id),
  "event_type"   VARCHAR(50) NOT NULL,
  "ip_address"   VARCHAR(45),
  "user_agent"   TEXT,
  "metadata"     JSONB,
  "created_at"   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX "IDX_security_logs_user_id"    ON "security_logs" ("user_id");
CREATE INDEX "IDX_security_logs_event_type" ON "security_logs" ("event_type");
CREATE INDEX "IDX_security_logs_created_at" ON "security_logs" ("created_at");
```

### Entity: InviteToken

```sql
CREATE TABLE "invite_tokens" (
  "id"              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "token"           VARCHAR(255) NOT NULL,
  "email"           VARCHAR(255),
  "created_by"      UUID NOT NULL,
  "organization_id" UUID,
  "expires_at"      TIMESTAMPTZ NOT NULL,
  "max_uses"        INTEGER NOT NULL DEFAULT 1,
  "used_count"      INTEGER NOT NULL DEFAULT 0,
  "created_at"      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX "IDX_invite_tokens_token"      ON "invite_tokens" ("token");
CREATE INDEX "IDX_invite_tokens_created_by"        ON "invite_tokens" ("created_by");
CREATE INDEX "IDX_invite_tokens_expires_at"        ON "invite_tokens" ("expires_at");
```

---

## Domain Events

Auth publishes domain events via NATS for cross-module coordination:

| Event | Published When | Consumed By |
|-------|---------------|-------------|
| `UserRegisteredEvent` | Registration succeeds | IAM (create profile), Notification (welcome email) |
| `UserLoggedInEvent` | Successful login | Audit (access log), SecurityLog |
| `UserLoggedOutEvent` | Logout | Session (revoke), Cache (blocklist) |
| `PasswordResetRequestedEvent` | Reset requested | Notification (send email) |
| `PasswordChangedEvent` | Password changed | Session (revoke all), Notification (confirm email) |
| `MFAEnabledEvent` | MFA enrolled | Audit, Notification |
| `MFADisabledEvent` | MFA removed | Audit, Notification |
| `SuspiciousActivityDetectedEvent` | Anomaly detected | Notification (security alert) |
| `SessionRevokedEvent` | Session revoked | Cache (remove token) |

---

## Cache Strategy

The auth module uses the platform's dual-layer cache:

- **L1 (In-Memory, 60s TTL)**: Token validation shortcut for hot paths
- **L2 (Redis DB 0, 1800s TTL)**: JWT blocklist and rate-limit counters

### Cache Keys

| Key Pattern | TTL | Purpose |
|-------------|-----|---------|
| `tf:cache:auth:blocklist:{tokenHash}` | Until token expires | Revoked JWT tracking |
| `tf:cache:auth:rate:{ip}:{endpoint}` | 60s sliding window | Rate limit counters |
| `tf:cache:auth:mfa-failures:{userId}` | 300s | MFA failure tracking |
| `tf:cache:auth:reset-attempts:{email}` | 3600s | Password reset throttle |

---

## Error Handling

| Domain Error | HTTP Code | Description |
|-------------|-----------|-------------|
| `InvalidCredentialsError` | 401 | Wrong email or password |
| `AccountLockedError` | 423 | Too many failed attempts |
| `AccountDeactivatedError` | 403 | Account suspended by admin |
| `EmailNotVerifiedError` | 403 | Email verification required |
| `MFARequiredError` | 403 | MFA code required to complete login |
| `InvalidMFACodeError` | 401 | Wrong TOTP code |
| `TokenExpiredError` | 401 | JWT or reset token expired |
| `TokenInvalidError` | 401 | JWT tampered or blocklisted |
| `RateLimitExceededError` | 429 | Too many requests from IP |
| `InvalidInviteError` | 400 | Invite token missing, expired, or exhausted |

### Error Prevention Patterns

- Email enumeration prevention: password reset always returns 200
- Account lockout: 5 failed login attempts → 15-minute lock
- MFA lockout: 3 failed TOTP attempts → require recovery code
- Rate limiting: sliding window per IP per endpoint

---

## Configuration

| Environment Variable | Required | Default | Description |
|---------------------|----------|---------|-------------|
| `JWT_SECRET` | Yes | — | Signing key for access tokens |
| `JWT_REFRESH_SECRET` | Yes | — | Signing key for refresh tokens |
| `JWT_ACCESS_EXPIRY` | No | `15m` | Access token lifespan |
| `JWT_REFRESH_EXPIRY` | No | `7d` | Refresh token lifespan |
| `MFA_ENCRYPTION_KEY` | Yes | — | AES key for TOTP secret encryption |
| `FRONTEND_URL` | Yes | — | Used in email verification links |
| `AUTH_RATE_LIMIT_TTL` | No | `60` | Rate limit window in seconds |
| `AUTH_RATE_LIMIT_MAX` | No | `10` | Max requests per window per IP |
| `AUTH_MAX_LOGIN_ATTEMPTS` | No | `5` | Attempts before account lock |
| `AUTH_LOCKOUT_DURATION` | No | `900` | Lock duration in seconds |

---

## Testing

### Coverage Targets

| Layer | Target |
|-------|--------|
| Application (commands/handlers) | ≥ 95% |
| Services | ≥ 95% |
| Guards | ≥ 90% |
| Presentation (controllers) | ≥ 85% |

### Test Files (48 spec files)

Tests are organized in `__tests__/` and co-located with services:

```
__tests__/
├── account-lockout.property.spec.ts
├── admin-deactivation-authorization.property.spec.ts
├── backup-code-invalidation.property.spec.ts
├── deactivated-account-login-prevention.property.spec.ts
├── deactivation-audit-logging.property.spec.ts
├── deactivation-notification.property.spec.ts
├── deactivation-session-invalidation.property.spec.ts
├── device-fingerprinting.property.spec.ts
├── device-revocation.property.spec.ts
├── dto-validation.spec.ts
├── email-notifications.property.spec.ts
├── email-retry.property.spec.ts
├── email-verification.property.spec.ts
├── invalid-credentials.property.spec.ts
├── ip-blacklist-enforcement.property.spec.ts
├── logout-token-revocation.property.spec.ts
├── mfa-disablement.property.spec.ts
├── mfa-enablement.property.spec.ts
├── mfa-failure-tracking.property.spec.ts
├── mfa-requirement.property.spec.ts
├── ... (24+ additional property specs)
└── rate-limit-guard.spec.ts
```

### Running Tests

```bash
# Run all auth module tests
npx jest "modules/auth" --no-coverage

# Run with coverage
npx jest "modules/auth" --coverage

# Run a specific test file
npx jest "modules/auth/__tests__/account-lockout"
```

### Test Pattern

Auth tests follow property-based testing with `fast-check` for security invariants:

```typescript
import fc from 'fast-check';
import { describe, it, expect } from '@jest/globals';

describe('Account Lockout (Property-Based)', () => {
  it('locks account after N consecutive failures', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }),       // any email
        fc.integer({ min: 1, max: 5 }),    // any attempt count ≤ 5
        (email, attempts) => {
          const result = simulateLoginFailures(email, attempts);
          // account must not be locked until threshold reached
          expect(result.isLocked).toBe(attempts >= MAX_LOGIN_ATTEMPTS);
        },
      ),
    );
  });
});
```

---

## Security

### Authentication Flow

```mermaid
sequenceDiagram
  participant C as Client
  participant AC as AuthController
  participant AS as AuthService
  participant DB as PostgreSQL
  participant RD as Redis

  C->>AC: POST /auth/login {email, password}
  AC->>AS: validateCredentials(email, password)
  AS->>DB: findUser(email)
  DB-->>AS: UserEntity
  AS->>AS: argon2.verify(hash, password)
  alt MFA Enabled
    AS-->>AC: {mfaRequired: true, tempToken}
    C->>AC: POST /auth/mfa/verify {tempToken, code}
    AC->>AS: verifyMFA(tempToken, code)
  end
  AS->>DB: createSession(userId, tokenHash)
  AS->>RD: set rate-limit counter
  AS-->>AC: {accessToken, refreshToken}
  AC-->>C: 200 {accessToken, refreshToken, user}
```

### Token Security

- **Access tokens**: RS256-signed JWT, 15-minute TTL
- **Refresh tokens**: Opaque random bytes, stored as SHA-256 hash in `sessions` table
- **Revocation**: On logout, access token hash added to Redis blocklist; expires with original JWT TTL
- **Rotation**: Each refresh call invalidates old refresh token and issues new pair

### Password Security

- Hashing: **Argon2id** with `memoryCost=65536`, `timeCost=3`, `parallelism=4`
- Never stored in plaintext — not even in logs
- Password strength validation enforced at DTO level (`class-validator`)

### MFA Security

- TOTP secrets encrypted at rest (AES-256-GCM, key from `MFA_ENCRYPTION_KEY`)
- Recovery codes: 10 codes, single-use, stored as Argon2 hashes
- Failed TOTP attempts tracked in Redis with 5-minute sliding window

### Rate Limiting

- Applied per IP per endpoint via `RateLimitGuard`
- Headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`
- Configurable via `AUTH_RATE_LIMIT_TTL` / `AUTH_RATE_LIMIT_MAX` env vars

### Guards

| Guard | Applied To | Purpose |
|-------|-----------|---------|
| `JwtAuthGuard` | All protected routes | Validates JWT signature and blocklist |
| `PermissionsGuard` | Admin routes | Checks RBAC permissions claim |
| `RateLimitGuard` | Auth endpoints | IP-based rate limiting |
| `SuperAdminGuard` | Tier-1 admin routes | Ensures Tier 1 RBAC |

### Decorators

| Decorator | Usage | Description |
|-----------|-------|-------------|
| `@CurrentUser()` | Controller params | Inject authenticated user from JWT |
| `@RequirePermissions(...)` | Controller methods | Declare required permissions |
| `@SkipJwt()` | Controller methods | Mark endpoint as public |

---

## Module Dependencies

```mermaid
graph LR
  AuthModule --> IAMModule
  AuthModule --> AuditModule
  AuthModule --> CacheModule
  AuthModule --> SsoModule
  AuthModule --> ApiKeysModule
  AuthModule --> NotificationModule
  AuthModule --> CqrsModule
  AuthModule --> PassportModule
  AuthModule --> JwtModule
  AuthModule --> TypeOrmModule
```

### Dependency Rules

- **IAMModule**: User entities, role/permission entities
- **AuditModule**: Security event persistence
- **CacheModule**: Redis for JWT blocklist and rate limiting
- **SsoModule**: OAuth and SAML strategy implementations
- **NotificationModule**: Email delivery for verification and password reset
- **ApiKeysModule**: API key validation bypass for machine clients

---

## Integration Checklist

Before connecting a new client:

- [ ] `JWT_SECRET` and `JWT_REFRESH_SECRET` set in environment
- [ ] `MFA_ENCRYPTION_KEY` set and backed up securely
- [ ] `FRONTEND_URL` set to the correct UI origin for email links
- [ ] Redis available (required for JWT blocklist and rate limiting)
- [ ] SMTP credentials configured in NotificationModule
- [ ] Auth migrations run: `pnpm db:migrate:postgres` (range `1706*`)
- [ ] Seed data loaded: `pnpm db:seed` (creates default RBAC accounts)
- [ ] Rate limiting tuned for your traffic profile

---

## Monitoring and Observability

Security events are persisted to `security_logs` with structured JSONB metadata:

```typescript
// Event types logged
type SecurityEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILURE'
  | 'LOGOUT'
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_CHANGED'
  | 'MFA_ENABLED'
  | 'MFA_DISABLED'
  | 'MFA_FAILURE'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_UNLOCKED'
  | 'DEVICE_TRUSTED'
  | 'DEVICE_REVOKED'
  | 'SESSION_REVOKED'
  | 'SUSPICIOUS_ACTIVITY'
  | 'INVITE_CREATED'
  | 'INVITE_USED';
```

Security logs are queryable via the Audit module API at `/api/v2/audit/security-logs`.
