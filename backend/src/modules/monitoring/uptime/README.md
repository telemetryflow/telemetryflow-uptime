# Uptime Monitoring Module

## Overview

The Uptime Monitoring module provides continuous availability checking for external and internal endpoints. It supports HTTP/HTTPS checks with keyword matching, TCP port probing, ICMP ping (HTTP HEAD fallback), DNS record resolution, and SSL certificate expiry monitoring. The module operates with a scheduled checker that runs every 60 seconds, processes each due monitor in a configurable concurrency pool, records check results in ClickHouse for time-series analytics, and dispatches notifications via the Notification module when monitors transition to DOWN, DEGRADED, or UP (recovery) states.

## Architecture

The module follows the DDD/CQRS architecture mandated by the platform:

```
uptime/
├── domain/
│   ├── aggregates/
│   │   ├── Monitor.ts          # Monitor aggregate root (status machine)
│   │   └── UptimeCheck.ts      # Check result value object with timing breakdown
│   ├── repositories/
│   │   └── IMonitorRepository.ts
│   └── services/
│       └── UptimeCheckService.ts
├── application/
│   ├── commands/               # CreateMonitor, UpdateMonitor, DeleteMonitor, PauseMonitor, ResumeMonitor
│   ├── handlers/               # Command handlers (CQRS write side)
│   └── queries/                # ClickHouse-backed read queries
├── infrastructure/
│   ├── checkers/
│   │   └── HttpChecker.ts      # HTTP, TCP, PING, DNS, SSL_CERTIFICATE implementations
│   ├── persistence/
│   │   ├── MonitorRepository.ts
│   │   ├── migrations/
│   │   │   ├── postgresql/     # Monitor config tables (range 1719*)
│   │   │   └── clickhouse/     # Uptime check results time-series table
│   │   └── seeds/
│   ├── schedulers/
│   │   └── UptimeChecker.scheduler.ts   # Cron-driven check loop + notification dispatch
│   └── processors/
│       └── uptime-check.processor.ts    # BullMQ queue consumer
└── presentation/
    └── controllers/
        └── Monitor.controller.ts        # REST API: /api/v2/uptime/monitors
```

## Domain Model

### Monitor Aggregate

The `Monitor` aggregate root is the central entity. Its status machine drives all business logic:

```
PENDING → UP (first successful check)
PENDING → DOWN (first failed check after retries)
UP → DOWN (consecutive failures reach retry threshold)
UP → DEGRADED (response time > timeout * 800ms)
DOWN → UP (check succeeds again)
DEGRADED → DOWN (response time still exceeds threshold)
ANY → PAUSED (manual pause)
PAUSED → UP/DOWN (resume triggers next check)
```

Key properties:

| Property | Type | Description |
|----------|------|-------------|
| `id` | UUID | Unique monitor identifier |
| `name` | string | Human-readable label |
| `url` | string | Target URL, hostname, or host:port for TCP checks |
| `type` | MonitorType | HTTP, HTTPS, TCP, PING, DNS, SSL_CERTIFICATE, KEYWORD, JSON_QUERY |
| `status` | MonitorStatus | PENDING, UP, DOWN, DEGRADED, PAUSED |
| `interval` | number | Check frequency in seconds (default: 60) |
| `timeout` | number | Request timeout in seconds (default: 30) |
| `retries` | number | Consecutive failures before DOWN (default: 3) |
| `consecutiveDownCount` | number | Counter driving retry logic |
| `lastStatusChange` | Date | Timestamp of last UP→DOWN or DOWN→UP transition |
| `nextCheckAt` | Date | When the monitor is next due for a check |
| `organizationId` | string | Multi-tenancy isolation key |

### Status Transitions

```mermaid
stateDiagram-v2
    [*] --> PENDING: Monitor created
    PENDING --> UP: first check succeeds
    PENDING --> DOWN: retries exhausted on first check
    UP --> DEGRADED: response time > 80% of timeout
    UP --> DOWN: consecutive failures >= retries
    DEGRADED --> DOWN: consecutive failures >= retries
    DEGRADED --> UP: response within acceptable time
    DOWN --> UP: check succeeds
    UP --> PAUSED: manual pause
    DOWN --> PAUSED: manual pause
    DEGRADED --> PAUSED: manual pause
    PAUSED --> UP: resume (next check succeeds)
    PAUSED --> DOWN: resume (next check fails)
```

### MonitorType Enum

| Value | Description | Check Method |
|-------|-------------|--------------|
| `HTTP` | Unencrypted HTTP endpoint | `performHttpCheck()` |
| `HTTPS` | HTTPS with optional SSL validation | `performHttpCheck()` with TLS |
| `TCP` | Raw TCP port probe | `performTcpCheck()` — net.Socket connect |
| `PING` | ICMP ping (fallback: HTTP HEAD) | `performPingCheck()` |
| `DNS` | DNS record resolution (A/AAAA/MX/TXT/CNAME/NS/PTR) | `performDnsCheck()` — Node dns/promises |
| `SSL_CERTIFICATE` | SSL cert expiry within threshold | `performSslCertificateCheck()` — TLS connect |
| `KEYWORD` | HTTP response body contains keyword | `performHttpCheck()` with body assertion |
| `JSON_QUERY` | HTTP JSON response field matches expected | `performHttpCheck()` with JSON path assertion |

### UptimeCheck Value Object

Captures each individual check result:

```typescript
interface CheckTiming {
  dns: number;        // DNS resolution ms
  tcp: number;        // TCP connect ms
  tls: number;        // TLS handshake ms
  firstByte: number;  // Time to first byte ms
  download: number;   // Download complete ms
  total: number;      // Total elapsed ms
}

interface SslInfo {
  issuer: string;
  subject: string;
  validFrom: Date;
  validTo: Date;
  daysUntilExpiry: number;
  isValid: boolean;
}
```

## Database Schema

### PostgreSQL Tables (range 1719*)

```mermaid
erDiagram
    monitors {
        uuid id PK
        varchar name
        text url
        varchar type
        varchar status
        int interval_seconds
        int timeout_seconds
        int retries
        int consecutive_down_count
        jsonb http_config
        jsonb ssl_config
        jsonb notification_config
        text[] tags
        uuid group_id FK
        timestamptz last_checked_at
        timestamptz last_status_change
        timestamptz next_check_at
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    monitor_groups {
        uuid id PK
        varchar name
        text description
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    monitors ||--o| monitor_groups : "belongs to"
```

### ClickHouse Tables (range 1719*)

```
uptime_checks (MergeTree, TTL 90d)
├── check_id UUID
├── monitor_id UUID
├── organization_id UUID
├── status String (SUCCESS/FAILURE/TIMEOUT/ERROR)
├── response_time_ms Float64
├── status_code Nullable(Int32)
├── message Nullable(String)
├── error Nullable(String)
├── timestamp DateTime64(3)
├── ip_address Nullable(String)
├── region Nullable(String)
├── dns_ms, tcp_ms, tls_ms, first_byte_ms, download_ms Float64 (timing breakdown)
├── ssl_issuer, ssl_subject Nullable(String)
├── ssl_valid_to, ssl_valid_from Nullable(DateTime64)
├── ssl_days_until_expiry Nullable(Int32)
└── ssl_is_valid Nullable(UInt8)

uptime_daily_stats (AggregatingMergeTree, TTL 365d)
├── date Date
├── monitor_id UUID
├── organization_id UUID
├── total_checks UInt64
├── successful_checks UInt64
├── uptime_percentage Float64
├── avg_response_time_ms Float64
├── min_response_time_ms Float64
└── max_response_time_ms Float64
```

## Check Runner Architecture

```mermaid
flowchart TD
    Cron["@Cron every 60s"] --> FindDue["Find due monitors\n(nextCheckAt <= now)"]
    FindDue --> Pool["Process in parallel\n(concurrency=10)"]
    Pool --> Check["HttpChecker.check(monitor)"]
    Check --> |HTTP/HTTPS/KEYWORD/JSON_QUERY| HTTP["performHttpCheck()"]
    Check --> |TCP| TCP["performTcpCheck()"]
    Check --> |PING| PING["performPingCheck()"]
    Check --> |DNS| DNS["performDnsCheck()"]
    Check --> |SSL_CERTIFICATE| SSL["performSslCertificateCheck()"]
    HTTP --> Result["CheckResult"]
    TCP --> Result
    PING --> Result
    DNS --> Result
    SSL --> Result
    Result --> Domain["monitor.recordCheckResult()"]
    Domain --> Status{"Status changed?"}
    Status --> |Yes| Notify["dispatchNotification()"]
    Status --> |Yes or No| SavePG["Save monitor (PostgreSQL)"]
    SavePG --> SaveCH["Save check (ClickHouse)"]
    Notify --> NotifService["NotificationChannelService\n.sendAlertNotification()"]
```

## CQRS Commands

### CreateMonitorCommand

Creates a new monitor in PENDING state.

**Fields:**
- `organizationId` — tenant isolation
- `name` — display label
- `url` — target endpoint
- `type` — MonitorType (default: HTTPS)
- `description` — optional description
- `interval` — check frequency in seconds (default: 60)
- `timeout` — request timeout in seconds (default: 30)
- `retries` — failure threshold (default: 3)
- `httpConfig` — HTTP-specific settings (method, headers, body, expectedStatusCodes, keyword)
- `notificationChannels` — channel IDs to alert
- `tags` — string labels
- `groupId` — monitor group UUID
- `sslConfig` — SSL check settings (expiryThresholdDays)
- `metadata` — arbitrary extra data

**HTTP type defaults:** If `httpConfig` is omitted for HTTP/HTTPS monitors, the handler defaults to GET method with `expectedStatusCodes: [200]`.

### UpdateMonitorCommand

Updates any field on an existing monitor. Uses `monitor.update()` domain method which produces an immutable updated aggregate.

### DeleteMonitorCommand

Soft-deletes a monitor (sets `deleted_at`). Does not destroy ClickHouse history.

### PauseMonitorCommand

Transitions monitor to PAUSED status. Check scheduler skips PAUSED monitors.

### ResumeMonitorCommand

Transitions monitor from PAUSED back to UP/DOWN on next check cycle.

## CQRS Queries

All query handlers target ClickHouse for analytics data and PostgreSQL for configuration data.

| Query | Data Source | Description |
|-------|-------------|-------------|
| `QueryUptimeMonitors` | PostgreSQL | List/search monitors with pagination |
| `GetUptimeMonitorById` | PostgreSQL | Single monitor config |
| `GetUptimeMonitorStats` | ClickHouse | Uptime %, avg response time over period |
| `GetUptimeMonitorChecks` | ClickHouse | Raw check history with pagination |
| `GetUptimeMonitorDailyStats` | ClickHouse | Daily aggregated stats |
| `GetUptimeMonitorHourlyStats` | ClickHouse | Hourly aggregated stats |
| `GetUptimeMonitorSSLTrend` | ClickHouse | SSL certificate expiry trend over time |
| `GetUptimeSSLSummary` | ClickHouse | SSL expiry status across all HTTPS monitors |

## REST API

Base path: `/api/v2/uptime/monitors`

Authentication: Bearer JWT token required (except SSL summary public endpoint).

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| GET | `/` | `uptime:read` | List monitors with optional filters |
| POST | `/` | `uptime:create` | Create a new monitor |
| GET | `/:id` | `uptime:read` | Get monitor by ID |
| PUT | `/:id` | `uptime:update` | Update monitor configuration |
| DELETE | `/:id` | `uptime:delete` | Soft-delete monitor |
| POST | `/:id/pause` | `uptime:update` | Pause monitor |
| POST | `/:id/resume` | `uptime:update` | Resume paused monitor |
| GET | `/:id/checks` | `uptime:read` | Get check history |
| GET | `/:id/stats` | `uptime:read` | Get uptime statistics |
| GET | `/:id/daily-stats` | `uptime:read` | Get daily aggregated stats |
| GET | `/:id/hourly-stats` | `uptime:read` | Get hourly aggregated stats |
| GET | `/:id/ssl-trend` | `uptime:read` | Get SSL certificate trend |
| GET | `/ssl/summary` | `uptime:read` | Get SSL expiry summary across all HTTPS monitors |
| POST | `/test` | `uptime:create` | Test a URL without saving a monitor |

### Create Monitor Request

```json
{
  "name": "TelemetryFlow API",
  "url": "https://api.telemetryflow.id/api/v2/health",
  "type": "https",
  "description": "Production API health check",
  "interval": 60,
  "timeout": 30,
  "retries": 3,
  "http_config": {
    "method": "GET",
    "expected_status_codes": [200],
    "follow_redirects": true
  },
  "ssl_config": {
    "verify_ssl": true,
    "expiry_threshold_days": 30
  },
  "notification_config": {
    "notify_on_down": true,
    "notify_on_recovery": true,
    "resend_interval_minutes": 60
  },
  "notification_channels": ["ch-uuid-1", "ch-uuid-2"],
  "tags": ["production", "api"]
}
```

### Monitor Response

```json
{
  "id": "mon-uuid",
  "name": "TelemetryFlow API",
  "url": "https://api.telemetryflow.id/api/v2/health",
  "type": "https",
  "status": "up",
  "interval": 60,
  "timeout": 30,
  "retries": 3,
  "consecutive_down_count": 0,
  "last_checked_at": "2026-07-01T10:00:00.000Z",
  "last_status_change": "2026-06-30T08:00:00.000Z",
  "next_check_at": "2026-07-01T10:01:00.000Z",
  "uptime_percentage": 99.97,
  "avg_response_time": 145,
  "organization_id": "org-uuid",
  "created_at": "2026-06-01T00:00:00.000Z",
  "updated_at": "2026-07-01T10:00:00.000Z"
}
```

## Notification Integration

When a monitor status changes, the scheduler calls `NotificationChannelService.sendAlertNotification()`:

```typescript
interface UptimeNotificationPayload {
  title: string;     // "[DOWN] API is unreachable" or "[UP] API recovered"
  message: string;   // Detailed message with consecutive count
  severity: "critical" | "warning" | "info";
  labels: {
    monitor_id: string;
    monitor_name: string;
    monitor_type: string;
    status: string;
    organization_id: string;
  };
  annotations: {
    monitor_url: string;
    consecutive_down: string;
  };
  startsAt: Date;
  endsAt?: Date;      // Set when status is UP (recovery)
  organizationId: string;
  fingerprint: string;  // "uptime-{monitor_id}" for deduplication
}
```

Notification rules:
- DOWN transition always triggers notifications to all configured channels
- DEGRADED transition triggers `warning` severity notifications
- UP (recovery) triggers notification only when `notifyOnRecovery: true`
- Persistent DOWN re-notifies when `resendIntervalMinutes` elapsed since `lastStatusChange`

## DNS Check Configuration

DNS monitors use the `dnsConfig` metadata field:

```json
{
  "type": "dns",
  "url": "telemetryflow.id",
  "metadata": {
    "dnsConfig": {
      "recordType": "A"
    }
  }
}
```

Supported record types: `A`, `AAAA`, `CNAME`, `MX`, `TXT`, `NS`, `PTR`.

DNS checks use Google Public DNS resolvers (8.8.8.8, 8.8.4.4) to bypass local resolver caching.

## SSL Certificate Check Configuration

SSL certificate monitors probe TLS directly:

```json
{
  "type": "ssl_certificate",
  "url": "https://api.telemetryflow.id",
  "ssl_config": {
    "expiry_threshold_days": 30
  }
}
```

Behavior:
- Opens a TLS connection on port 443 (or custom port from URL)
- Extracts `valid_to` from the peer certificate
- Returns FAILURE when `daysUntilExpiry <= expiryThresholdDays`
- Returns FAILURE when `daysUntilExpiry <= 0` (certificate expired)
- Returns SUCCESS when certificate is valid and has sufficient time remaining

## Testing

### Running Tests

```bash
# Unit tests for this module
cd backend
pnpm jest src/modules/monitoring/uptime --coverage

# All tests with coverage threshold enforcement
pnpm test:cov
```

### Test Files

| File | Coverage | Description |
|------|----------|-------------|
| `__tests__/Monitor.spec.ts` | Domain aggregate | Status machine, business methods, mutations |
| `__tests__/UptimeCheck.spec.ts` | Domain value object | Check result creation, timing, SSL info |
| `__tests__/CreateMonitorHandler.spec.ts` | Application handler | Monitor creation flow, HTTP defaults, error propagation |

### Coverage Targets

- Domain layer: ≥95%
- Application layer: ≥90%
- Infrastructure layer: ≥85%
- Presentation layer: ≥85%

### Key Test Scenarios

**Monitor status machine:**
```typescript
it('transitions UP → DOWN after consecutive failures exceed retry threshold', () => {
  const monitor = Monitor.create({ retries: 3, ... });
  monitor.recordCheckResult(true, 100);   // UP
  monitor.recordCheckResult(false, 0);    // still UP (retry 1)
  monitor.recordCheckResult(false, 0);    // still UP (retry 2)
  monitor.recordCheckResult(false, 0);    // DOWN (retry 3 exhausted)
  expect(monitor.status).toBe(MonitorStatus.DOWN);
});
```

**DEGRADED when slow response:**
```typescript
it('transitions to DEGRADED when response time > 80% of timeout', () => {
  const monitor = Monitor.create({ timeout: 30, ... });  // 30s = 30000ms
  monitor.recordCheckResult(true, 24001);  // 24001ms > 30000 * 0.8 = 24000ms
  expect(monitor.status).toBe(MonitorStatus.DEGRADED);
});
```

## Data Flow Diagram

```mermaid
flowchart LR
    FE["Frontend\n(Vue 3)"] --> |REST| API["Monitor.controller.ts\n/api/v2/uptime/monitors"]
    API --> |CommandBus| CmdHandlers["Command Handlers"]
    API --> |QueryBus| QueryHandlers["Query Handlers"]
    CmdHandlers --> |Write| PG[("PostgreSQL\nmonitors table")]
    QueryHandlers --> |Read config| PG
    QueryHandlers --> |Read analytics| CH[("ClickHouse\nuptime_checks")]
    
    Scheduler["UptimeChecker.scheduler.ts\n@Cron(60s)"] --> |Read due monitors| PG
    Scheduler --> |Check| Checker["HttpChecker\n(HTTP/TCP/DNS/SSL)"]
    Checker --> |Result| Domain["Monitor.recordCheckResult()"]
    Domain --> |Update status| PG
    Domain --> |Write check| CH
    Domain --> |Notify on transition| NotifSvc["NotificationChannelService"]
    NotifSvc --> |Alert| Email["Email"]
    NotifSvc --> |Alert| Slack["Slack/PagerDuty/etc"]
    
    Agent["TFO-Agent\n(internal monitors)"] --> |Metrics| OTEL["OTLP Collector"]
    OTEL --> CH
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `UPTIME_CHECK_CONCURRENCY` | `10` | Parallel checks per cron tick |
| `UPTIME_CHECK_INTERVAL_SECONDS` | `60` | Scheduler cron frequency |
| `RECAPTCHA_SECRET_KEY` | — | Optional reCAPTCHA v3 key for subscriber forms |
| `RECAPTCHA_MIN_SCORE` | `0.5` | Minimum reCAPTCHA score to accept |

## Multi-Tenancy

All monitors are scoped to `organization_id`. The check scheduler processes monitors across all organizations but isolates data and notifications per org. Seed data includes:

- 5 monitors for DevOps Cortex org (HTTP, HTTPS, TCP, DNS, SSL)
- 5 monitors for TelemetryFlow org (API endpoints, databases, queues)

## OpenAPI Reference

Swagger documentation is available at `/api/v2/docs` under the "Uptime Monitors" tag. Authentication: Bearer token in `Authorization` header.

Full schema definitions are auto-generated from `CreateMonitorDto`, `UpdateMonitorDto`, and response types annotated with `@ApiProperty`.
