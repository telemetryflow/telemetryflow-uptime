# Status Page Module - Data Flow Diagram

## Overview

This document describes the data flows within the Status Page module, illustrating how data moves between components during status page operations, incident management, and subscriber notifications.

## Level 0 - Context Diagram

```mermaid
flowchart TB
    subgraph External
        Admin([Admin User])
        Public([Public Visitor])
        Subscriber([Subscriber])
        UptimeModule[Uptime Module]
        NotificationService[Notification Service]
    end

    subgraph StatusPageModule[Status Page Module]
        Core[Status Page<br/>System]
    end

    Admin -->|Manage Pages/Incidents| Core
    Public -->|View Status| Core
    Subscriber -->|Subscribe/Unsubscribe| Core
    UptimeModule -->|Monitor Status| Core
    Core -->|Send Notifications| NotificationService
    NotificationService -->|Email Alerts| Subscriber
```

## Level 1 - Main Processes

```mermaid
flowchart TB
    subgraph Presentation[Presentation Layer]
        AdminAPI[Admin API<br/>StatusPageController]
        PublicAPI[Public API<br/>PublicStatusPageController]
    end

    subgraph Application[Application Layer]
        PageService[Status Page<br/>Service]
        IncidentService[Incident<br/>Service]
        SubscriberService[Subscriber<br/>Service]
        NotificationDispatcher[Notification<br/>Dispatcher]
        StatusCalculator[Status<br/>Calculator]
    end

    subgraph Infrastructure[Infrastructure Layer]
        PageRepo[(Status Page<br/>Repository)]
        IncidentRepo[(Incident<br/>Repository)]
        SubscriberRepo[(Subscriber<br/>Repository)]
    end

    subgraph External[External]
        UptimeMonitors[Uptime<br/>Monitors]
        EmailService[Email<br/>Service]
        DNSService[DNS<br/>Verification]
    end

    AdminAPI --> PageService
    AdminAPI --> IncidentService
    AdminAPI --> SubscriberService

    PublicAPI --> PageService
    PublicAPI --> IncidentService
    PublicAPI --> SubscriberService

    PageService --> PageRepo
    PageService --> StatusCalculator
    IncidentService --> IncidentRepo
    IncidentService --> NotificationDispatcher
    SubscriberService --> SubscriberRepo

    StatusCalculator --> UptimeMonitors
    NotificationDispatcher --> EmailService
    PageService --> DNSService
```

## Level 2 - Status Page Management Flow

```mermaid
flowchart TB
    subgraph CreatePage[Create Status Page Flow]
        C1[Receive Create Request]
        C2[Validate Configuration]
        C3[Generate Unique Slug]
        C4[Create Page Entity]
        C5[Initialize Branding]
        C6[Link Monitors]
        C7[Return Page Details]

        C1 --> C2 --> C3 --> C4 --> C5 --> C6 --> C7
    end

    subgraph UpdatePage[Update Status Page Flow]
        U1[Receive Update Request]
        U2[Validate Changes]
        U3[Update Configuration]
        U4{Monitors<br/>Changed?}
        U5[Recalculate Status]
        U6[Update Entity]
        U7[Return Updated Page]

        U1 --> U2 --> U3 --> U4
        U4 -->|Yes| U5 --> U6
        U4 -->|No| U6
        U6 --> U7
    end

    subgraph DeletePage[Delete Status Page Flow]
        D1[Receive Delete Request]
        D2[Check Active Incidents]
        D3[Archive Incident History]
        D4[Remove Subscribers]
        D5[Delete Page Entity]
        D6[Return Confirmation]

        D1 --> D2 --> D3 --> D4 --> D5 --> D6
    end
```

## Level 2 - Public Status Page Flow

```mermaid
flowchart TB
    subgraph PublicView[Public Status Page View]
        P1[Receive Page Request]
        P2{Page<br/>Public?}
        P3[Return 404]
        P4{Custom<br/>Domain?}
        P5[Verify Domain Match]
        P6[Load Page Config]
        P7[Fetch Monitor Statuses]
        P8[Calculate Overall Status]
        P9[Load Active Incidents]
        P10[Apply Branding]
        P11[Return Public View]

        P1 --> P2
        P2 -->|No| P3
        P2 -->|Yes| P4
        P4 -->|Yes| P5 --> P6
        P4 -->|No| P6
        P6 --> P7 --> P8 --> P9 --> P10 --> P11
    end

    subgraph HistoryView[History View Flow]
        H1[Receive History Request]
        H2[Determine Time Range]
        H3[Query Monitor History]
        H4[Calculate Daily Uptimes]
        H5[Format Response]
        H6[Return History Data]

        H1 --> H2 --> H3 --> H4 --> H5 --> H6
    end
```

## Level 2 - Incident Management Flow

```mermaid
flowchart TB
    subgraph CreateIncident[Create Incident Flow]
        I1[Receive Incident Request]
        I2[Validate Impact & Status]
        I3[Create Incident Entity]
        I4[Update Page Status]
        I5{Subscribers<br/>Exist?}
        I6[Queue Notifications]
        I7[Return Incident]

        I1 --> I2 --> I3 --> I4 --> I5
        I5 -->|Yes| I6 --> I7
        I5 -->|No| I7
    end

    subgraph UpdateIncident[Update Incident Flow]
        U1[Receive Update Request]
        U2{Status<br/>Changed?}
        U3[Add Update Entry]
        U4[Update Incident Status]
        U5[Recalculate Page Status]
        U6{Should<br/>Notify?}
        U7[Queue Notifications]
        U8[Return Updated Incident]

        U1 --> U2
        U2 -->|Yes| U3 --> U4 --> U5 --> U6
        U2 -->|No| U5
        U6 -->|Yes| U7 --> U8
        U6 -->|No| U8
    end

    subgraph ResolveIncident[Resolve Incident Flow]
        R1[Receive Resolve Request]
        R2[Add Resolution Update]
        R3[Set Status to Resolved]
        R4[Set resolved_at Timestamp]
        R5[Recalculate Page Status]
        R6[Notify Subscribers]
        R7[Return Resolved Incident]

        R1 --> R2 --> R3 --> R4 --> R5 --> R6 --> R7
    end
```

## Level 2 - Scheduled Maintenance Flow

```mermaid
flowchart TB
    subgraph ScheduleMaintenance[Schedule Maintenance Flow]
        S1[Receive Maintenance Request]
        S2[Validate Schedule]
        S3[Create Maintenance Incident]
        S4{Starts<br/>Soon?}
        S5[Notify Immediately]
        S6[Schedule Notification]
        S7[Return Maintenance]

        S1 --> S2 --> S3 --> S4
        S4 -->|< 24h| S5 --> S7
        S4 -->|> 24h| S6 --> S7
    end

    subgraph MaintenanceLifecycle[Maintenance Lifecycle]
        M1[Scheduled Maintenance]
        M2{Start Time<br/>Reached?}
        M3[Set Status: In Progress]
        M4[Update Page Status: Maintenance]
        M5[Notify: Maintenance Started]
        M6{End Time<br/>Reached?}
        M7[Set Status: Completed]
        M8[Recalculate Page Status]
        M9[Notify: Maintenance Completed]

        M1 --> M2
        M2 -->|Yes| M3 --> M4 --> M5 --> M6
        M2 -->|No| M1
        M6 -->|Yes| M7 --> M8 --> M9
        M6 -->|No| M6
    end
```

## Level 2 - Subscriber Flow

```mermaid
flowchart TB
    subgraph Subscribe[Subscribe Flow]
        S1[Receive Subscribe Request]
        S2[Validate Email Format]
        S3{Already<br/>Subscribed?}
        S4[Return Existing Status]
        S5[Generate Confirmation Token]
        S6[Create Subscriber Record]
        S7[Send Confirmation Email]
        S8[Return Pending Status]

        S1 --> S2 --> S3
        S3 -->|Yes| S4
        S3 -->|No| S5 --> S6 --> S7 --> S8
    end

    subgraph Confirm[Confirm Subscription Flow]
        C1[Receive Confirmation]
        C2[Validate Token]
        C3{Token<br/>Valid?}
        C4[Return Error]
        C5[Mark as Confirmed]
        C6[Clear Confirmation Token]
        C7[Set confirmed_at]
        C8[Return Success]

        C1 --> C2 --> C3
        C3 -->|No| C4
        C3 -->|Yes| C5 --> C6 --> C7 --> C8
    end

    subgraph Unsubscribe[Unsubscribe Flow]
        U1[Receive Unsubscribe]
        U2[Validate Unsubscribe Token]
        U3{Token<br/>Valid?}
        U4[Return Error]
        U5[Delete Subscriber]
        U6[Return Confirmation]

        U1 --> U2 --> U3
        U3 -->|No| U4
        U3 -->|Yes| U5 --> U6
    end
```

## Level 2 - Notification Dispatch Flow

```mermaid
flowchart TB
    subgraph NotificationDispatch[Notification Dispatch]
        N1[Receive Notification Event]
        N2[Load Status Page Subscribers]
        N3[Filter by Notification Type]
        N4[Filter Confirmed Only]
        N5[Build Email Template]
        N6[Batch Subscribers]
        N7[Send Emails]
        N8[Log Delivery Status]

        N1 --> N2 --> N3 --> N4 --> N5 --> N6 --> N7 --> N8
    end

    subgraph NotificationTypes[Notification Types]
        direction LR
        T1[Incident Created]
        T2[Incident Updated]
        T3[Incident Resolved]
        T4[Maintenance Scheduled]
        T5[Maintenance Started]
        T6[Maintenance Completed]
    end

    subgraph SubscriberFiltering[Subscriber Filtering]
        F1{Notification<br/>Type?}
        F2[All Subscribers]
        F3[Incidents Only Subscribers]
        F4[Maintenance Only Subscribers]
        F5[Union of Filtered Lists]

        F1 -->|Incident Event| F2
        F1 -->|Incident Event| F3
        F1 -->|Maintenance Event| F2
        F1 -->|Maintenance Event| F4
        F2 & F3 & F4 --> F5
    end
```

## Level 2 - Custom Domain Flow

```mermaid
flowchart TB
    subgraph AddDomain[Add Custom Domain Flow]
        A1[Receive Domain Request]
        A2[Validate Domain Format]
        A3[Check Domain Availability]
        A4[Generate Verification Token]
        A5[Save Domain Config]
        A6[Return Verification Instructions]

        A1 --> A2 --> A3 --> A4 --> A5 --> A6
    end

    subgraph VerifyDomain[Verify Domain Flow]
        V1[Receive Verify Request]
        V2[Query DNS TXT Record]
        V3{Token<br/>Found?}
        V4[Return Verification Failed]
        V5[Mark Domain Verified]
        V6[Provision SSL Certificate]
        V7[Enable Custom Domain]
        V8[Return Success]

        V1 --> V2 --> V3
        V3 -->|No| V4
        V3 -->|Yes| V5 --> V6 --> V7 --> V8
    end

    subgraph DNSSetup[DNS Setup Requirements]
        D1["CNAME: status.telemetryflow.id → status.telemetryflow.id"]
        D2["TXT: _telemetryflow-verify.status.telemetryflow.id → token"]
    end
```

## Level 2 - Status Calculation Flow

```mermaid
flowchart TB
    subgraph CalculateStatus[Calculate Overall Status]
        C1[Trigger Status Calculation]
        C2[Load Linked Monitors]
        C3[Fetch Monitor Statuses]
        C4[Load Active Incidents]
        C5{Any Critical<br/>Impact?}
        C6[Status: Major Outage]
        C7{Any Major<br/>Impact?}
        C8[Status: Partial Outage]
        C9{Any Minor<br/>Impact?}
        C10[Status: Degraded Performance]
        C11{Active<br/>Maintenance?}
        C12[Status: Maintenance]
        C13{All Monitors<br/>Up?}
        C14[Status: Operational]
        C15[Status: Partial Outage]
        C16[Update Page Status]

        C1 --> C2 --> C3 --> C4 --> C5
        C5 -->|Yes| C6 --> C16
        C5 -->|No| C7
        C7 -->|Yes| C8 --> C16
        C7 -->|No| C9
        C9 -->|Yes| C10 --> C16
        C9 -->|No| C11
        C11 -->|Yes| C12 --> C16
        C11 -->|No| C13
        C13 -->|Yes| C14 --> C16
        C13 -->|No| C15 --> C16
    end
```

## Integration Points

```mermaid
flowchart TB
    subgraph StatusPageModule[Status Page Module]
        SPS[Status Page Service]
        IS[Incident Service]
        SS[Subscriber Service]
    end

    subgraph UptimeModule[Uptime Module]
        MS[Monitor Service]
    end

    subgraph NotificationModule[Notification Module]
        NS[Notification Service]
        ES[Email Service]
    end

    subgraph AuthModule[Auth Module]
        AS[Auth Service]
    end

    subgraph DNSIntegration[DNS Integration]
        DNS[DNS Resolver]
        SSL[SSL Provider]
    end

    SPS -->|Get Monitor Status| MS
    IS -->|Create Auto-Incident| MS
    IS -->|Send Notifications| NS
    NS -->|Send Emails| ES
    SPS -->|Verify Domain| DNS
    SPS -->|Provision Certificate| SSL
    SPS & IS & SS -->|Authenticate| AS
```

## Data Store Interactions

```mermaid
flowchart LR
    subgraph Application
        SPS[Status Page Service]
        IS[Incident Service]
        SS[Subscriber Service]
    end

    subgraph Database[(PostgreSQL)]
        SP[(status_pages)]
        INC[(status_page_incidents)]
        SUB[(status_page_subscribers)]
    end

    subgraph Cache[(Redis Cache)]
        PSC[Page Status Cache]
        MSC[Monitor Status Cache]
    end

    SPS <-->|CRUD| SP
    SPS <-->|Cache Status| PSC
    IS <-->|CRUD| INC
    SS <-->|CRUD| SUB
    SPS <-->|Monitor Status| MSC
```
