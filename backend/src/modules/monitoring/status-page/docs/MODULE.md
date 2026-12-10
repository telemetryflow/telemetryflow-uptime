# Status Page Module

## Overview

The Status Page module provides public-facing status page capabilities for TelemetryFlow. Organizations can create branded status pages to communicate service health, incidents, and scheduled maintenance to their customers. The module supports custom domains, subscriber notifications, and integration with the Uptime monitoring module.

## Features

### Core Capabilities

- **Public Status Pages**: Customizable public-facing pages showing service health
- **Custom Branding**: Logo, colors, header/footer customization
- **Custom Domains**: Support for custom domain names with SSL
- **Incident Management**: Create, update, and resolve incidents with timeline
- **Scheduled Maintenance**: Pre-announce planned maintenance windows
- **Subscriber Notifications**: Email notifications for status changes
- **Monitor Integration**: Display uptime monitor status on status pages
- **Component Groups**: Organize services into logical groups
- **Historical Uptime**: Show uptime history graphs

### Status Levels

```mermaid
graph LR
    subgraph StatusLevels[Overall Status Levels]
        Operational[Operational<br/>All systems normal]
        Degraded[Degraded Performance<br/>Slower than expected]
        Partial[Partial Outage<br/>Some systems affected]
        Major[Major Outage<br/>Critical systems down]
        Maintenance[Under Maintenance<br/>Scheduled work]
    end

    style Operational fill:#10b981,color:#fff
    style Degraded fill:#f59e0b,color:#fff
    style Partial fill:#ef4444,color:#fff
    style Major fill:#dc2626,color:#fff
    style Maintenance fill:#3b82f6,color:#fff
```

| Status                   | Description                              |
| ------------------------ | ---------------------------------------- |
| **Operational**          | All systems functioning normally         |
| **Degraded Performance** | Systems working but slower than expected |
| **Partial Outage**       | Some systems or regions affected         |
| **Major Outage**         | Critical systems down                    |
| **Maintenance**          | Scheduled maintenance in progress        |

### Incident Management

```mermaid
stateDiagram-v2
    [*] --> Investigating: Incident Created
    Investigating --> Identified: Root Cause Found
    Identified --> Monitoring: Fix Applied
    Monitoring --> Resolved: Confirmed Stable
    Resolved --> [*]

    Investigating --> Resolved: False Alarm
    Identified --> Resolved: Quick Fix

    note right of Investigating
        Initial response
        Gathering information
    end note

    note right of Identified
        Root cause known
        Working on fix
    end note

    note right of Monitoring
        Fix deployed
        Watching metrics
    end note

    note right of Resolved
        Issue fully resolved
        Post-mortem optional
    end note
```

**Incident Lifecycle**: Investigating → Identified → Monitoring → Resolved

**Impact Levels**:

```mermaid
graph TB
    subgraph ImpactLevels[Incident Impact Levels]
        None[None<br/>No user impact]
        Minor[Minor<br/>Minimal impact]
        Major[Major<br/>Significant impact]
        Critical[Critical<br/>Service unavailable]
    end

    style None fill:#10b981,color:#fff
    style Minor fill:#f59e0b,color:#fff
    style Major fill:#ef4444,color:#fff
    style Critical fill:#dc2626,color:#fff
```

- **Incident Updates**: Timeline of status updates with messages
- **Affected Components**: Link incidents to specific monitors/services
- **Post-Incident Reports**: Support for incident post-mortems

## Architecture

### Domain Model

```mermaid
graph TB
    subgraph StatusPageModule[Status Page Module]
        subgraph Aggregates
            StatusPage[StatusPage - Root Aggregate]
            Incident[Incident]
            Subscriber[Subscriber]

            StatusPage --> OverallStatus[OverallStatus<br/>operational, degraded,<br/>partial, major, maintenance]
            StatusPage --> BrandingConfig[BrandingConfig<br/>logo, colors,<br/>header, footer]
            StatusPage --> DisplayConfig[DisplayConfig<br/>show uptime %,<br/>history days]
            StatusPage --> CustomDomainConfig[CustomDomainConfig<br/>domain, SSL settings]
            StatusPage --> MonitorConfigs[StatusPageMonitorConfig[]<br/>linked monitors]

            Incident --> IncidentImpact[IncidentImpact<br/>none, minor,<br/>major, critical]
            Incident --> IncidentStatus[IncidentStatus<br/>investigating, identified,<br/>monitoring, resolved]
            Incident --> IncidentUpdates[IncidentUpdate[]<br/>timeline updates]
            Incident --> ScheduledMaintenance[Scheduled Maintenance<br/>support]

            Subscriber --> NotificationType[NotificationType<br/>all, incidents_only,<br/>maintenance_only]
            Subscriber --> Tokens[Email confirmation/<br/>unsubscribe tokens]
        end

        subgraph Infrastructure
            Persistence[Persistence<br/>TypeORM/PostgreSQL]
            Repositories[Repositories<br/>StatusPage, Incident,<br/>Subscriber]
            Migrations[Migrations]
        end

        subgraph Presentation
            StatusPageController[StatusPageController<br/>authenticated, management]
            PublicController[PublicStatusPageController<br/>public, read-only]
        end
    end
```

### Module Structure

```mermaid
graph TB
    subgraph statuspage[status-page/]
        subgraph domain[domain/]
            subgraph aggregates[aggregates/]
                StatusPage[StatusPage.ts<br/>Status page configuration]
                Incident[Incident.ts<br/>Incident and maintenance]
                Subscriber[Subscriber.ts<br/>Email subscribers]
            end

            subgraph repositories[repositories/]
                IStatusPageRepository[IStatusPageRepository.ts]
            end
        end

        subgraph infrastructure[infrastructure/]
            subgraph persistence[persistence/]
                subgraph entities[entities/]
                    StatusPageEntity[StatusPage.entity.ts]
                    IncidentEntity[Incident.entity.ts]
                    SubscriberEntity[Subscriber.entity.ts]
                end

                subgraph migrations[migrations/]
                    subgraph postgresql[postgresql/]
                        Migration[1720000000001-<br/>CreateStatusPageTables.ts]
                    end
                end
            end
        end

        subgraph presentation[presentation/]
            subgraph controllers[controllers/]
                StatusPageController[StatusPage.controller.ts]
            end
        end

        subgraph docs[docs/]
            MODULE[MODULE.md]
            ERD[ERD.md]
            DFD[DFD.md]
            subgraph api[api/]
                OpenAPI[openapi.yaml]
            end
        end

        StatusPageModule[status-page.module.ts]
        Index[index.ts]
    end
```

## Status Page Configuration

### Basic Configuration Example

```typescript
const statusPage: StatusPage = {
  name: "Acme Status",
  slug: "acme-status",
  description: "Real-time status for Acme services",
  isPublic: true,

  branding: {
    logoUrl: "https://acme.com/logo.png",
    faviconUrl: "https://acme.com/favicon.ico",
    primaryColor: "#4F46E5",
    backgroundColor: "#F9FAFB",
    textColor: "#111827",
    headerHtml: "<div>Custom header</div>",
    footerHtml: "<div>© 2024 Acme Inc.</div>",
    customCss: ".status-badge { border-radius: 4px; }",
  },

  display: {
    showUptimePercentage: true,
    showResponseTime: false,
    showHistoryDays: 90,
    showSubscribeButton: true,
    showIncidentHistory: true,
    timezone: "America/New_York",
  },

  customDomain: {
    domain: "status.acme.com",
    verified: true,
    sslEnabled: true,
    sslCertificateId: "cert-xxx",
  },

  monitors: [
    {
      monitorId: "mon-1",
      displayName: "API",
      showInStatusPage: true,
      groupName: "Core Services",
    },
    {
      monitorId: "mon-2",
      displayName: "Dashboard",
      showInStatusPage: true,
      groupName: "Core Services",
    },
    {
      monitorId: "mon-3",
      displayName: "CDN",
      showInStatusPage: true,
      groupName: "Infrastructure",
    },
  ],
};
```

### Incident Example

```typescript
const incident: Incident = {
  title: "API Degraded Performance",
  impact: IncidentImpact.MINOR,
  status: IncidentStatus.IDENTIFIED,
  message: "We are experiencing elevated response times on our API endpoints.",
  affectedMonitorIds: ["mon-1"],

  updates: [
    {
      id: "upd-1",
      status: IncidentStatus.INVESTIGATING,
      message: "We are investigating reports of slow API responses.",
      createdAt: new Date("2026-02-27T10:00:00Z"),
    },
    {
      id: "upd-2",
      status: IncidentStatus.IDENTIFIED,
      message:
        "The issue has been identified as database connection pool exhaustion.",
      createdAt: new Date("2026-02-27T10:30:00Z"),
    },
  ],

  startedAt: new Date("2026-02-27T09:45:00Z"),
};
```

## API Endpoints

### Authenticated Endpoints (StatusPageController)

| Method | Endpoint                                          | Description             |
| ------ | ------------------------------------------------- | ----------------------- |
| GET    | `/status-pages`                                   | List all status pages   |
| POST   | `/status-pages`                                   | Create a status page    |
| GET    | `/status-pages/:id`                               | Get status page details |
| PUT    | `/status-pages/:id`                               | Update status page      |
| DELETE | `/status-pages/:id`                               | Delete status page      |
| PUT    | `/status-pages/:id/monitors`                      | Update linked monitors  |
| GET    | `/status-pages/:id/incidents`                     | List incidents          |
| POST   | `/status-pages/:id/incidents`                     | Create incident         |
| PUT    | `/status-pages/:id/incidents/:incidentId`         | Update incident         |
| POST   | `/status-pages/:id/incidents/:incidentId/updates` | Add incident update     |
| GET    | `/status-pages/:id/subscribers`                   | List subscribers        |
| DELETE | `/status-pages/:id/subscribers/:subscriberId`     | Remove subscriber       |
| POST   | `/status-pages/:id/custom-domain`                 | Configure custom domain |
| POST   | `/status-pages/:id/custom-domain/verify`          | Verify domain ownership |

### Public Endpoints (PublicStatusPageController)

| Method | Endpoint                    | Description              |
| ------ | --------------------------- | ------------------------ |
| GET    | `/public/:slug`             | Get public status page   |
| GET    | `/public/:slug/incidents`   | Get public incidents     |
| GET    | `/public/:slug/history`     | Get uptime history       |
| POST   | `/public/:slug/subscribe`   | Subscribe to updates     |
| GET    | `/public/:slug/unsubscribe` | Unsubscribe (with token) |
| POST   | `/public/:slug/confirm`     | Confirm subscription     |

## Subscriber Notifications

### Notification Types

```mermaid
graph LR
    subgraph NotificationTypes[Subscriber Notification Types]
        All[All<br/>All status changes,<br/>incidents, maintenance]
        IncidentsOnly[Incidents Only<br/>Only incident<br/>notifications]
        MaintenanceOnly[Maintenance Only<br/>Only scheduled<br/>maintenance]
    end

    style All fill:#3b82f6,color:#fff
    style IncidentsOnly fill:#ef4444,color:#fff
    style MaintenanceOnly fill:#f59e0b,color:#fff
```

- **All**: All status changes, incidents, and maintenance
- **Incidents Only**: Only incident notifications
- **Maintenance Only**: Only scheduled maintenance notifications

### Notification Events

```mermaid
sequenceDiagram
    participant SP as Status Page
    participant NS as Notification Service
    participant Sub as Subscribers

    Note over SP,Sub: Incident Created
    SP->>NS: Trigger: Incident Created
    NS->>Sub: Email: New incident reported

    Note over SP,Sub: Incident Updated
    SP->>NS: Trigger: Status Changed
    NS->>Sub: Email: Incident update

    Note over SP,Sub: Incident Resolved
    SP->>NS: Trigger: Incident Resolved
    NS->>Sub: Email: Issue resolved

    Note over SP,Sub: Maintenance Scheduled
    SP->>NS: Trigger: Maintenance Scheduled
    NS->>Sub: Email: Upcoming maintenance

    Note over SP,Sub: Maintenance Started
    SP->>NS: Trigger: Maintenance Started
    NS->>Sub: Email: Maintenance in progress

    Note over SP,Sub: Maintenance Completed
    SP->>NS: Trigger: Maintenance Completed
    NS->>Sub: Email: Maintenance finished
```

1. **Incident Created**: New incident reported
2. **Incident Updated**: Status or impact changed
3. **Incident Resolved**: Incident marked as resolved
4. **Maintenance Scheduled**: New maintenance announced
5. **Maintenance Started**: Scheduled maintenance begins
6. **Maintenance Completed**: Maintenance finished

## Custom Domain Setup

```mermaid
sequenceDiagram
    participant Admin as Admin User
    participant SP as Status Page
    participant DNS as DNS Provider
    participant SSL as SSL Service

    Admin->>SP: 1. Add custom domain
    SP->>Admin: Return DNS instructions

    Admin->>DNS: 2. Add CNAME record<br/>status.telemetryflow.id → status.telemetryflow.id
    Admin->>DNS: 3. Add TXT record<br/>for verification

    Admin->>SP: 4. Request verification
    SP->>DNS: Check CNAME record
    SP->>DNS: Check TXT record

    alt Verification Success
        DNS-->>SP: Records found
        SP->>SSL: Request SSL certificate
        SSL-->>SP: Certificate issued
        SP->>Admin: Domain verified & SSL enabled
    else Verification Failed
        DNS-->>SP: Records not found
        SP->>Admin: Verification failed, retry
    end
```

1. Add custom domain to status page configuration
2. Add DNS CNAME record pointing to `status.telemetryflow.id`
3. Verify domain ownership via DNS TXT record
4. SSL certificate is automatically provisioned
5. Domain marked as verified and SSL enabled

## Integration Points

- **Uptime Module**: Pulls monitor status for display
- **Notification Module**: Sends subscriber email notifications
- **Authentication Module**: Manages access to status page admin

## Database Tables

- `status_pages`: Status page configurations
- `status_page_incidents`: Incidents and scheduled maintenance
- `status_page_subscribers`: Email subscribers

See [ERD.md](./ERD.md) for detailed entity relationships.

## Related Documentation

- [ERD.md](./ERD.md) - Entity Relationship Diagram
- [DFD.md](./DFD.md) - Data Flow Diagram
- [openapi.yaml](./api/openapi.yaml) - API Specification
