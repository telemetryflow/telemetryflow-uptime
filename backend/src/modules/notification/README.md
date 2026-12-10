# Notification Module

The Notification module is the central hub for all outbound communications in TelemetryFlow Uptime. It provides transactional email via SMTP, alert routing through multi-channel integrations (Slack, webhook, PagerDuty, Microsoft Teams), full CQRS application layer, REST API, and an audit log for every dispatch attempt.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Notification Channels](#notification-channels)
4. [Data Flow Diagram](#data-flow-diagram)
5. [Entity Relationship Diagram](#entity-relationship-diagram)
6. [Module Structure](#module-structure)
7. [Application Layer (CQRS)](#application-layer-cqrs)
8. [REST API Reference](#rest-api-reference)
9. [Email Templates](#email-templates)
10. [Configuration & Environment Variables](#configuration--environment-variables)
11. [Usage Examples](#usage-examples)
12. [Testing](#testing)
13. [Error Handling](#error-handling)
14. [Security Considerations](#security-considerations)

---

## Overview

The Notification module handles:

- **Transactional Email** — registration verification, welcome, password reset, security alerts, MFA OTP, uptime alerts, report summaries, subscription lifecycle
- **Alert Routing** — dispatches monitoring alerts through any channel type registered by an organization
- **Notification Channels** — organizations register and manage channel integrations
- **Notification Log** — every send attempt is recorded with status, error, and metadata
- **Handlebars Templating** — 20+ built-in templates with variable interpolation

The module is registered as `@Global()` so `EmailService` is available project-wide via dependency injection without additional imports.

---

## Architecture

The module follows the standard TelemetryFlow DDD/CQRS layer structure:

```
notification/
├── domain/
│   └── services/
│       └── EmailService.ts          # Core email dispatch + Handlebars rendering
├── application/
│   ├── commands/                    # Write intents (SendNotification, CreateChannel, …)
│   ├── queries/                     # Read intents (ListChannels, GetChannel)
│   ├── handlers/                    # CQRS handlers — one per command/query
│   └── dto/                         # Request/response DTOs with class-validator
├── infrastructure/
│   ├── entities/                    # TypeORM entities (channel, log, template)
│   ├── repositories/                # TypeORM repository implementations
│   ├── providers/                   # Email provider abstraction (SMTP, future SES)
│   ├── templates/                   # Handlebars (.hbs) email templates
│   └── persistence/
│       ├── migrations/              # PostgreSQL DDL migrations
│       └── seeds/                   # Seed data (system templates)
└── presentation/
    ├── Notification.controller.ts   # REST controller — channels + send
    └── dto/                         # Legacy presentation DTOs
```

### Layer Responsibilities

| Layer | Responsibility |
|---|---|
| `domain/` | Pure business logic; no framework dependencies. `EmailService` renders templates and dispatches via injected `IEmailProvider`. |
| `application/` | Orchestrates use-cases. Commands mutate state; queries read state. Handlers are thin coordinators. |
| `infrastructure/` | Framework glue — TypeORM entities, SMTP provider, Handlebars templates. |
| `presentation/` | HTTP interface. All routes protected by `JwtAuthGuard + PermissionsGuard`. |

---

## Notification Channels

### Supported Types

| Type | Description | Required Config Keys |
|---|---|---|
| `email` | SMTP email via configured server | `recipients: string[]` |
| `slack` | Slack Incoming Webhook | `webhookUrl: string` |
| `webhook` | Generic HTTP POST | `webhookUrl: string` |
| `pagerduty` | PagerDuty Events API v2 | `integrationKey: string` |
| `teams` | Microsoft Teams Incoming Webhook | `webhookUrl: string` |

### Channel Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Created: POST /notifications/channels
    Created --> Enabled: enabled=true (default)
    Created --> Disabled: enabled=false
    Enabled --> Verified: Test succeeds (lastTestedAt set)
    Enabled --> Disabled: PUT enabled=false
    Disabled --> Enabled: PUT enabled=true
    Verified --> Enabled: Re-enabled after failure
    Enabled --> Deleted: DELETE /notifications/channels/:id
    Disabled --> Deleted: DELETE /notifications/channels/:id
```

---

## Data Flow Diagram

### Alert Routing via Notification Channel

```mermaid
flowchart TD
    A([Alert Engine]) -->|SendNotificationCommand| B[CommandBus]
    B --> C[SendNotificationHandler]
    C --> D{Channel Type?}
    D -->|email| E[IEmailProvider.send]
    D -->|slack| F[POST webhookUrl — Slack format]
    D -->|teams| G[POST webhookUrl — MessageCard]
    D -->|webhook| H[POST webhookUrl — raw JSON]
    D -->|pagerduty| I[POST events.pagerduty.com/v2/enqueue]
    E --> J[NotificationLogRepository.create]
    F --> J
    G --> J
    H --> J
    I --> J
    J --> K[(notification_logs table)]
```

### Transactional Email Flow

```mermaid
flowchart TD
    A([Any NestJS Service]) -->|inject EmailService| B[EmailService]
    B --> C[renderTemplate — Handlebars]
    C --> D[getSubject]
    D --> E[IEmailProvider.send]
    E --> F[SMTPEmailProvider — Nodemailer]
    F --> G[(SMTP Server)]
    G --> H([Recipient Inbox])
```

---

## Entity Relationship Diagram

```mermaid
erDiagram
    ntf_channels {
        uuid id PK
        uuid organization_id FK
        varchar name
        varchar type
        jsonb config
        boolean enabled
        boolean verified
        timestamptz last_tested_at
        timestamptz created_at
        timestamptz updated_at
    }

    notification_logs {
        uuid id PK
        uuid organization_id FK
        varchar type
        varchar channel
        varchar recipient
        varchar subject
        varchar template_name
        jsonb template_data
        varchar status
        text error_message
        int retry_count
        timestamptz sent_at
        timestamptz delivered_at
        jsonb metadata
        timestamptz created_at
        timestamptz updated_at
    }

    notification_templates {
        uuid id PK
        varchar name
        varchar type
        varchar subject
        text body
        jsonb variables
        boolean is_system
        boolean enabled
        timestamptz created_at
        timestamptz updated_at
    }

    ntf_channels ||--o{ notification_logs : "channel name references"
```

### Table Notes

- `ntf_channels.config` stores channel-specific secrets (webhook URLs, API keys). These should be encrypted at rest via database-level encryption or a secrets manager.
- `notification_logs.status` values: `pending`, `sent`, `failed`, `retry`.
- `notification_templates.is_system = true` records are created by seeds and should not be deleted by users.

---

## Module Structure

```
notification/
├── __tests__/
│   ├── email-service.spec.ts
│   ├── notification-channel.repository.spec.ts
│   ├── smtp-provider.spec.ts
│   ├── SendNotificationHandler.spec.ts
│   ├── CreateNotificationChannelHandler.spec.ts
│   └── NotificationController.spec.ts
├── application/
│   ├── commands/
│   │   ├── CreateNotificationChannel.command.ts
│   │   ├── DeleteNotificationChannel.command.ts
│   │   ├── SendNotification.command.ts
│   │   ├── UpdateNotificationChannel.command.ts
│   │   └── index.ts
│   ├── dto/
│   │   ├── CreateNotificationChannel.dto.ts
│   │   ├── NotificationChannelResponse.dto.ts
│   │   ├── SendNotification.dto.ts
│   │   ├── UpdateNotificationChannel.dto.ts
│   │   └── index.ts
│   ├── handlers/
│   │   ├── CreateNotificationChannel.handler.ts
│   │   ├── DeleteNotificationChannel.handler.ts
│   │   ├── GetNotificationChannel.handler.ts
│   │   ├── ListNotificationChannels.handler.ts
│   │   ├── SendNotification.handler.ts
│   │   ├── UpdateNotificationChannel.handler.ts
│   │   └── index.ts
│   ├── queries/
│   │   ├── GetNotificationChannel.query.ts
│   │   ├── ListNotificationChannels.query.ts
│   │   └── index.ts
│   └── index.ts
├── domain/
│   └── services/
│       ├── EmailService.ts
│       └── index.ts
├── infrastructure/
│   ├── entities/
│   │   ├── NotificationChannel.entity.ts
│   │   ├── NotificationLog.entity.ts
│   │   ├── NotificationTemplate.entity.ts
│   │   └── index.ts
│   ├── persistence/
│   │   ├── migrations/
│   │   │   ├── 1707000000001-CreateNotificationTables.ts
│   │   │   └── index.ts
│   │   └── seeds/
│   │       └── index.ts
│   ├── providers/
│   │   ├── IEmailProvider.ts
│   │   ├── SMTPEmailProvider.ts
│   │   └── index.ts
│   ├── repositories/
│   │   ├── NotificationChannelRepository.ts
│   │   ├── NotificationLogRepository.ts
│   │   ├── NotificationTemplateRepository.ts
│   │   └── index.ts
│   └── templates/
│       ├── alert-notification.hbs
│       ├── email-otp.hbs
│       ├── new-login-location.hbs
│       ├── password-changed.hbs
│       ├── password-reset.hbs
│       ├── registration-verification.hbs
│       ├── report-daily.hbs
│       ├── report-monthly.hbs
│       ├── report-summary.hbs
│       ├── report-weekly.hbs
│       ├── security-alert.hbs
│       ├── subscription-activated.hbs
│       ├── subscription-expired.hbs
│       ├── subscription-expiring.hbs
│       ├── uptime-down.hbs
│       ├── uptime-report.hbs
│       ├── uptime-up.hbs
│       └── welcome.hbs
└── presentation/
    ├── dto/
    │   ├── SendEmail.dto.ts
    │   └── index.ts
    ├── Notification.controller.ts
    └── index.ts
```

---

## Application Layer (CQRS)

### Commands

| Command | Handler | Description |
|---|---|---|
| `CreateNotificationChannelCommand` | `CreateNotificationChannelHandler` | Creates a new channel; throws `ConflictException` on duplicate name within org. |
| `UpdateNotificationChannelCommand` | `UpdateNotificationChannelHandler` | Patches `name`, `config`, or `enabled` state. |
| `DeleteNotificationChannelCommand` | `DeleteNotificationChannelHandler` | Hard-deletes the channel; throws `NotFoundException` if not found. |
| `SendNotificationCommand` | `SendNotificationHandler` | Dispatches through the channel, logs the attempt, returns `{ logId, status, channelType }`. |

### Queries

| Query | Handler | Description |
|---|---|---|
| `ListNotificationChannelsQuery` | `ListNotificationChannelsHandler` | Lists channels filtered by `enabled` and/or `type`. |
| `GetNotificationChannelQuery` | `GetNotificationChannelHandler` | Retrieves a single channel by ID + org scope. |

---

## REST API Reference

All endpoints live under `/api/v2/notifications/` (global prefix applied in `main.ts`).

### GET /notifications/channels

Lists all notification channels for the authenticated organization.

**Auth:** Bearer JWT + `notifications:read`

**Query parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `enabled` | `boolean` | No | Filter by enabled state (`true` or `false`) |
| `type` | `string` | No | Filter by channel type (`email`, `slack`, `webhook`, `pagerduty`, `teams`) |

**Response 200:**

```json
[
  {
    "id": "a1b2c3d4-...",
    "organizationId": "org-abc-001",
    "name": "Ops Slack #alerts",
    "type": "slack",
    "config": { "webhookUrl": "https://hooks.slack.com/services/..." },
    "enabled": true,
    "verified": true,
    "lastTestedAt": "2026-06-15T10:00:00.000Z",
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-06-15T10:00:00.000Z"
  }
]
```

---

### GET /notifications/channels/:id

Returns a single notification channel by UUID.

**Auth:** Bearer JWT + `notifications:read`

**Response 200:** Same shape as single item above.

**Response 404:**

```json
{ "statusCode": 404, "message": "Notification channel 'xyz' not found" }
```

---

### POST /notifications/channels

Creates a new notification channel.

**Auth:** Bearer JWT + `notifications:create`

**Request body:**

```json
{
  "name": "Ops PagerDuty",
  "type": "pagerduty",
  "config": { "integrationKey": "YOUR_INTEGRATION_KEY" },
  "enabled": true
}
```

**Response 201:** Full channel object.

**Response 409:**

```json
{ "statusCode": 409, "message": "Notification channel 'Ops PagerDuty' already exists in this organization" }
```

---

### PUT /notifications/channels/:id

Updates an existing channel. All fields are optional — send only what you want to change.

**Auth:** Bearer JWT + `notifications:update`

**Request body:**

```json
{
  "enabled": false
}
```

**Response 200:** Updated channel object.

---

### DELETE /notifications/channels/:id

Permanently deletes a channel.

**Auth:** Bearer JWT + `notifications:delete`

**Response 204:** No content.

---

### POST /notifications/send

Sends a notification via a registered channel and logs the attempt.

**Auth:** Bearer JWT + `notifications:send`

**Request body:**

```json
{
  "channelId": "a1b2c3d4-...",
  "channelType": "slack",
  "subject": "[CRITICAL] CPU usage at 98% on prod-web-01",
  "body": "CPU has been above 95% for more than 5 minutes on host prod-web-01.",
  "metadata": { "alertId": "alr-xyz-001", "severity": "critical" }
}
```

**Response 200:**

```json
{
  "logId": "log-uuid-here",
  "status": "sent",
  "channelType": "slack"
}
```

**Notes:**
- If dispatch fails, `status` will be `"failed"` but the response is still HTTP 200. The error is stored in `notification_logs.error_message`.
- Disabled channels return HTTP 400 before any dispatch attempt.

---

## Email Templates

All Handlebars templates live in `infrastructure/templates/`. Each is rendered by `EmailService` using the `renderTemplate()` method.

### Built-in Templates

| Template Name | Use Case | Required Variables |
|---|---|---|
| `registration-verification` | New user email verification | `firstName`, `verificationLink`, `expirationHours`, `appName` |
| `welcome` | Post-verification welcome | `firstName`, `loginLink`, `appName` |
| `password-reset` | Password reset request | `firstName`, `resetLink`, `expirationMinutes`, `appName` |
| `password-changed` | Password change confirmation | `firstName`, `changedAt`, `ipAddress`, `browserInfo`, `appName` |
| `new-login-location` | New device / location alert | `firstName`, `ipAddress`, `location`, `deviceInfo`, `loginTime`, `appName` |
| `security-alert` | Generic security event | `firstName`, `reason`, `actionRequired`, `supportLink`, `appName` |
| `email-otp` | Email-based MFA code | `firstName`, `otp`, `expirationMinutes`, `appName` |
| `alert-notification` | Monitoring alert email | `alertName`, `severity`, `description`, `currentValue`, `threshold`, `triggeredAt`, `dashboardLink`, `appName` |
| `uptime-down` | Service down alert | `serviceName`, `url`, `downSince`, `checkInterval`, `dashboardLink`, `appName` |
| `uptime-up` | Service recovery alert | `serviceName`, `url`, `downDuration`, `recoveredAt`, `dashboardLink`, `appName` |
| `uptime-report` | Periodic uptime summary | `orgName`, `reportPeriod`, `services[]`, `totalChecks`, `overallUptime`, `appName` |
| `report-summary` | Generic analytics summary | `orgName`, `reportPeriod`, `metrics[]`, `appName` |
| `report-daily` | Daily digest | `orgName`, `date`, `highlights[]`, `appName` |
| `report-weekly` | Weekly digest | `orgName`, `weekStart`, `weekEnd`, `highlights[]`, `appName` |
| `report-monthly` | Monthly digest | `orgName`, `month`, `year`, `highlights[]`, `appName` |
| `subscription-activated` | Subscription start | `orgName`, `planName`, `activatedAt`, `appName` |
| `subscription-expiring` | Subscription expiry warning | `orgName`, `planName`, `expiresAt`, `renewUrl`, `appName` |
| `subscription-expired` | Subscription lapsed | `orgName`, `planName`, `expiredAt`, `renewUrl`, `appName` |

---

## Configuration & Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `SMTP_HOST` | Yes | — | SMTP server hostname |
| `SMTP_PORT` | No | `587` | SMTP port (25, 465, 587) |
| `SMTP_USER` | Yes | — | SMTP authentication username |
| `SMTP_PASS` | Yes | — | SMTP authentication password |
| `SMTP_FROM` | Yes | — | Default sender address, e.g. `noreply@telemetryflow.id` |
| `SMTP_SECURE` | No | `false` | Use TLS (`true` for port 465) |
| `APP_URL` | Yes | — | Base URL used to build links in emails, e.g. `https://app.telemetryflow.id` |
| `APP_NAME` | No | `TelemetryFlow` | Brand name inserted into email copy |

### Example `.env` block

```dotenv
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@mg.telemetryflow.id
SMTP_PASS=super-secret-pass
SMTP_FROM="TelemetryFlow <noreply@telemetryflow.id>"
SMTP_SECURE=false
APP_URL=https://app.telemetryflow.id
APP_NAME=TelemetryFlow
```

---

## Usage Examples

### Inject EmailService in any NestJS service

```typescript
import { Injectable } from '@nestjs/common';
import { EmailService } from '@/modules/notification';

@Injectable()
export class AlertNotificationService {
  constructor(private readonly emailService: EmailService) {}

  async notifyOnAlertFired(
    recipient: string,
    alertName: string,
    severity: string,
    description: string,
  ): Promise<void> {
    await this.emailService.sendAlertNotificationEmail(
      recipient,
      alertName,
      severity,
      description,
      '99',     // currentValue
      '95',     // threshold
      new Date().toISOString(),
      'https://app.telemetryflow.id/alerting',
    );
  }
}
```

### Dispatch via channel from another module

```typescript
import { Injectable } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { SendNotificationCommand } from '@/modules/notification';

@Injectable()
export class AlertRoutingService {
  constructor(private readonly commandBus: CommandBus) {}

  async routeAlert(
    organizationId: string,
    channelId: string,
    channelType: 'slack' | 'pagerduty' | 'teams' | 'webhook' | 'email',
    alertName: string,
    body: string,
  ): Promise<void> {
    await this.commandBus.execute(
      new SendNotificationCommand(
        organizationId,
        channelId,
        channelType,
        `[ALERT] ${alertName}`,
        body,
        undefined,
        undefined,
        { source: 'AlertRoutingService' },
      ),
    );
  }
}
```

### Create a Slack channel via REST

```bash
curl -X POST https://app.telemetryflow.id/api/v2/notifications/channels \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Ops Slack #incidents",
    "type": "slack",
    "config": { "webhookUrl": "https://hooks.slack.com/services/T.../B.../xyz" },
    "enabled": true
  }'
```

### Send a notification via REST

```bash
curl -X POST https://app.telemetryflow.id/api/v2/notifications/send \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "channelId": "a1b2c3d4-e5f6-...",
    "channelType": "slack",
    "subject": "[CRITICAL] Disk 95% full on db-01",
    "body": "Disk usage on db-01 has reached 95%. Immediate action required.",
    "metadata": { "alertId": "alr-001", "host": "db-01" }
  }'
```

---

## Testing

Tests live in `__tests__/` at the module root. The project uses Jest with `ts-jest`.

### Run tests

```bash
# All tests in this module
pnpm test --testPathPattern="notification"

# Watch mode
pnpm test --watch --testPathPattern="notification"

# With coverage
pnpm test:cov --testPathPattern="notification"
```

### Test files

| File | Coverage Target |
|---|---|
| `email-service.spec.ts` | `domain/services/EmailService` — template rendering, all email methods |
| `notification-channel.repository.spec.ts` | `infrastructure/repositories/NotificationChannelRepository` — CRUD + filters |
| `smtp-provider.spec.ts` | `infrastructure/providers/SMTPEmailProvider` — Nodemailer integration |
| `SendNotificationHandler.spec.ts` | `application/handlers/SendNotificationHandler` — dispatch, logging, error paths |
| `CreateNotificationChannelHandler.spec.ts` | `application/handlers/CreateNotificationChannelHandler` — conflict check, save |
| `NotificationController.spec.ts` | `presentation/Notification.controller.ts` — route delegation |

### Coverage targets

| Layer | Target |
|---|---|
| Domain | 95% |
| Application (handlers) | 90% |
| Infrastructure (repositories) | 85% |
| Presentation (controllers) | 85% |

---

## Error Handling

| Error | HTTP Code | Scenario |
|---|---|---|
| `NotFoundException` | 404 | Channel ID not found or belongs to a different org |
| `ConflictException` | 409 | Channel name already exists within the org |
| `BadRequestException` | 400 | Channel is disabled; unsupported channel type |
| `UnauthorizedException` | 401 | Missing or invalid JWT |
| `ForbiddenException` | 403 | Missing required permission |

Dispatch failures (SMTP timeout, webhook 5xx, PagerDuty rate limit) do **not** throw HTTP errors. The attempt is recorded in `notification_logs` with `status = 'failed'` and `error_message` populated. The API response still returns HTTP 200 with `{ status: 'failed' }` so callers can observe the outcome without catching exceptions.

---

## Security Considerations

1. **Channel config contains secrets.** `webhookUrl` and `integrationKey` values stored in `ntf_channels.config` (JSONB) should be encrypted at the database column level or via a secrets manager in production. Never log the raw config object.

2. **SMTP credentials.** `SMTP_PASS` must be loaded from environment variables or a vault. It must never be hardcoded or committed to source control.

3. **Permission gates.** All channel CRUD and send endpoints require specific permissions:
   - `notifications:read` — list/get
   - `notifications:create` — create
   - `notifications:update` — update
   - `notifications:delete` — delete
   - `notifications:send` — dispatch

4. **Org scoping.** All repository calls and handler lookups are scoped by `organizationId` from the JWT. Cross-org access is rejected with `NotFoundException` to avoid information disclosure.

5. **Webhook URL validation.** Future enhancement: validate that `webhookUrl` matches an allowed hostname allowlist before persisting, to prevent SSRF attacks via malicious webhook URLs.

6. **Rate limiting.** The `/send` endpoint should be rate-limited per organization to prevent channel abuse. Apply `ThrottlerGuard` at the controller or global level.
