# SSO Module

The Single Sign-On (SSO) module provides OAuth2/OIDC and SAML-based authentication for the TelemetryFlow platform. It allows organizations to configure external identity providers (Google, GitHub, Microsoft, Okta, Auth0, SAML, etc.) so their users can authenticate without managing platform-specific credentials.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Domain Model](#domain-model)
4. [SSO Flow](#sso-flow)
5. [DDD Layer Structure](#ddd-layer-structure)
6. [API Endpoints](#api-endpoints)
7. [Configuration](#configuration)
8. [Environment Variables](#environment-variables)
9. [OAuth Provider Support](#oauth-provider-support)
10. [Auth0 Setup](#auth0-setup)
11. [SAML Provider Support](#saml-provider-support)
12. [Identity Linking](#identity-linking)
13. [Security Considerations](#security-considerations)
14. [Testing](#testing)
15. [Error Reference](#error-reference)
16. [Examples](#examples)

---

## Overview

The SSO module supports:

- **OAuth2/OIDC**: Google, GitHub, Microsoft, Facebook, LinkedIn, Okta, Auth0, and any custom OIDC provider
- **SAML 2.0**: Enterprise SAML identity providers
- **Provider Management**: Per-organization provider registration and configuration
- **Identity Linking**: Mapping external provider identities to platform users
- **Auto User Provisioning**: Optional JIT (just-in-time) user creation on first SSO login
- **Multi-Tenancy**: Each organization manages its own SSO provider configurations

---

## Architecture

```mermaid
graph TB
    subgraph Presentation
        CTL[SsoController<br/>/api/v2/sso]
    end

    subgraph Application
        direction TB
        CMD1[LinkSSOIdentityCommand]
        CMD2[UnlinkSSOIdentityCommand]
        QRY1[GetSSOIdentityQuery]
        QRY2[ListSSOIdentitiesQuery]
        H1[LinkSSOIdentityHandler]
        H2[UnlinkSSOIdentityHandler]
        H3[GetSSOIdentityHandler]
        H4[ListSSOIdentitiesHandler]
    end

    subgraph Domain
        direction TB
        AGG[SSOIdentity<br/>AggregateRoot]
        VO[SSOProviderId<br/>ValueObject]
        EVT[SSOUserLinkedEvent]
        REPO_IFACE[ISSOIdentityRepository<br/>interface]
    end

    subgraph Infrastructure
        direction TB
        SVC[SsoService<br/>legacy orchestrator]
        ENT1[SsoConnectionEntity<br/>TypeORM]
        ENT2[SsoProviderEntity<br/>TypeORM]
        PROV[OAuth2ProviderFactory]
        MIG[Migrations<br/>1709000000001]
    end

    subgraph External
        GOOG[Google OAuth2]
        GH[GitHub OAuth2]
        MS[Microsoft OAuth2]
        SAML[SAML IdP]
        OKTA[Okta / Auth0]
    end

    CTL --> CMD1
    CTL --> CMD2
    CTL --> QRY1
    CTL --> QRY2
    CMD1 --> H1
    CMD2 --> H2
    QRY1 --> H3
    QRY2 --> H4
    H1 --> AGG
    H1 --> REPO_IFACE
    H2 --> REPO_IFACE
    H3 --> REPO_IFACE
    H4 --> REPO_IFACE
    AGG --> VO
    AGG --> EVT
    REPO_IFACE -.->|implemented by| SVC
    SVC --> ENT1
    SVC --> ENT2
    SVC --> PROV
    PROV --> GOOG
    PROV --> GH
    PROV --> MS
    PROV --> SAML
    PROV --> OKTA
```

---

## Domain Model

```mermaid
classDiagram
    class SSOIdentity {
        -id: string
        -userId: string
        -provider: SSOProviderId
        -externalId: string
        -email: string
        -displayName: string | null
        -createdAt: Date
        -updatedAt: Date
        +create(params) SSOIdentity$
        +reconstitute(params) SSOIdentity$
        +id: string
        +userId: string
        +provider: SSOProviderId
        +externalId: string
        +email: string
        +displayName: string | null
    }

    class SSOProviderId {
        -value: string
        +create(value) SSOProviderId$
        +reconstitute(value) SSOProviderId$
        +value: string
        +equals(other) boolean
        +toString() string
    }

    class SSOUserLinkedEvent {
        +identityId: string
        +userId: string
        +provider: string
        +externalId: string
        +occurredAt: Date
    }

    class ISSOIdentityRepository {
        <<interface>>
        +findByUserId(userId) Promise~SSOIdentity[]~
        +findByProviderAndExternalId(provider, externalId) Promise~SSOIdentity | null~
        +save(identity) Promise~void~
        +delete(id) Promise~void~
    }

    SSOIdentity --> SSOProviderId : has
    SSOIdentity ..> SSOUserLinkedEvent : emits on create
    ISSOIdentityRepository ..> SSOIdentity : manages
```

### Aggregate Invariants

- `SSOIdentity` is uniquely identified by `(provider, externalId)` — no two identities may share both.
- Each identity belongs to exactly one platform user (`userId`).
- `SSOProviderId` normalises the provider name to lowercase and trims whitespace.
- Domain events (`SSOUserLinkedEvent`) are emitted only on `create()` — `reconstitute()` is event-free.

---

## SSO Flow

### OAuth2 Authorisation Code Flow

```mermaid
sequenceDiagram
    participant Browser
    participant TFO as TelemetryFlow API
    participant IdP as OAuth2 Provider (e.g. Google)

    Browser->>TFO: GET /api/v2/sso/initiate?providerId=<id>
    TFO->>TFO: Generate state nonce, store pendingAuth
    TFO-->>Browser: { authUrl, state }

    Browser->>IdP: Redirect to authUrl (with state)
    IdP->>Browser: User authenticates
    IdP->>Browser: Redirect to callbackUrl?code=...&state=...

    Browser->>TFO: GET /api/v2/sso/callback/:providerName?code=...&state=...
    TFO->>TFO: Validate state nonce
    TFO->>IdP: Exchange code for tokens (POST /token)
    IdP-->>TFO: { access_token, id_token, refresh_token }
    TFO->>IdP: Fetch user profile (GET /userinfo)
    IdP-->>TFO: { sub, email, name, ... }
    TFO->>TFO: Find or create SSOConnection
    TFO->>TFO: Find or create platform User
    TFO->>TFO: Issue JWT
    TFO-->>Browser: { access_token, user }
```

### SAML Flow

```mermaid
sequenceDiagram
    participant Browser
    participant TFO as TelemetryFlow API (SP)
    participant IdP as SAML Identity Provider

    Browser->>TFO: GET /api/v2/sso/initiate?providerId=<id>
    TFO->>TFO: Build SAML AuthnRequest
    TFO-->>Browser: { authUrl } (HTTP-Redirect binding)

    Browser->>IdP: GET authUrl (SAMLRequest)
    IdP->>Browser: User authenticates
    IdP->>Browser: POST /api/v2/sso/callback/:providerName (SAMLResponse)

    Browser->>TFO: POST with SAMLResponse
    TFO->>TFO: Validate SAML Response signature
    TFO->>TFO: Extract NameID and attributes
    TFO->>TFO: Find or create SSOConnection
    TFO->>TFO: Find or create platform User
    TFO->>TFO: Issue JWT
    TFO-->>Browser: { access_token, user }
```

---

## DDD Layer Structure

```
sso/
├── domain/                          # Business logic — no framework dependencies
│   ├── aggregates/
│   │   └── SSOIdentity.ts           # Aggregate root — identity linking
│   ├── value-objects/
│   │   └── SSOProviderId.ts         # Normalised provider name
│   ├── repositories/
│   │   └── ISSOIdentityRepository.ts  # Repository contract
│   ├── events/
│   │   └── SSOUserLinked.event.ts   # Domain event emitted on link
│   └── index.ts                     # Barrel export
│
├── application/                     # Use cases (CQRS)
│   ├── commands/
│   │   ├── LinkSSOIdentity.command.ts
│   │   └── UnlinkSSOIdentity.command.ts
│   ├── queries/
│   │   ├── GetSSOIdentity.query.ts
│   │   └── ListSSOIdentities.query.ts
│   ├── handlers/
│   │   ├── LinkSSOIdentity.handler.ts
│   │   ├── UnlinkSSOIdentity.handler.ts
│   │   ├── GetSSOIdentity.handler.ts
│   │   └── ListSSOIdentities.handler.ts
│   ├── dto/
│   │   └── LinkSSOIdentity.dto.ts
│   └── index.ts                     # Barrel export
│
├── infrastructure/                  # Technical implementation
│   ├── entities/
│   │   ├── SsoConnection.entity.ts  # TypeORM — sso_connections table
│   │   ├── SsoProvider.entity.ts    # TypeORM — sso_providers table
│   │   └── index.ts
│   ├── persistence/
│   │   ├── migrations/
│   │   │   ├── 1709000000001-CreateSsoTables.ts
│   │   │   └── index.ts             # SsoMigrations named export
│   │   └── index.ts
│   └── index.ts
│
├── presentation/                    # HTTP layer
│   (handled by sso.controller.ts at module root)
│
├── __tests__/                       # Spec files
│   ├── SSOIdentity.spec.ts
│   ├── SSOIdentityRepository.spec.ts
│   ├── LinkSSOIdentityHandler.spec.ts
│   ├── GetSSOIdentityHandler.spec.ts
│   ├── SSOModule.spec.ts
│   ├── oauth2.provider.spec.ts
│   ├── sso.controller.spec.ts
│   └── sso.service.spec.ts
│
├── dto/                             # Legacy presentation DTOs
├── interfaces/                      # Provider interfaces
├── providers/                       # OAuth2 provider factory
├── sso.controller.ts
├── sso.module.ts
├── sso.service.ts
└── index.ts
```

---

## API Endpoints

All endpoints are under the global prefix `/api/v2/`.

| Method   | Path                          | Description                                 | Auth Required |
| -------- | ----------------------------- | ------------------------------------------- | ------------- |
| `GET`    | `/sso/providers`              | List all SSO providers for the organisation | Yes           |
| `POST`   | `/sso/providers`              | Create a new SSO provider configuration     | Yes (Admin)   |
| `GET`    | `/sso/providers/:id`          | Get a specific provider                     | Yes           |
| `PATCH`  | `/sso/providers/:id`          | Update provider configuration               | Yes (Admin)   |
| `DELETE` | `/sso/providers/:id`          | Delete a provider                           | Yes (Admin)   |
| `GET`    | `/sso/initiate`               | Initiate an SSO auth flow                   | No            |
| `GET`    | `/sso/callback/:providerName` | Handle OAuth2 callback                      | No            |
| `POST`   | `/sso/callback/:providerName` | Handle SAML POST callback                   | No            |
| `GET`    | `/sso/connections`            | List the current user's SSO connections     | Yes           |
| `DELETE` | `/sso/connections/:id`        | Unlink an SSO identity                      | Yes           |

### Request / Response Examples

#### Create Provider

```http
POST /api/v2/sso/providers
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Google Workspace",
  "providerType": "oauth2",
  "providerName": "google",
  "clientId": "123456789.apps.googleusercontent.com",
  "clientSecret": "GOCSPX-...",
  "scopes": ["openid", "email", "profile"],
  "callbackUrl": "https://platform.example.com/api/v2/sso/callback/google",
  "allowedDomains": ["example.com"],
  "autoCreateUsers": true
}
```

#### Initiate SSO

```http
GET /api/v2/sso/initiate?providerId=<uuid>&redirectUrl=https://app.example.com/dashboard

HTTP/1.1 200 OK
{
  "authUrl": "https://accounts.google.com/o/oauth2/v2/auth?...",
  "state": "abc123-nonce"
}
```

#### List Connections

```http
GET /api/v2/sso/connections
Authorization: Bearer <token>

HTTP/1.1 200 OK
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "providerType": "oauth2",
    "providerName": "google",
    "email": "user@example.com",
    "displayName": "Jane Doe",
    "lastLoginAt": "2026-06-30T10:00:00.000Z",
    "createdAt": "2026-01-01T00:00:00.000Z"
  }
]
```

---

## Configuration

### Module Registration

The `SsoModule` is registered in `app.module.ts`:

```typescript
import { SsoModule } from "./modules/sso";

@Module({
  imports: [
    // ...
    SsoModule,
    // ...
  ],
})
export class AppModule {}
```

### CQRS Handler Registration

To wire the new DDD handlers into the module, add them to `SsoModule.providers`:

```typescript
import {
  LinkSSOIdentityHandler,
  UnlinkSSOIdentityHandler,
  GetSSOIdentityHandler,
  ListSSOIdentitiesHandler,
} from "./application";

@Module({
  providers: [
    SsoService,
    OAuth2ProviderFactory,
    // DDD CQRS handlers
    LinkSSOIdentityHandler,
    UnlinkSSOIdentityHandler,
    GetSSOIdentityHandler,
    ListSSOIdentitiesHandler,
    // Repository token
    {
      provide: "ISSOIdentityRepository",
      useClass: SsoService, // SsoService acts as the repository adapter
    },
  ],
})
export class SsoModule {}
```

---

## Environment Variables

| Variable                  | Required    | Default          | Description                                                        |
| ------------------------- | ----------- | ---------------- | ------------------------------------------------------------------ |
| `JWT_SECRET`              | Yes         | `default-secret` | JWT signing secret                                                 |
| `JWT_EXPIRES_IN`          | No          | `24h`            | JWT token expiry                                                   |
| `GOOGLE_CLIENT_ID`        | Conditional | —                | Google OAuth2 client ID                                            |
| `GOOGLE_CLIENT_SECRET`    | Conditional | —                | Google OAuth2 client secret                                        |
| `GITHUB_CLIENT_ID`        | Conditional | —                | GitHub OAuth2 client ID                                            |
| `GITHUB_CLIENT_SECRET`    | Conditional | —                | GitHub OAuth2 client secret                                        |
| `MICROSOFT_CLIENT_ID`     | Conditional | —                | Microsoft OAuth2 client ID                                         |
| `MICROSOFT_CLIENT_SECRET` | Conditional | —                | Microsoft OAuth2 client secret                                     |
| `AUTH0_DOMAIN`            | Conditional | —                | Auth0 tenant domain (e.g. `your-tenant.us.auth0.com`)              |
| `AUTH0_CLIENT_ID`         | Conditional | —                | Auth0 application client ID                                        |
| `AUTH0_CLIENT_SECRET`     | Conditional | —                | Auth0 application client secret                                    |
| `AUTH0_AUDIENCE`          | Conditional | —                | Auth0 API audience identifier (e.g. `https://api.example.com`)     |
| `TELEMETRYFLOW_SSO_AUTH0` | No          | `false`          | Set to `true` to enable the Auth0 SSO provider                     |
| `SSO_CALLBACK_BASE_URL`   | Yes         | —                | Base URL for OAuth2 callback (e.g. `https://platform.example.com`) |
| `SSO_STATE_TTL_SECONDS`   | No          | `600`            | Time-to-live for pending auth state (seconds)                      |

---

## OAuth Provider Support

### Google

```json
{
  "providerType": "oauth2",
  "providerName": "google",
  "authorizationUrl": "https://accounts.google.com/o/oauth2/v2/auth",
  "tokenUrl": "https://oauth2.googleapis.com/token",
  "userInfoUrl": "https://openidconnect.googleapis.com/v1/userinfo",
  "scopes": ["openid", "email", "profile"]
}
```

### GitHub

```json
{
  "providerType": "oauth2",
  "providerName": "github",
  "authorizationUrl": "https://github.com/login/oauth/authorize",
  "tokenUrl": "https://github.com/login/oauth/access_token",
  "userInfoUrl": "https://api.github.com/user",
  "scopes": ["read:user", "user:email"]
}
```

### Microsoft Azure AD

```json
{
  "providerType": "oauth2",
  "providerName": "microsoft",
  "authorizationUrl": "https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize",
  "tokenUrl": "https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token",
  "userInfoUrl": "https://graph.microsoft.com/oidc/userinfo",
  "scopes": ["openid", "email", "profile"]
}
```

### Okta

```json
{
  "providerType": "oauth2",
  "providerName": "okta",
  "authorizationUrl": "https://{domain}.okta.com/oauth2/default/v1/authorize",
  "tokenUrl": "https://{domain}.okta.com/oauth2/default/v1/token",
  "userInfoUrl": "https://{domain}.okta.com/oauth2/default/v1/userinfo",
  "scopes": ["openid", "email", "profile"]
}
```

### Auth0

```json
{
  "providerType": "oauth2",
  "providerName": "auth0",
  "authorizationUrl": "https://{your-tenant}.auth0.com/authorize",
  "tokenUrl": "https://{your-tenant}.auth0.com/oauth/token",
  "userInfoUrl": "https://{your-tenant}.auth0.com/userinfo",
  "scopes": ["openid", "email", "profile", "offline_access"]
}
```

See [Auth0 Setup](#auth0-setup) below for the full configuration walkthrough.

---

## Auth0 Setup

### 1. Create an Auth0 Account and Application

1. Sign up or log in at [auth0.com](https://auth0.com).
2. In the Auth0 dashboard, go to **Applications → Applications → Create Application**.
3. Choose **Regular Web Application** as the application type and click **Create**.
4. Note the **Domain**, **Client ID**, and **Client Secret** from the **Settings** tab — these map to the env vars below.

### 2. Required Environment Variables

| Variable              | Where to find it                               | Example value              |
| --------------------- | ---------------------------------------------- | -------------------------- |
| `AUTH0_DOMAIN`        | Application Settings → Domain                  | `your-tenant.us.auth0.com` |
| `AUTH0_CLIENT_ID`     | Application Settings → Client ID               | `abc123...`                |
| `AUTH0_CLIENT_SECRET` | Application Settings → Client Secret           | `xyz789...`                |
| `AUTH0_AUDIENCE`      | APIs → Your API → API Audience (or create one) | `https://api.example.com`  |

Add these to your `.env` file:

```dotenv
AUTH0_DOMAIN=your-tenant.us.auth0.com
AUTH0_CLIENT_ID=abc123...
AUTH0_CLIENT_SECRET=xyz789...
AUTH0_AUDIENCE=https://api.example.com
TELEMETRYFLOW_SSO_AUTH0=true
```

### 3. Configure Allowed Callback URLs in Auth0

In the Auth0 dashboard, under **Application Settings → Application URIs**, add the TelemetryFlow callback URL to the **Allowed Callback URLs** field:

```
https://platform.example.com/api/v2/sso/callback/auth0
```

The callback endpoint is a `POST` handler that processes the Auth0 authorisation code:

```
POST /api/v2/sso/callback/auth0
```

Also add your platform origin to **Allowed Logout URLs** and **Allowed Web Origins** to prevent CORS and post-logout redirect errors.

### 4. Required Scopes

Auth0 must be configured to return the following scopes:

| Scope            | Purpose                                     |
| ---------------- | ------------------------------------------- |
| `openid`         | Required for OIDC; enables `id_token`       |
| `email`          | User email address                          |
| `profile`        | Display name, picture, and other claims     |
| `offline_access` | Issues a `refresh_token` for silent renewal |

In Auth0, these scopes are enabled by default for most connections. Verify them under **APIs → Your API → Permissions** and ensure the application has them granted under **APIs → Authorized**.

### 5. Enable the Auth0 Provider

Set the following variable to activate the Auth0 SSO flow on the platform:

```dotenv
TELEMETRYFLOW_SSO_AUTH0=true
```

Restart the backend after updating `.env`. The platform validates this flag at startup and registers the Auth0 OAuth2 strategy only when it is `true`.

### 6. Create the Provider Record via the API

After the backend is running, register the Auth0 provider for your organisation by calling:

```http
POST /api/v2/sso/providers
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "name": "Auth0",
  "providerType": "oauth2",
  "providerName": "auth0",
  "clientId": "abc123...",
  "clientSecret": "xyz789...",
  "authorizationUrl": "https://your-tenant.us.auth0.com/authorize",
  "tokenUrl": "https://your-tenant.us.auth0.com/oauth/token",
  "userInfoUrl": "https://your-tenant.us.auth0.com/userinfo",
  "scopes": ["openid", "email", "profile", "offline_access"],
  "callbackUrl": "https://platform.example.com/api/v2/sso/callback/auth0",
  "allowedDomains": ["example.com"],
  "autoCreateUsers": true,
  "metadata": {
    "audience": "https://api.example.com"
  }
}
```

#### Audience Field Explanation

Auth0 uses the concept of an **Audience** (`aud`) to identify the API that access tokens are intended for. When an audience is supplied in the authorisation request, Auth0 issues a JWT access token (instead of an opaque token) scoped to that API.

The `metadata.audience` field in the provider payload is forwarded as the `audience` parameter when the platform initiates the Auth0 authorisation code flow. It must match the **API Audience** configured in your Auth0 dashboard under **Applications → APIs**.

If you do not need a custom API audience (e.g., you only need the `id_token` for user identity), omit `metadata.audience` and Auth0 will issue a default opaque access token.

---

## SAML Provider Support

### Required Fields

| Field         | Description                          | Example                                                 |
| ------------- | ------------------------------------ | ------------------------------------------------------- |
| `entityId`    | SP entity ID / audience URI          | `https://platform.example.com`                          |
| `ssoUrl`      | IdP SSO endpoint                     | `https://idp.example.com/sso/saml`                      |
| `certificate` | IdP X.509 signing certificate (PEM)  | `-----BEGIN CERTIFICATE-----...`                        |
| `callbackUrl` | ACS (Assertion Consumer Service) URL | `https://platform.example.com/api/v2/sso/callback/saml` |

### Attribute Mapping

```json
{
  "attributeMapping": {
    "email": "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress",
    "firstName": "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname",
    "lastName": "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname",
    "groups": "http://schemas.microsoft.com/ws/2008/06/identity/claims/groups"
  }
}
```

---

## Identity Linking

The `SSOIdentity` aggregate represents the link between an external provider identity and a platform user.

### Linking Process

1. User completes OAuth2/SAML flow successfully.
2. `SsoService` resolves the provider profile (`externalId`, `email`, `displayName`).
3. `LinkSSOIdentityCommand` is dispatched with the resolved profile.
4. `LinkSSOIdentityHandler` checks for duplicate `(provider, externalId)` pairs.
5. `SSOIdentity.create()` emits a `SSOUserLinkedEvent`.
6. The identity is persisted via `ISSOIdentityRepository`.

### Unlinking Process

1. Authenticated user calls `DELETE /api/v2/sso/connections/:id`.
2. `UnlinkSSOIdentityCommand` is dispatched.
3. `UnlinkSSOIdentityHandler` verifies ownership (`userId` match).
4. The identity record is deleted from the repository.

### Auto User Provisioning

When `autoCreateUsers: true` is set on the provider:

1. If no platform user exists with the given email, a new user is created.
2. The user is assigned the `defaultRoleId` configured on the provider.
3. `allowedDomains` is checked — if set, only emails matching the listed domains are provisioned.

---

## Security Considerations

### State Nonce Validation

All OAuth2 flows use a cryptographically random `state` nonce generated with `crypto.randomBytes(32)`. The nonce is stored server-side in `pendingAuths` (in-memory map with TTL) and validated on callback. CSRF attacks via forged callbacks are blocked by this mechanism.

### Token Storage

Access tokens and refresh tokens returned by providers are stored encrypted at rest in the `sso_connections.access_token` and `sso_connections.refresh_token` columns. Tokens are never logged.

### Domain Restrictions

The `allowedDomains` field on `SsoProviderEntity` restricts which email domains can authenticate. When non-empty, users from unlisted domains are rejected even if the OAuth2 flow succeeds.

### SAML Signature Verification

All SAML responses are signature-verified against the IdP certificate before processing. Unsigned responses are rejected.

### No Auth on Callback Routes

OAuth2 and SAML callback routes (`/sso/callback/:providerName`) intentionally have no authentication guards — the IdP redirects unauthenticated browsers to these routes. CSRF protection is handled by the state nonce instead.

---

## Testing

### Running Tests

```bash
# All SSO tests
pnpm test -- --testPathPattern=sso

# Domain unit tests only
pnpm test -- --testPathPattern=sso/__tests__/SSOIdentity

# Coverage report
pnpm test:cov -- --testPathPattern=sso
```

### Coverage Targets

| Layer                | Target |
| -------------------- | ------ |
| Domain               | 95%    |
| Application handlers | 90%    |
| Infrastructure       | 85%    |
| Presentation         | 85%    |

### Test Structure

```
__tests__/
├── SSOIdentity.spec.ts            # Domain aggregate unit tests
├── SSOIdentityRepository.spec.ts  # Repository contract tests
├── LinkSSOIdentityHandler.spec.ts # Command handler tests
├── GetSSOIdentityHandler.spec.ts  # Query handler tests
├── SSOModule.spec.ts              # Module wiring / integration tests
├── oauth2.provider.spec.ts        # OAuth2 provider factory tests
├── sso.controller.spec.ts         # Controller tests
└── sso.service.spec.ts            # Service tests
```

### Mock Repository Pattern

```typescript
const mockRepo: jest.Mocked<ISSOIdentityRepository> = {
  findByUserId: jest.fn(),
  findByProviderAndExternalId: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
};
```

---

## Error Reference

| Error                   | HTTP Status | Cause                                                              |
| ----------------------- | ----------- | ------------------------------------------------------------------ |
| `ConflictException`     | 409         | SSO identity already linked for that `(provider, externalId)` pair |
| `NotFoundException`     | 404         | SSO identity not found                                             |
| `ForbiddenException`    | 403         | User does not own the identity they are trying to unlink           |
| `BadRequestException`   | 400         | Invalid state nonce on callback / malformed SAML response          |
| `UnauthorizedException` | 401         | OAuth2 token exchange failed or IdP rejected the credentials       |
| `NotFoundException`     | 404         | SSO provider not found or not enabled for the organisation         |

---

## Examples

### Dispatch Link Command in a Service

```typescript
import { CommandBus } from "@nestjs/cqrs";
import { LinkSSOIdentityCommand } from "./application";

@Injectable()
export class SsoOrchestrator {
  constructor(private readonly commandBus: CommandBus) {}

  async linkIdentity(
    userId: string,
    provider: string,
    profile: { id: string; email: string; displayName?: string },
  ) {
    return this.commandBus.execute(
      new LinkSSOIdentityCommand(
        userId,
        provider,
        profile.id,
        profile.email,
        profile.displayName,
      ),
    );
  }
}
```

### Query Existing Identities

```typescript
import { QueryBus } from "@nestjs/cqrs";
import { ListSSOIdentitiesQuery } from "./application";

@Injectable()
export class SsoOrchestrator {
  constructor(private readonly queryBus: QueryBus) {}

  async getIdentitiesForUser(userId: string) {
    return this.queryBus.execute(new ListSSOIdentitiesQuery(userId));
  }
}
```

### Reconstitute from Persistence

```typescript
import { SSOIdentity } from "./domain";

// In a repository implementation, map from TypeORM entity to domain aggregate
function toAggregate(entity: SsoConnectionEntity): SSOIdentity {
  return SSOIdentity.reconstitute({
    id: entity.id,
    userId: entity.userId,
    provider: entity.providerName,
    externalId: entity.externalId,
    email: entity.email,
    displayName: entity.displayName,
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  });
}
```

### SSOProviderId Usage

```typescript
import { SSOProviderId } from "./domain";

// Create and validate
const pid = SSOProviderId.create("  Google  "); // normalised to 'google'
pid.value; // 'google'
pid.equals(SSOProviderId.create("google")); // true

// Reconstitute from stored value (skips normalisation)
const stored = SSOProviderId.reconstitute("google");
```

---

## Migration Reference

Migration ID range: `1709*` (SSO/Auth)

| Migration                      | Timestamp       | Description                                                       |
| ------------------------------ | --------------- | ----------------------------------------------------------------- |
| `CreateSsoTables1709000000001` | `1709000000001` | Creates `sso_providers` and `sso_connections` tables with indexes |

### sso_providers Table

| Column              | Type           | Description                              |
| ------------------- | -------------- | ---------------------------------------- |
| `id`                | `uuid` PK      | Provider UUID                            |
| `organization_id`   | `uuid`         | Owning organisation                      |
| `name`              | `varchar(255)` | Human-readable provider name             |
| `provider_type`     | `varchar(50)`  | `oauth2` or `saml`                       |
| `provider_name`     | `varchar(50)`  | Normalised provider key (e.g. `google`)  |
| `enabled`           | `boolean`      | Whether this provider is active          |
| `client_id`         | `varchar(255)` | OAuth2 client ID                         |
| `client_secret`     | `text`         | OAuth2 client secret (encrypted at rest) |
| `authorization_url` | `text`         | OAuth2 authorisation endpoint            |
| `token_url`         | `text`         | OAuth2 token endpoint                    |
| `user_info_url`     | `text`         | OAuth2 userinfo endpoint                 |
| `scopes`            | `jsonb`        | Requested OAuth2 scopes                  |
| `entity_id`         | `text`         | SAML entity ID                           |
| `sso_url`           | `text`         | SAML SSO endpoint                        |
| `slo_url`           | `text`         | SAML SLO endpoint                        |
| `certificate`       | `text`         | SAML IdP certificate                     |
| `callback_url`      | `text`         | Redirect / ACS URL                       |
| `allowed_domains`   | `jsonb`        | Allowlisted email domains                |
| `auto_create_users` | `boolean`      | JIT user provisioning                    |
| `default_role_id`   | `uuid`         | Role assigned to JIT-provisioned users   |
| `attribute_mapping` | `jsonb`        | SAML attribute-to-profile mapping        |
| `metadata`          | `jsonb`        | Arbitrary provider metadata              |
| `created_at`        | `timestamptz`  | Record creation time                     |
| `updated_at`        | `timestamptz`  | Last update time                         |

### sso_connections Table

| Column             | Type           | Description                   |
| ------------------ | -------------- | ----------------------------- |
| `id`               | `uuid` PK      | Connection UUID               |
| `user_id`          | `uuid`         | Platform user UUID            |
| `provider_id`      | `uuid`         | FK → sso_providers.id         |
| `provider_type`    | `varchar(50)`  | Provider type snapshot        |
| `provider_name`    | `varchar(50)`  | Provider name snapshot        |
| `external_id`      | `varchar(255)` | User's ID at the provider     |
| `email`            | `varchar(255)` | Email from provider profile   |
| `display_name`     | `varchar(255)` | Display name from provider    |
| `access_token`     | `text`         | Provider access token         |
| `refresh_token`    | `text`         | Provider refresh token        |
| `token_expires_at` | `timestamptz`  | Token expiry                  |
| `last_login_at`    | `timestamptz`  | Last successful SSO login     |
| `metadata`         | `jsonb`        | Raw provider profile snapshot |
| `created_at`       | `timestamptz`  | Record creation time          |
| `updated_at`       | `timestamptz`  | Last update time              |

Unique indexes:

- `(user_id, provider_id)` — one connection per user per provider
- `(external_id, provider_id)` — unique provider identity

---

## Related Modules

- **IAM Module** (`modules/iam`): Platform users and roles that SSO identities are linked to.
- **Auth Module** (`modules/auth`): JWT issuance after successful SSO authentication.
- **Audit Module** (`modules/audit`): SSO login events are recorded for compliance.
- **Notification Module** (`modules/notification`): Sends welcome emails to JIT-provisioned users.
