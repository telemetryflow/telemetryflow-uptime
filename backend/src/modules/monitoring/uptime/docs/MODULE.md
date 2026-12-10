# Uptime Monitoring Module

## Overview

The Uptime module provides comprehensive uptime monitoring capabilities for TelemetryFlow. It supports 24+ monitor types including HTTP, TCP, DNS, gRPC, database connections, message queues, and cloud services. The module enables organizations to monitor their infrastructure and services with configurable check intervals, alerting, and detailed metrics.

## Features

### Monitor Types

```mermaid
graph LR
    subgraph MonitorTypes[24+ Monitor Types]
        subgraph Network
            HTTP[HTTP/HTTPS]
            TCP[TCP]
            UDP[UDP]
            Ping[Ping - ICMP]
            DNS[DNS]
        end

        subgraph Web
            HTTPKeyword[HTTP with<br/>keyword matching]
            JSONQuery[JSON query<br/>validation]
            SSL[SSL certificate<br/>monitoring]
        end

        subgraph Database
            PostgreSQL[PostgreSQL]
            MySQL[MySQL]
            MongoDB[MongoDB]
            Redis[Redis]
            Cassandra[Cassandra]
            Elasticsearch[Elasticsearch]
        end

        subgraph MessageQueues[Message Queues]
            Kafka[Kafka]
            RabbitMQ[RabbitMQ]
        end

        subgraph Protocols
            gRPC[gRPC]
            SMTP[SMTP]
            POP3[POP3]
            IMAP[IMAP]
        end

        subgraph Cloud
            Docker[Docker container]
            K8s[Kubernetes pod]
            CloudWatch[AWS CloudWatch]
        end

        subgraph Custom
            Script[Custom script]
            GameServer[Game server]
            Push[Push-based]
        end
    end
```

| Category           | Types                                                                         |
| ------------------ | ----------------------------------------------------------------------------- |
| **Network**        | HTTP/HTTPS, TCP, UDP, Ping (ICMP), DNS                                        |
| **Web**            | HTTP with keyword matching, JSON query validation, SSL certificate monitoring |
| **Database**       | PostgreSQL, MySQL, MongoDB, Redis, Cassandra, Elasticsearch                   |
| **Message Queues** | Kafka, RabbitMQ                                                               |
| **Protocols**      | gRPC, SMTP, POP3, IMAP                                                        |
| **Cloud**          | Docker container, Kubernetes pod, AWS CloudWatch                              |
| **Custom**         | Custom script, Game server, Push-based                                        |

### Core Capabilities

- **Multi-Protocol Monitoring**: Support for 24+ protocol types
- **Flexible Intervals**: Check intervals from 30 seconds to 24 hours
- **Authentication**: Basic Auth, Bearer Token, API Key, OAuth2, Certificate-based
- **SSL Monitoring**: Certificate expiry tracking with configurable alerts
- **Keyword Matching**: Content validation with positive/negative keyword matching
- **JSON Validation**: JSONPath query-based response validation
- **Response Time Tracking**: P50, P95, P99 latency percentiles
- **Monitor Groups**: Organize monitors into logical groups
- **Multi-Region Checks**: Support for distributed monitoring from multiple locations

### Monitoring Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Pending: Create Monitor
    Pending --> Up: First Successful Check
    Pending --> Down: First Failed Check

    Up --> Degraded: Partial Failures
    Up --> Down: Consecutive Failures >= Threshold

    Degraded --> Up: All Checks Pass
    Degraded --> Down: Consecutive Failures >= Threshold

    Down --> Up: Recovery Check Passes
    Down --> Degraded: Partial Recovery

    Up --> Paused: User Pauses
    Down --> Paused: User Pauses
    Degraded --> Paused: User Pauses
    Pending --> Paused: User Pauses

    Paused --> Pending: User Resumes

    Up --> [*]: Delete Monitor
    Down --> [*]: Delete Monitor
    Degraded --> [*]: Delete Monitor
    Paused --> [*]: Delete Monitor
    Pending --> [*]: Delete Monitor

    note right of Down
        Alert triggered when
        failures >= threshold
    end note

    note right of Up
        Recovery notification
        sent on transition
    end note
```

## Architecture

### Domain Model

```mermaid
graph TB
    subgraph UptimeModule[Uptime Module]
        subgraph Aggregates
            Monitor[Monitor - Root Aggregate]
            MonitorGroup[MonitorGroup]
            UptimeCheck[UptimeCheck]

            Monitor --> MonitorType[MonitorType<br/>24+ types]
            Monitor --> MonitorStatus[MonitorStatus<br/>up, down, degraded,<br/>paused, pending]
            Monitor --> Configs[Configs]

            Configs --> HttpConfig[HttpConfig]
            Configs --> DnsConfig[DnsConfig]
            Configs --> DatabaseConfig[DatabaseConfig]
            Configs --> AuthConfig[AuthConfig<br/>basic, bearer,<br/>apikey, oauth2, cert]
            Configs --> SslConfig[SslConfig<br/>expiry monitoring]
            Configs --> NotificationConfig[NotificationConfig<br/>channels, thresholds]

            MonitorGroup --> GroupDesc[Groups monitors<br/>for organization]

            UptimeCheck --> CheckStatus[CheckStatus<br/>success, failure,<br/>timeout, error]
            UptimeCheck --> CheckTiming[CheckTiming<br/>dns, connect, tls,<br/>ttfb, transfer, total]
            UptimeCheck --> SslInfo[SslInfo<br/>certificate details]
        end

        subgraph Infrastructure
            Persistence[Persistence<br/>TypeORM/PostgreSQL]
            Repositories[Repositories<br/>Monitor, MonitorGroup,<br/>UptimeCheck]
            Migrations[Migrations]
        end

        subgraph Presentation
            MonitorController[MonitorController<br/>REST API]
        end
    end
```

### Module Structure

```mermaid
graph TB
    subgraph uptime[uptime/]
        subgraph domain[domain/]
            subgraph aggregates[aggregates/]
                Monitor[Monitor.ts<br/>Monitor configuration<br/>and settings]
                MonitorGroup[MonitorGroup.ts<br/>Monitor grouping]
                UptimeCheck[UptimeCheck.ts<br/>Individual check results]
            end

            subgraph repositories[repositories/]
                IUptimeRepository[IUptimeRepository.ts<br/>Repository interfaces]
            end
        end

        subgraph infrastructure[infrastructure/]
            subgraph persistence[persistence/]
                subgraph entities[entities/]
                    MonitorEntity[Monitor.entity.ts]
                    MonitorGroupEntity[MonitorGroup.entity.ts]
                end

                subgraph migrations[migrations/]
                    subgraph postgresql[postgresql/]
                        Migration[1719000000001-<br/>CreateUptimeTables.ts]
                    end
                end
            end
        end

        subgraph presentation[presentation/]
            subgraph controllers[controllers/]
                MonitorController[Monitor.controller.ts]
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

        UptimeModule[uptime.module.ts]
        Index[index.ts]
    end
```

## Monitor Configuration

### HTTP Monitor Example

```typescript
const httpMonitor: Monitor = {
  name: "API Health Check",
  type: MonitorType.HTTP,
  url: "https://api.telemetryflow.id/health",
  interval: 60, // seconds
  timeout: 30000, // milliseconds
  retries: 3,
  httpConfig: {
    method: "GET",
    expectedStatusCodes: [200, 201],
    followRedirects: true,
    maxRedirects: 5,
    validateSsl: true,
  },
  keywordConfig: {
    type: "contains",
    keywords: ["healthy", "ok"],
    caseSensitive: false,
  },
  sslConfig: {
    checkExpiry: true,
    expiryThresholdDays: 30,
    notifyOnExpiry: true,
  },
  notificationConfig: {
    channels: ["email", "slack"],
    alertAfterFailures: 3,
    notifyOnRecovery: true,
  },
};
```

### Database Monitor Example

```typescript
const databaseMonitor: Monitor = {
  name: "PostgreSQL Primary",
  type: MonitorType.POSTGRES,
  interval: 30,
  timeout: 10000,
  databaseConfig: {
    connectionString: "postgresql://...",
    query: "SELECT 1",
    expectedValue: "1",
    maxConnections: 5,
  },
};
```

## API Endpoints

| Method | Endpoint               | Description            |
| ------ | ---------------------- | ---------------------- |
| GET    | `/monitors`            | List all monitors      |
| POST   | `/monitors`            | Create a new monitor   |
| GET    | `/monitors/:id`        | Get monitor details    |
| PUT    | `/monitors/:id`        | Update a monitor       |
| DELETE | `/monitors/:id`        | Delete a monitor       |
| POST   | `/monitors/:id/pause`  | Pause monitoring       |
| POST   | `/monitors/:id/resume` | Resume monitoring      |
| GET    | `/monitors/:id/checks` | Get check history      |
| GET    | `/monitors/:id/stats`  | Get uptime statistics  |
| GET    | `/groups`              | List monitor groups    |
| POST   | `/groups`              | Create a monitor group |
| PUT    | `/groups/:id`          | Update a monitor group |
| DELETE | `/groups/:id`          | Delete a monitor group |

## Uptime Statistics

The module calculates and tracks:

- **Uptime Percentage**: Rolling 24h, 7d, 30d, 90d calculations
- **Response Time**: Average, P50, P95, P99 latencies
- **Incident Tracking**: Current incident count, total incidents
- **Last Check**: Timestamp and status of most recent check

## Integration Points

```mermaid
graph TB
    subgraph UptimeModule[Uptime Module]
        Monitor[Monitor Service]
        Alert[Alert Service]
        Stats[Stats Service]
    end

    subgraph StatusPageModule[Status Page Module]
        SP[Status Page Service]
        Incidents[Incident Management]
    end

    subgraph NotificationModule[Notification Module]
        N[Notification Service]
        Channels[Email/Slack/Webhook<br/>Channels]
    end

    subgraph SubscriptionModule[Subscription Module]
        U[Usage Tracker]
        Limits[Monitor Count Limits]
    end

    subgraph External[External Systems]
        Targets[Target Services<br/>Being Monitored]
    end

    Monitor -->|Monitor Status Feed| SP
    Monitor -->|Track Monitor Count| U
    Monitor -->|Check Health| Targets
    Targets -->|Check Results| Monitor

    Alert -->|Send Alerts| N
    Alert -->|Create Incidents| Incidents
    N -->|Deliver| Channels

    Stats -->|Uptime Metrics| SP

    U -->|Enforce| Limits
    Limits -.->|Limit Check| Monitor
```

- **Notification Module**: Sends alerts via configured channels
- **Status Page Module**: Feeds monitor status to public status pages
- **Subscription Module**: Usage tracking for monitor count limits

## Database Tables

- `uptime_monitors`: Monitor configurations
- `uptime_monitor_groups`: Monitor grouping
- `uptime_checks`: Individual check results (time-series data)

See [ERD.md](./ERD.md) for detailed entity relationships.

## Related Documentation

- [ERD.md](./ERD.md) - Entity Relationship Diagram
- [DFD.md](./DFD.md) - Data Flow Diagram
- [openapi.yaml](./api/openapi.yaml) - API Specification
