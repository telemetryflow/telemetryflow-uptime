# Uptime Module - Data Flow Diagram

## Overview

This document describes the data flows within the Uptime Monitoring module, illustrating how data moves between components during monitoring operations.

## Level 0 - Context Diagram

```mermaid
flowchart TB
    subgraph External
        User([User/Admin])
        Target[Target Services]
        NotificationChannels[Notification Channels<br/>Email/Slack/Webhook]
        StatusPage[Status Page Module]
    end

    subgraph UptimeModule[Uptime Module]
        Core[Uptime Monitoring<br/>System]
    end

    User -->|Configure Monitors| Core
    User -->|View Status/Stats| Core
    Core -->|Check Health| Target
    Target -->|Check Results| Core
    Core -->|Send Alerts| NotificationChannels
    Core -->|Feed Status| StatusPage
```

## Level 1 - Main Processes

```mermaid
flowchart TB
    subgraph Presentation[Presentation Layer]
        API[REST API<br/>MonitorController]
    end

    subgraph Application[Application Layer]
        MonitorService[Monitor<br/>Service]
        CheckScheduler[Check<br/>Scheduler]
        CheckExecutor[Check<br/>Executor]
        StatsCalculator[Stats<br/>Calculator]
        AlertService[Alert<br/>Service]
    end

    subgraph Infrastructure[Infrastructure Layer]
        MonitorRepo[(Monitor<br/>Repository)]
        CheckRepo[(Check<br/>Repository)]
        CheckWorkers[Check Workers<br/>Multi-Region]
    end

    subgraph External[External]
        Targets[Target<br/>Services]
        Notifications[Notification<br/>Channels]
    end

    API --> MonitorService
    MonitorService --> MonitorRepo
    MonitorService --> CheckScheduler

    CheckScheduler --> CheckExecutor
    CheckExecutor --> CheckWorkers
    CheckWorkers --> Targets
    Targets --> CheckWorkers
    CheckWorkers --> CheckRepo
    CheckWorkers --> AlertService

    AlertService --> Notifications

    StatsCalculator --> CheckRepo
    StatsCalculator --> MonitorRepo

    API --> StatsCalculator
```

## Level 2 - Monitor Management Flow

```mermaid
flowchart TB
    subgraph CreateMonitor[Create Monitor Flow]
        C1[Receive Create Request]
        C2[Validate Configuration]
        C3[Check Organization Limits]
        C4[Create Monitor Entity]
        C5[Schedule First Check]
        C6[Return Monitor Details]

        C1 --> C2 --> C3 --> C4 --> C5 --> C6
    end

    subgraph UpdateMonitor[Update Monitor Flow]
        U1[Receive Update Request]
        U2[Validate Changes]
        U3[Update Monitor Entity]
        U4[Reschedule if Interval Changed]
        U5[Return Updated Monitor]

        U1 --> U2 --> U3 --> U4 --> U5
    end

    subgraph DeleteMonitor[Delete Monitor Flow]
        D1[Receive Delete Request]
        D2[Cancel Scheduled Checks]
        D3[Archive Check History]
        D4[Delete Monitor Entity]
        D5[Return Confirmation]

        D1 --> D2 --> D3 --> D4 --> D5
    end
```

## Level 2 - Check Execution Flow

```mermaid
flowchart TB
    subgraph Scheduler[Check Scheduler]
        S1[Query Due Monitors]
        S2[Distribute to Workers]
        S3[Update next_check_at]
    end

    subgraph Executor[Check Executor]
        E1[Receive Check Job]
        E2{Determine<br/>Check Type}
        E3[HTTP Check]
        E4[TCP/UDP Check]
        E5[DNS Check]
        E6[Database Check]
        E7[gRPC Check]
        E8[Other Checks]
        E9[Record Timing]
        E10[Evaluate Result]
    end

    subgraph ResultProcessor[Result Processor]
        R1[Save Check Result]
        R2{Status<br/>Changed?}
        R3[Update Monitor Status]
        R4{Should<br/>Alert?}
        R5[Trigger Alert]
        R6[Update Stats Cache]
    end

    S1 --> S2 --> S3
    S2 --> E1

    E1 --> E2
    E2 -->|HTTP/HTTPS| E3
    E2 -->|TCP/UDP| E4
    E2 -->|DNS| E5
    E2 -->|Database| E6
    E2 -->|gRPC| E7
    E2 -->|Other| E8

    E3 & E4 & E5 & E6 & E7 & E8 --> E9 --> E10

    E10 --> R1 --> R2
    R2 -->|Yes| R3 --> R4
    R2 -->|No| R4
    R4 -->|Yes| R5 --> R6
    R4 -->|No| R6
```

## Level 2 - HTTP Check Details

```mermaid
flowchart TB
    subgraph HTTPCheck[HTTP Check Execution]
        H1[Build Request]
        H2[Add Headers/Auth]
        H3[Execute Request]
        H4[Capture Timing]
        H5{Check SSL?}
        H6[Validate SSL Cert]
        H7[Check Status Code]
        H8{Keyword<br/>Match?}
        H9[Validate Keywords]
        H10{JSON Query?}
        H11[Validate JSON Path]
        H12[Aggregate Results]
        H13[Return Check Result]
    end

    H1 --> H2 --> H3 --> H4 --> H5
    H5 -->|Yes| H6 --> H7
    H5 -->|No| H7
    H7 --> H8
    H8 -->|Yes| H9 --> H10
    H8 -->|No| H10
    H10 -->|Yes| H11 --> H12
    H10 -->|No| H12
    H12 --> H13

    subgraph Timing[Timing Breakdown]
        T1[DNS Lookup]
        T2[TCP Connect]
        T3[TLS Handshake]
        T4[Time to First Byte]
        T5[Content Transfer]
        T6[Total Time]
    end
```

## Level 2 - Alert Flow

```mermaid
flowchart TB
    subgraph AlertEvaluation[Alert Evaluation]
        A1[Receive Check Result]
        A2{Check<br/>Failed?}
        A3[Increment Failure Count]
        A4{Failures >=<br/>Threshold?}
        A5[Create Incident]
        A6[Reset Failure Count]
        A7{Was<br/>Down?}
        A8[Create Recovery Event]
    end

    subgraph AlertDispatch[Alert Dispatch]
        D1[Load Notification Config]
        D2[Get Alert Channels]
        D3[Format Alert Message]
        D4[Send to Each Channel]
        D5[Log Alert History]
    end

    A1 --> A2
    A2 -->|Yes| A3 --> A4
    A2 -->|No| A6 --> A7
    A4 -->|Yes| A5 --> D1
    A4 -->|No| A1
    A7 -->|Yes| A8 --> D1
    A7 -->|No| A1

    D1 --> D2 --> D3 --> D4 --> D5
```

## Level 2 - Statistics Calculation

```mermaid
flowchart TB
    subgraph StatsQuery[Statistics Query Flow]
        Q1[Receive Stats Request]
        Q2[Determine Time Range]
        Q3{Cache<br/>Available?}
        Q4[Return Cached Stats]
        Q5[Query Check History]
        Q6[Calculate Uptime %]
        Q7[Calculate Response Times]
        Q8[Count Incidents]
        Q9[Cache Results]
        Q10[Return Statistics]
    end

    Q1 --> Q2 --> Q3
    Q3 -->|Yes| Q4
    Q3 -->|No| Q5 --> Q6 --> Q7 --> Q8 --> Q9 --> Q10

    subgraph Calculations[Calculations]
        C1["Uptime % = (success / total) * 100"]
        C2["Avg Response = sum(response_time) / count"]
        C3["P95 = percentile(response_time, 0.95)"]
        C4["P99 = percentile(response_time, 0.99)"]
    end
```

## Multi-Region Check Distribution

```mermaid
flowchart TB
    subgraph Scheduler[Central Scheduler]
        S[Check Scheduler]
    end

    subgraph Regions[Check Regions]
        R1[US-East Worker]
        R2[US-West Worker]
        R3[EU-West Worker]
        R4[AP-Southeast Worker]
    end

    subgraph Aggregation[Result Aggregation]
        A[Aggregate Results]
        V{All Regions<br/>Agree?}
        UP[Mark as UP]
        DOWN[Mark as DOWN]
        DEGRADED[Mark as DEGRADED]
    end

    S -->|Distribute| R1 & R2 & R3 & R4
    R1 & R2 & R3 & R4 -->|Results| A
    A --> V
    V -->|All Success| UP
    V -->|All Failure| DOWN
    V -->|Mixed| DEGRADED
```

## Data Store Interactions

```mermaid
flowchart LR
    subgraph Application
        MS[Monitor Service]
        CS[Check Service]
        SS[Stats Service]
    end

    subgraph Database[PostgreSQL]
        M[("uptime_monitors")]
        G[("uptime_monitor_groups")]
        C[("uptime_checks")]
    end

    subgraph Cache[Redis Cache]
        RC[Check Results Cache]
        SC[Stats Cache]
        LC[Lock/Dedup]
    end

    MS <-->|CRUD| M
    MS <-->|CRUD| G
    CS -->|Insert| C
    CS <-->|Recent Checks| RC
    CS <-->|Prevent Duplicates| LC
    SS <-->|Query| C
    SS <-->|Cache Stats| SC
```

## Integration Points

```mermaid
flowchart TB
    subgraph UptimeModule[Uptime Module]
        M[Monitor Service]
        A[Alert Service]
    end

    subgraph StatusPageModule[Status Page Module]
        SP[Status Page Service]
    end

    subgraph NotificationModule[Notification Module]
        N[Notification Service]
    end

    subgraph SubscriptionModule[Subscription Module]
        U[Usage Tracker]
    end

    M -->|Monitor Status Feed| SP
    M -->|Track Monitor Count| U
    A -->|Send Alerts| N
    A -->|Create Incidents| SP
```
