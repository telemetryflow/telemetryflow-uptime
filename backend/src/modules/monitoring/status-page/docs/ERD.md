# Status Page Module - Entity Relationship Diagram

## Overview

This document describes the database schema and entity relationships for the Status Page module.

## Entity Relationship Diagram

```mermaid
erDiagram
    ORGANIZATION ||--o{ STATUS_PAGE : "has many"
    WORKSPACE ||--o{ STATUS_PAGE : "contains"
    STATUS_PAGE ||--o{ STATUS_PAGE_INCIDENT : "has many"
    STATUS_PAGE ||--o{ STATUS_PAGE_SUBSCRIBER : "has many"
    UPTIME_MONITOR ||--o{ STATUS_PAGE : "displayed on"
    STATUS_PAGE_INCIDENT }o--o{ UPTIME_MONITOR : "affects"

    STATUS_PAGE {
        uuid id PK
        uuid organization_id FK
        uuid workspace_id FK
        varchar(255) name
        varchar(100) slug UK
        text description "nullable"
        boolean is_public
        overall_status overall_status
        jsonb branding
        jsonb display_config
        varchar(255) custom_domain "nullable"
        boolean custom_domain_verified
        boolean custom_domain_ssl_enabled
        varchar(255) custom_domain_ssl_certificate_id "nullable"
        jsonb monitors
        uuid created_by "nullable"
        jsonb metadata "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    STATUS_PAGE_INCIDENT {
        uuid id PK
        uuid status_page_id FK
        varchar(255) title
        incident_impact impact
        incident_status status
        text message "nullable"
        jsonb affected_monitor_ids
        jsonb updates
        boolean is_scheduled_maintenance
        timestamptz scheduled_start_at "nullable"
        timestamptz scheduled_end_at "nullable"
        timestamptz started_at
        timestamptz resolved_at "nullable"
        uuid organization_id FK
        uuid created_by "nullable"
        jsonb metadata "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    STATUS_PAGE_SUBSCRIBER {
        uuid id PK
        uuid status_page_id FK
        varchar(255) email
        notification_type notification_type
        boolean is_confirmed
        varchar(255) confirmation_token "nullable"
        timestamptz confirmed_at "nullable"
        varchar(255) unsubscribe_token
        uuid organization_id FK
        jsonb metadata "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    ORGANIZATION {
        uuid id PK
        varchar(255) name
    }

    WORKSPACE {
        uuid id PK
        uuid organization_id FK
        varchar(255) name
    }

    UPTIME_MONITOR {
        uuid id PK
        uuid organization_id FK
        varchar(255) name
        monitor_status status
    }
```

## Table Descriptions

### status_pages

The main table storing status page configurations including branding and display settings.

| Column                           | Type         | Description                         |
| -------------------------------- | ------------ | ----------------------------------- |
| id                               | UUID         | Primary key                         |
| organization_id                  | UUID         | Owning organization                 |
| workspace_id                     | UUID         | Owning workspace                    |
| name                             | VARCHAR(255) | Status page title                   |
| slug                             | VARCHAR(100) | URL-friendly unique identifier      |
| description                      | TEXT         | Optional description                |
| is_public                        | BOOLEAN      | Whether page is publicly accessible |
| overall_status                   | ENUM         | Current aggregate status            |
| branding                         | JSONB        | Branding configuration (see below)  |
| display_config                   | JSONB        | Display settings (see below)        |
| custom_domain                    | VARCHAR(255) | Custom domain name                  |
| custom_domain_verified           | BOOLEAN      | Domain verification status          |
| custom_domain_ssl_enabled        | BOOLEAN      | SSL enabled for custom domain       |
| custom_domain_ssl_certificate_id | VARCHAR(255) | SSL certificate reference           |
| monitors                         | JSONB        | Array of monitor configurations     |
| created_by                       | UUID         | User who created the page           |
| metadata                         | JSONB        | Additional metadata                 |

#### Branding JSONB Structure

```json
{
  "logoUrl": "https://telemetryflow.id/tfo-logo.png",
  "faviconUrl": "https://telemetryflow.id/favicon.ico",
  "primaryColor": "#4F46E5",
  "backgroundColor": "#F9FAFB",
  "textColor": "#111827",
  "headerHtml": "<div>Custom header</div>",
  "footerHtml": "<div>Custom footer</div>",
  "customCss": ".custom { color: red; }"
}
```

#### Display Config JSONB Structure

```json
{
  "showUptimePercentage": true,
  "showResponseTime": false,
  "showHistoryDays": 90,
  "showSubscribeButton": true,
  "showIncidentHistory": true,
  "timezone": "America/New_York"
}
```

#### Monitors JSONB Structure

```json
[
  {
    "monitorId": "uuid",
    "displayName": "API Server",
    "description": "Main API endpoint",
    "sortOrder": 1,
    "showInStatusPage": true,
    "groupName": "Core Services"
  }
]
```

### status_page_incidents

Stores incidents and scheduled maintenance with update history.

| Column                   | Type         | Description                                      |
| ------------------------ | ------------ | ------------------------------------------------ |
| id                       | UUID         | Primary key                                      |
| status_page_id           | UUID         | Parent status page                               |
| title                    | VARCHAR(255) | Incident title                                   |
| impact                   | ENUM         | Impact level (none, minor, major, critical)      |
| status                   | ENUM         | Current status (investigating, identified, etc.) |
| message                  | TEXT         | Current status message                           |
| affected_monitor_ids     | JSONB        | Array of affected monitor UUIDs                  |
| updates                  | JSONB        | Array of status updates (see below)              |
| is_scheduled_maintenance | BOOLEAN      | Whether this is scheduled maintenance            |
| scheduled_start_at       | TIMESTAMPTZ  | Planned start time (maintenance)                 |
| scheduled_end_at         | TIMESTAMPTZ  | Planned end time (maintenance)                   |
| started_at               | TIMESTAMPTZ  | When incident started                            |
| resolved_at              | TIMESTAMPTZ  | When incident was resolved                       |
| organization_id          | UUID         | Owning organization                              |
| created_by               | UUID         | User who created the incident                    |

#### Updates JSONB Structure

```json
[
  {
    "id": "uuid",
    "status": "investigating",
    "message": "We are investigating the issue.",
    "createdBy": "user-uuid",
    "createdAt": "2026-02-27T10:00:00Z"
  },
  {
    "id": "uuid",
    "status": "identified",
    "message": "The root cause has been identified.",
    "createdBy": "user-uuid",
    "createdAt": "2026-02-27T10:30:00Z"
  }
]
```

### status_page_subscribers

Stores email subscribers for status page notifications.

| Column             | Type         | Description                                                   |
| ------------------ | ------------ | ------------------------------------------------------------- |
| id                 | UUID         | Primary key                                                   |
| status_page_id     | UUID         | Parent status page                                            |
| email              | VARCHAR(255) | Subscriber email address                                      |
| notification_type  | ENUM         | Type of notifications (all, incidents_only, maintenance_only) |
| is_confirmed       | BOOLEAN      | Email confirmation status                                     |
| confirmation_token | VARCHAR(255) | Token for email confirmation                                  |
| confirmed_at       | TIMESTAMPTZ  | When email was confirmed                                      |
| unsubscribe_token  | VARCHAR(255) | Token for unsubscribe link                                    |
| organization_id    | UUID         | Owning organization                                           |

## Indexes

### status_pages

```sql
CREATE UNIQUE INDEX idx_status_pages_slug ON status_pages(slug);
CREATE INDEX idx_status_pages_org ON status_pages(organization_id);
CREATE INDEX idx_status_pages_workspace ON status_pages(workspace_id);
CREATE INDEX idx_status_pages_public ON status_pages(is_public);
CREATE INDEX idx_status_pages_custom_domain ON status_pages(custom_domain) WHERE custom_domain IS NOT NULL;
```

### status_page_incidents

```sql
CREATE INDEX idx_incidents_status_page ON status_page_incidents(status_page_id);
CREATE INDEX idx_incidents_status_page_status ON status_page_incidents(status_page_id, status);
CREATE INDEX idx_incidents_org ON status_page_incidents(organization_id);
CREATE INDEX idx_incidents_started_at ON status_page_incidents(started_at);
CREATE INDEX idx_incidents_maintenance ON status_page_incidents(is_scheduled_maintenance);
```

### status_page_subscribers

```sql
CREATE INDEX idx_subscribers_status_page ON status_page_subscribers(status_page_id);
CREATE INDEX idx_subscribers_email ON status_page_subscribers(email);
CREATE UNIQUE INDEX idx_subscribers_status_page_email ON status_page_subscribers(status_page_id, email);
CREATE INDEX idx_subscribers_org ON status_page_subscribers(organization_id);
CREATE INDEX idx_subscribers_confirmation_token ON status_page_subscribers(confirmation_token) WHERE confirmation_token IS NOT NULL;
CREATE INDEX idx_subscribers_unsubscribe_token ON status_page_subscribers(unsubscribe_token);
CREATE INDEX idx_subscribers_confirmed ON status_page_subscribers(status_page_id, is_confirmed);
```

## Enums

### overall_status

```sql
CREATE TYPE overall_status AS ENUM (
    'operational',
    'degraded_performance',
    'partial_outage',
    'major_outage',
    'maintenance'
);
```

### incident_impact

```sql
CREATE TYPE incident_impact AS ENUM (
    'none',
    'minor',
    'major',
    'critical'
);
```

### incident_status

```sql
CREATE TYPE incident_status AS ENUM (
    'investigating',
    'identified',
    'monitoring',
    'resolved',
    'scheduled',
    'in_progress',
    'completed'
);
```

### notification_type

```sql
CREATE TYPE notification_type AS ENUM (
    'all',
    'incidents_only',
    'maintenance_only'
);
```

## Relationships Summary

| Relationship              | Type | Description                               |
| ------------------------- | ---- | ----------------------------------------- |
| Organization → StatusPage | 1:N  | Organization owns status pages            |
| Workspace → StatusPage    | 1:N  | Workspace contains status pages           |
| StatusPage → Incident     | 1:N  | Status page has incidents                 |
| StatusPage → Subscriber   | 1:N  | Status page has subscribers               |
| StatusPage → Monitor      | N:M  | Status pages display monitors (via JSONB) |
| Incident → Monitor        | N:M  | Incidents affect monitors (via JSONB)     |

## Data Considerations

### Custom Domain Verification

The custom domain verification process uses DNS TXT records:

1. User adds custom domain to status page
2. System generates verification token
3. User adds TXT record: `_telemetryflow-verify.domain.com TXT "verification-token"`
4. System verifies TXT record exists
5. SSL certificate is provisioned via Let's Encrypt or similar

### Subscriber Email Confirmation

Double opt-in email confirmation flow:

1. Subscriber submits email
2. System generates confirmation token
3. Confirmation email sent with link
4. User clicks link to confirm
5. `is_confirmed` set to true, `confirmed_at` timestamped

### Incident History Retention

- Active and recent incidents: Full detail retained
- Incidents older than 1 year: May be archived to cold storage
- Subscriber PII: Subject to data retention policies
