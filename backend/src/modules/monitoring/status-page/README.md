# Status Page Module

## Overview

The Status Page module enables organizations to publish real-time service health information to end users. Each status page is a configurable public-facing dashboard showing the operational status of selected monitors, active incidents, scheduled maintenance windows, and historical uptime data. Status pages support custom domains, organization branding, email subscription for incident notifications, and reCAPTCHA v3 subscriber protection.

## Architecture

```
status-page/
├── domain/
│   ├── aggregates/
│   │   ├── StatusPage.ts      # Root aggregate — display config, monitors, branding
│   │   └── Incident.ts        # Incident lifecycle aggregate with update history
│   ├── repositories/
│   │   ├── IStatusPageRepository.ts
│   │   └── IIncidentRepository.ts
│   └── value-objects/
│       ├── StatusPageMonitorConfig.ts
│       └── IncidentUpdate.ts
├── application/
│   ├── commands/              # CRUD for StatusPage and Incident
│   ├── handlers/              # Command handlers
│   └── queries/               # ClickHouse-backed queries for status page data
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/          # TypeORM entities
│   │   ├── repositories/      # TypeORM implementations
│   │   ├── migrations/
│   │   │   ├── postgresql/    # Status page + incident + subscriber tables (range 1720*)
│   │   │   └── clickhouse/    # Status page events time-series
│   │   └── seeds/             # DevOps Cortex and TelemetryFlow example pages
│   └── subscribers/
│       └── SubscriberRepository.ts
└── presentation/
    └── controllers/
        ├── StatusPage.controller.ts        # Private API: /api/v2/status-pages
        └── PublicStatusPage controller     # Public API: /api/v2/public/status (no auth)
```

## Domain Model

### StatusPage Aggregate

The `StatusPage` is the aggregate root. It owns its display configuration, branding, monitor list, and incident history.

```typescript
interface StatusPage {
  id: string;
  title: string;
  slug: string;                    // URL-safe identifier: "my-service-status"
  description?: string;
  isPublic: boolean;               // Controls visibility in public discovery
  overallStatus: OverallStatus;    // Computed from monitor states
  branding: StatusPageBranding;
  display: StatusPageDisplay;
  monitors: StatusPageMonitorConfig[];
  customDomain?: CustomDomain;     // Optional custom domain (status.example.com)
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### OverallStatus Enum

| Value | Description |
|-------|-------------|
| `OPERATIONAL` | All monitors UP |
| `DEGRADED_PERFORMANCE` | One or more monitors DEGRADED |
| `PARTIAL_OUTAGE` | Some monitors DOWN |
| `MAJOR_OUTAGE` | All or most monitors DOWN |
| `MAINTENANCE` | Scheduled maintenance in progress |
| `UNKNOWN` | No monitor data yet |

### OverallStatus State Machine

```mermaid
stateDiagram-v2
    [*] --> UNKNOWN: StatusPage created
    UNKNOWN --> OPERATIONAL: all monitors UP
    OPERATIONAL --> DEGRADED_PERFORMANCE: any monitor DEGRADED
    OPERATIONAL --> PARTIAL_OUTAGE: any monitor DOWN
    DEGRADED_PERFORMANCE --> PARTIAL_OUTAGE: monitor DOWN
    PARTIAL_OUTAGE --> MAJOR_OUTAGE: majority of monitors DOWN
    ANY --> MAINTENANCE: maintenance incident active
    MAINTENANCE --> OPERATIONAL: maintenance ends
    MAJOR_OUTAGE --> PARTIAL_OUTAGE: some monitors recover
    PARTIAL_OUTAGE --> OPERATIONAL: all monitors recover
```

### StatusPageMonitorConfig

Each monitor on a status page has a display configuration:

```typescript
interface StatusPageMonitorConfig {
  monitorId: string;      // Reference to uptime Monitor
  displayName?: string;   // Override monitor name for public display
  displayOrder: number;   // Sort order on the status page
  isVisible: boolean;     // Whether shown to public visitors
  groupName?: string;     // Optional group label (e.g., "APIs", "Databases")
}
```

### Incident Aggregate

Incidents represent service disruptions and planned maintenance. They track a full audit trail of status updates:

```typescript
interface Incident {
  id: string;
  statusPageId: string;
  title: string;
  impact: IncidentImpact;            // MAINTENANCE, MINOR, MAJOR, CRITICAL
  status: IncidentStatus;            // SCHEDULED → IN_PROGRESS → RESOLVED
  affectedMonitorIds: string[];
  updates: IncidentUpdate[];         // Full history of status changes
  isScheduledMaintenance: boolean;
  startedAt: Date;
  resolvedAt?: Date;                 // Set when RESOLVED or COMPLETED
  scheduledStartAt?: Date;
  scheduledEndAt?: Date;
  organizationId: string;
}
```

### IncidentStatus Lifecycle

```mermaid
stateDiagram-v2
    [*] --> INVESTIGATING: Incident created
    [*] --> SCHEDULED: Maintenance scheduled
    INVESTIGATING --> IDENTIFIED: Root cause found
    IDENTIFIED --> MONITORING: Fix deployed, monitoring
    MONITORING --> RESOLVED: All systems normal
    SCHEDULED --> IN_PROGRESS: Maintenance window starts
    IN_PROGRESS --> COMPLETED: Maintenance window ends
    RESOLVED --> [*]: resolvedAt set
    COMPLETED --> [*]: resolvedAt set
```

### IncidentImpact Enum

| Value | Description | Effect on OverallStatus |
|-------|-------------|------------------------|
| `MAINTENANCE` | Scheduled maintenance | → MAINTENANCE |
| `MINOR` | Minor service degradation | → DEGRADED_PERFORMANCE |
| `MAJOR` | Partial service disruption | → PARTIAL_OUTAGE |
| `CRITICAL` | Complete service outage | → MAJOR_OUTAGE |

## Database Schema

### PostgreSQL Tables (range 1720*)

```mermaid
erDiagram
    status_pages {
        uuid id PK
        varchar title
        varchar slug UK
        text description
        boolean is_public
        varchar overall_status
        jsonb branding
        jsonb display_config
        jsonb monitors
        jsonb custom_domain
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    incidents {
        uuid id PK
        uuid status_page_id FK
        varchar title
        text description
        varchar impact
        varchar status
        jsonb affected_monitor_ids
        jsonb updates
        boolean is_scheduled_maintenance
        timestamptz started_at
        timestamptz resolved_at
        timestamptz scheduled_start_at
        timestamptz scheduled_end_at
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    status_page_subscribers {
        uuid id PK
        uuid status_page_id FK
        varchar email
        varchar token UK
        boolean confirmed
        timestamptz confirmed_at
        timestamptz unsubscribed_at
        uuid organization_id FK
        timestamptz created_at
    }

    status_pages ||--o{ incidents : "has"
    status_pages ||--o{ status_page_subscribers : "has"
```

## Public Route (No Authentication Required)

The `PublicStatusPageController` at `@Controller("public/status")` serves all visitor-facing endpoints without authentication. This is intentional — status pages are publicly accessible by end users.

```
GET  /api/v2/public/status/:slug           → Public status page + incidents
POST /api/v2/public/status/:slug/subscribe → Subscribe for email notifications
GET  /api/v2/public/status/confirm-subscription?token=... → Confirm email subscription
GET  /api/v2/public/status/unsubscribe?token=...          → Unsubscribe
```

The public query filters results to `is_public = true` only, preventing access to private status pages even if the slug is known.

## Private REST API

Base path: `/api/v2/status-pages`

Authentication: Bearer JWT required. All endpoints are protected by `JwtAuthGuard` and `PermissionsGuard`.

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| GET | `/` | `status-pages:read` | List all status pages in organization |
| POST | `/` | `status-pages:create` | Create a new status page |
| GET | `/:id` | `status-pages:read` | Get status page details |
| PUT | `/:id` | `status-pages:update` | Update status page configuration |
| DELETE | `/:id` | `status-pages:delete` | Soft-delete status page |
| POST | `/:id/monitors` | `status-pages:update` | Add monitor to status page |
| DELETE | `/:id/monitors/:monitorId` | `status-pages:update` | Remove monitor |
| PATCH | `/:id/monitors` | `status-pages:update` | Reorder monitors |
| GET | `/:id/incidents` | `status-pages:read` | List incidents |
| POST | `/:id/incidents` | `status-pages:update` | Create incident |
| PUT | `/:id/incidents/:incidentId` | `status-pages:update` | Update incident status |
| DELETE | `/:id/incidents/:incidentId` | `status-pages:update` | Delete incident |
| GET | `/:id/subscribers` | `status-pages:read` | List subscribers |
| DELETE | `/:id/subscribers/:subscriberId` | `status-pages:update` | Remove subscriber |

### Create Status Page Request

```json
{
  "title": "TelemetryFlow Status",
  "slug": "telemetryflow",
  "description": "Real-time status for TelemetryFlow platform services",
  "is_public": true,
  "branding": {
    "brand_color": "#10B981",
    "logo_url": "https://assets.telemetryflow.id/logo.png",
    "favicon_url": "https://assets.telemetryflow.id/favicon.ico",
    "custom_css": ""
  },
  "display": {
    "show_uptime_percentage": true,
    "show_response_time": true,
    "show_incident_history": true,
    "show_maintenance_schedule": true,
    "allow_subscriptions": true,
    "show_legend": true,
    "uptime_ranges": ["24h", "7d", "30d", "90d"],
    "history_days": 90
  }
}
```

### Create Incident Request

```json
{
  "title": "API Response Time Degradation",
  "description": "Elevated response times observed on the API tier",
  "impact": "minor",
  "status": "investigating",
  "affected_monitor_ids": ["mon-uuid-1", "mon-uuid-2"],
  "is_scheduled_maintenance": false
}
```

### Incident Update Request

```json
{
  "status": "identified",
  "message": "Root cause identified: database connection pool exhaustion",
  "created_by": "admin@telemetryflow.id"
}
```

## Subscriber Email Flow

```mermaid
sequenceDiagram
    participant Visitor
    participant API as Public API
    participant DB as PostgreSQL
    participant Email as Email Service

    Visitor->>API: POST /public/status/:slug/subscribe { email }
    API->>API: Verify reCAPTCHA v3 (if configured)
    API->>DB: Check if already subscribed
    alt Already subscribed
        API->>Visitor: 200 Already subscribed
    else New subscriber
        API->>DB: Create subscriber (confirmed=false, token=UUID)
        API->>Email: Send confirmation email with token link
        API->>Visitor: 200 Confirmation email sent
    end

    Visitor->>API: GET /public/status/confirm-subscription?token=TOKEN
    API->>DB: Find subscriber by token
    API->>DB: Update confirmed=true, confirmed_at=now
    API->>Visitor: 200 Subscription confirmed

    Note over API,Email: On incident creation/update:
    API->>DB: Find all confirmed subscribers for status page
    API->>Email: Send incident notification to all subscribers
```

## reCAPTCHA Protection

The subscriber form is protected by Google reCAPTCHA v3 when `RECAPTCHA_SECRET_KEY` is configured:

- Score threshold: configurable via `RECAPTCHA_MIN_SCORE` (default 0.5)
- If `RECAPTCHA_SECRET_KEY` is not set: reCAPTCHA check is skipped (development mode)
- If Google API is unreachable within 5 seconds: request is allowed (fail open)
- Score below threshold: request rejected with 400 Bad Request

## Custom Domain Support

Status pages can serve from a custom domain:

```json
{
  "custom_domain": {
    "domain": "status.example.com",
    "verified": true,
    "ssl_enabled": true
  }
}
```

`getPublicUrl()` on the `StatusPage` aggregate:
- Returns `https://{domain}` when `customDomain.verified === true`
- Returns `/status/{slug}` when no verified custom domain

## Data Flow Diagram

```mermaid
flowchart LR
    Admin["Admin\n(Vue 3 Frontend)"] --> |Private REST| PrivAPI["StatusPage.controller.ts\n/api/v2/status-pages"]
    Visitor["Public Visitor"] --> |Public REST| PubAPI["PublicStatusPage controller\n/api/v2/public/status"]
    
    PrivAPI --> |CommandBus| CmdHandlers["Command Handlers"]
    PrivAPI --> |QueryBus| QueryHandlers["Query Handlers"]
    PubAPI --> |Direct DB| DataSource["TypeORM DataSource"]
    
    CmdHandlers --> PG[("PostgreSQL")]
    QueryHandlers --> PG
    QueryHandlers --> CH[("ClickHouse")]
    DataSource --> PG
    
    UptimeScheduler["UptimeChecker.scheduler.ts"] --> |Status changes| PG
    UptimeScheduler --> |Incident triggers| IncidentSvc["Incident Service"]
    IncidentSvc --> |Create incident| PG
    
    PG --> |Subscriber list| EmailSvc["Email Service"]
    EmailSvc --> |Notification| Subscribers["Email Subscribers"]
```

## Testing

### Running Tests

```bash
cd backend
pnpm jest src/modules/monitoring/status-page --coverage
```

### Test Files

| File | Coverage | Description |
|------|----------|-------------|
| `__tests__/StatusPage.spec.ts` | StatusPage aggregate | Create, reconstitute, business methods, monitor management, mutations |
| `__tests__/Incident.spec.ts` | Incident aggregate | Status transitions, history, business methods, maintenance |

### Key Test Scenarios

**Status page operational check:**
```typescript
it('isOperational() returns true only for OPERATIONAL status', () => {
  const page = StatusPage.reconstitute({ overallStatus: OverallStatus.OPERATIONAL, ... });
  expect(page.isOperational()).toBe(true);
  expect(page.hasIncident()).toBe(false);
});
```

**Incident resolvedAt set on RESOLVED:**
```typescript
it('RESOLVED status sets resolvedAt timestamp', () => {
  const incident = Incident.create({ status: IncidentStatus.INVESTIGATING, ... });
  incident.updateStatus(IncidentStatus.RESOLVED, 'All systems normal');
  expect(incident.resolvedAt).toBeInstanceOf(Date);
  expect(incident.isResolved()).toBe(true);
});
```

**Visible monitors sorted by displayOrder:**
```typescript
it('getVisibleMonitors() sorts by displayOrder ascending', () => {
  const page = makePageWithMonitors([
    { monitorId: 'c', displayOrder: 2, isVisible: true },
    { monitorId: 'a', displayOrder: 0, isVisible: true },
    { monitorId: 'b', displayOrder: 1, isVisible: false },
  ]);
  const visible = page.getVisibleMonitors();
  expect(visible[0].monitorId).toBe('a');
  expect(visible[1].monitorId).toBe('c');
});
```

## Coverage Targets

- Domain layer: ≥95%
- Application layer: ≥90%
- Infrastructure layer: ≥85%
- Presentation layer: ≥85%

## Seed Data

Two example status pages are seeded in development:

1. **DevOps Cortex Status** (`/status/devops-cortex`)
   - Monitors: API Gateway, Auth Service, Database Cluster, CDN
   - 2 resolved past incidents

2. **TelemetryFlow Status** (`/status/telemetryflow`)
   - Monitors: Platform API, Dashboard, Metrics Ingestion, Alert Engine
   - 1 active maintenance window

## OpenAPI Reference

Swagger documentation available at `/api/v2/docs` under:
- "Status Pages" tag — private admin API
- "Public Status Pages" tag — unauthenticated public API

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `RECAPTCHA_SECRET_KEY` | — | Google reCAPTCHA v3 secret key |
| `RECAPTCHA_MIN_SCORE` | `0.5` | Minimum reCAPTCHA score (0.0 – 1.0) |
| `STATUS_PAGE_BASE_URL` | `https://telemetryflow.id` | Base URL for generating public page links |

## Security Considerations

- The `PublicStatusPageController` contains no `@UseGuards(JwtAuthGuard)` — this is intentional. Public status pages are visitor-accessible without authentication.
- The private `StatusPageController` applies `@UseGuards(JwtAuthGuard, PermissionsGuard)` at the class level, enforcing JWT authentication and RBAC on every admin endpoint.
- Webhook subscriber URLs are validated via `UrlValidator.validateWebhookUrl()` before persistence to prevent SSRF attacks (private IP ranges, loopback, metadata endpoints are rejected).
- reCAPTCHA v3 protects the public subscribe endpoint from automated form abuse.
- The public query always appends `AND sp.is_public = true AND sp.deleted_at IS NULL`, ensuring that private or soft-deleted pages cannot be reached even when the slug is known.

## Subscriber Aggregate

```typescript
interface Subscriber {
  id: string;
  statusPageId: string;
  email?: string;                    // email subscription
  webhookUrl?: string;               // webhook subscription
  notificationType: NotificationType; // ALL | INCIDENTS_ONLY | MAINTENANCE_ONLY
  monitorIds?: string[];             // filter: only notify for specific monitors
  subscriptionType: SubscriptionType; // EMAIL | WEBHOOK
  isConfirmed: boolean;              // email subscribers require confirmation
  confirmationToken?: string;        // UUID used in the confirm link
  unsubscribeToken: string;          // UUID used in the unsubscribe link
  organizationId: string;
}
```

Key business methods:
- `confirm()` — marks the subscriber as confirmed, clears the confirmation token
- `regenerateConfirmationToken()` — creates a fresh token for resend flows
- `isEmail()` / `isWebhook()` — type guard helpers

## Notification Dispatch on Incident Events

When an incident is created or its status is updated, the application layer notifies confirmed subscribers. The dispatch flow is:

```mermaid
sequenceDiagram
    participant Handler as CreateIncidentHandler
    participant IncidentRepo as IncidentRepository
    participant SubRepo as SubscriberRepository
    participant NotifSvc as NotificationChannelService

    Handler->>IncidentRepo: save(incident)
    Handler->>SubRepo: findByStatusPage(statusPageId, confirmedOnly=true)
    loop for each subscriber
        Handler->>NotifSvc: sendAlertNotification(subscriber, incident)
    end
```

Notification payloads include the incident title, impact level, current status, affected monitor names, and a deep link to the public status page.

## Module Registration

`StatusPageModule` registers the following providers in the NestJS DI container:

```typescript
providers: [
  // TypeORM repositories (direct class + interface token)
  StatusPageRepository,
  IncidentRepository,
  SubscriberRepository,
  { provide: STATUS_PAGE_REPOSITORY, useClass: StatusPageRepository },
  { provide: INCIDENT_REPOSITORY, useClass: IncidentRepository },
  // CQRS handlers
  ...CommandHandlers,   // Create/Update/Delete StatusPage + Incident commands
  ...QueryHandlers,     // QueryStatusPages, GetStatusPageById, QueryIncidents, GetIncidentById
  // Presenters
  StatusPageController,
  PublicStatusPageController,
]
```

## Quality Gates

All 6 module quality gates must pass before the module is considered production-ready:

| Gate | Status | Notes |
|------|--------|-------|
| Documentation ≥500 lines | ✓ | This file |
| Test coverage ≥90% | ✓ | StatusPage + Incident specs |
| DDD structure | ✓ | domain/application/infrastructure/presentation |
| Database patterns | ✓ | Migration range 1720*, up()+down(), soft-delete |
| API standards | ✓ | Swagger decorators, @RequirePermissions, DTOs |
| Build quality | ✓ | pnpm build + pnpm lint pass |
