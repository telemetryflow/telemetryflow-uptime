# Service Map Module - Data Flow Diagram

## Overview

This document describes the data flows within the Service Map module, illustrating how data moves between components during service monitoring and topology management operations.

## Level 0 - Context Diagram

```mermaid
flowchart TB
    subgraph External
        User([User/Admin])
        Services[Target Services]
        TelemetrySystem[Telemetry System]
        AlertSystem[Alert System]
    end

    subgraph ServiceMapModule[Service Map Module]
        Core[Service Map<br/>System]
    end

    User -->|Manage Services| Core
    User -->|View Topology| Core
    Services -->|Service Info| Core
    TelemetrySystem -->|Metrics Feed| Core
    Core -->|Health Status| Services
    Core -->|Send Alerts| AlertSystem
```

## Level 1 - Main Processes

```mermaid
flowchart TB
    subgraph Presentation[Presentation Layer]
        API[REST API<br/>ServiceMapController]
    end

    subgraph Application[Application Layer]
        ServiceMgmt[Service<br/>Management]
        DependencyMgmt[Dependency<br/>Management]
        HealthMonitor[Health<br/>Monitor]
        TopologyBuilder[Topology<br/>Builder]
    end

    subgraph Infrastructure[Infrastructure Layer]
        ServiceRepo[(Service<br/>Repository)]
        DependencyRepo[(Dependency<br/>Repository)]
        MetricRepo[(Metric<br/>Repository)]
    end

    subgraph External
        Telemetry[Telemetry<br/>System]
        Alerts[Alert<br/>System]
    end

    API --> ServiceMgmt
    API --> DependencyMgmt
    API --> TopologyBuilder

    ServiceMgmt --> ServiceRepo
    DependencyMgmt --> DependencyRepo

    Telemetry --> HealthMonitor
    HealthMonitor --> MetricRepo
    HealthMonitor --> ServiceRepo
    HealthMonitor --> Alerts

    TopologyBuilder --> ServiceRepo
    TopologyBuilder --> DependencyRepo
```

## Level 2 - Service Management Flow

```mermaid
flowchart TB
    subgraph CreateService[Create Service Flow]
        C1[Receive Create Request]
        C2[Validate Configuration]
        C3[Check Organization Limits]
        C4[Create Service Entity]
        C5[Initialize Metrics]
        C6[Return Service Details]

        C1 --> C2 --> C3 --> C4 --> C5 --> C6
    end

    subgraph UpdateService[Update Service Flow]
        U1[Receive Update Request]
        U2[Validate Changes]
        U3[Update Service Entity]
        U4[Update Dependencies]
        U5[Return Updated Service]

        U1 --> U2 --> U3 --> U4 --> U5
    end

    subgraph DeleteService[Delete Service Flow]
        D1[Receive Delete Request]
        D2[Remove Dependencies]
        D3[Archive Metrics]
        D4[Soft Delete Service]
        D5[Return Confirmation]

        D1 --> D2 --> D3 --> D4 --> D5
    end
```

## Level 2 - Dependency Mapping Flow

```mermaid
flowchart TB
    subgraph CreateDependency[Create Dependency Flow]
        CD1[Receive Request]
        CD2[Validate Source & Target]
        CD3{Circular<br/>Dependency?}
        CD4[Reject Request]
        CD5[Create Dependency]
        CD6[Update Topology Cache]
        CD7[Return Dependency]

        CD1 --> CD2 --> CD3
        CD3 -->|Yes| CD4
        CD3 -->|No| CD5 --> CD6 --> CD7
    end

    subgraph AnalyzeDependency[Analyze Dependencies]
        AD1[Load Service Graph]
        AD2[Calculate Depth]
        AD3[Detect Bottlenecks]
        AD4[Identify Critical Path]
        AD5[Generate Insights]

        AD1 --> AD2 --> AD3 --> AD4 --> AD5
    end
```

## Level 2 - Health Monitoring Flow

```mermaid
flowchart TB
    subgraph MetricsCollection[Metrics Collection]
        M1[Receive Metrics from Telemetry]
        M2[Validate Data]
        M3[Save to MetricRepo]
        M4[Update Service Status]
    end

    subgraph HealthEvaluation[Health Evaluation]
        H1[Load Recent Metrics]
        H2[Calculate Health Score]
        H3{Score<br/>Threshold?}
        H4[Status: Healthy]
        H5[Status: Degraded]
        H6[Status: Down]
        H7{Alert<br/>Needed?}
        H8[Send Alert]
    end

    M1 --> M2 --> M3 --> M4
    M4 --> H1 --> H2 --> H3
    H3 -->|>80| H4
    H3 -->|50-80| H5
    H3 -->|<50| H6
    H4 & H5 & H6 --> H7
    H7 -->|Yes| H8
```

## Level 2 - Topology Visualization Flow

```mermaid
flowchart TB
    subgraph BuildTopology[Build Topology]
        T1[Load All Services]
        T2[Load All Dependencies]
        T3[Build Graph Structure]
        T4[Calculate Positions]
        T5[Add Health Status]
        T6[Add Metrics]
        T7[Return Topology Data]

        T1 --> T2 --> T3 --> T4 --> T5 --> T6 --> T7
    end

    subgraph FilterTopology[Filter Topology]
        F1[Apply Namespace Filter]
        F2[Apply Environment Filter]
        F3[Apply Depth Limit]
        F4[Prune Isolated Nodes]

        F1 --> F2 --> F3 --> F4
    end
```

## Data Store Interactions

```mermaid
flowchart LR
    subgraph Application
        SM[Service Management]
        DM[Dependency Management]
        HM[Health Monitor]
        TB[Topology Builder]
    end

    subgraph Database[PostgreSQL]
        S[service_map_services]
        D[service_map_dependencies]
        M[service_map_metrics]
    end

    subgraph Cache[Redis Cache]
        TC[Topology Cache]
        HC[Health Cache]
    end

    SM <-->|CRUD| S
    DM <-->|CRUD| D
    HM -->|Insert| M
    HM <-->|Cache| HC
    TB <-->|Query| S
    TB <-->|Query| D
    TB <-->|Cache| TC
```

## Integration Points

```mermaid
flowchart TB
    subgraph ServiceMapModule[Service Map Module]
        SM[Service Management]
        HM[Health Monitor]
    end

    subgraph TelemetryModule[Telemetry Module]
        TM[Telemetry Collector]
    end

    subgraph AlertingModule[Alerting Module]
        AM[Alert Manager]
    end

    subgraph MonitoringModule[Monitoring Module]
        MM[Monitoring Dashboard]
    end

    TM -->|Metrics Feed| HM
    HM -->|Health Status| MM
    HM -->|Trigger Alerts| AM
    SM -->|Service Registry| MM
```
