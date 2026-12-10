# Network Map Module - Data Flow Diagram

## Overview

This document describes the data flows within the Network Map module, illustrating how data moves between components during network monitoring and topology management operations.

## Level 0 - Context Diagram

```mermaid
flowchart TB
    subgraph External
        User([User/Admin])
        NetworkDevices[Network Devices]
        MonitoringAgents[Monitoring Agents]
        AlertSystem[Alert System]
    end

    subgraph NetworkMapModule[Network Map Module]
        Core[Network Map<br/>System]
    end

    User -->|Manage Nodes| Core
    User -->|View Topology| Core
    NetworkDevices -->|Connection Info| Core
    MonitoringAgents -->|Traffic Metrics| Core
    Core -->|Network Status| NetworkDevices
    Core -->|Send Alerts| AlertSystem
```

## Level 1 - Main Processes

```mermaid
flowchart TB
    subgraph Presentation[Presentation Layer]
        API[REST API<br/>NetworkMapController]
    end

    subgraph Application[Application Layer]
        NodeMgmt[Node<br/>Management]
        ConnectionMgmt[Connection<br/>Management]
        TrafficMonitor[Traffic<br/>Monitor]
        TopologyBuilder[Topology<br/>Builder]
        FlowAnalyzer[Flow<br/>Analyzer]
    end

    subgraph Infrastructure[Infrastructure Layer]
        NodeRepo[(Node<br/>Repository)]
        ConnectionRepo[(Connection<br/>Repository)]
        TrafficRepo[(Traffic<br/>Repository)]
    end

    subgraph External
        Agents[Monitoring<br/>Agents]
        Alerts[Alert<br/>System]
    end

    API --> NodeMgmt
    API --> ConnectionMgmt
    API --> TopologyBuilder
    API --> FlowAnalyzer

    NodeMgmt --> NodeRepo
    ConnectionMgmt --> ConnectionRepo

    Agents --> TrafficMonitor
    TrafficMonitor --> TrafficRepo
    TrafficMonitor --> NodeRepo
    TrafficMonitor --> Alerts

    TopologyBuilder --> NodeRepo
    TopologyBuilder --> ConnectionRepo
    FlowAnalyzer --> TrafficRepo
```

## Level 2 - Node Management Flow

```mermaid
flowchart TB
    subgraph CreateNode[Create Node Flow]
        C1[Receive Create Request]
        C2[Validate Configuration]
        C3[Check IP Conflicts]
        C4[Create Node Entity]
        C5[Initialize Metrics]
        C6[Return Node Details]

        C1 --> C2 --> C3 --> C4 --> C5 --> C6
    end

    subgraph UpdateNode[Update Node Flow]
        U1[Receive Update Request]
        U2[Validate Changes]
        U3[Update Node Entity]
        U4[Update Connections]
        U5[Return Updated Node]

        U1 --> U2 --> U3 --> U4 --> U5
    end

    subgraph DeleteNode[Delete Node Flow]
        D1[Receive Delete Request]
        D2[Remove Connections]
        D3[Archive Traffic Data]
        D4[Soft Delete Node]
        D5[Return Confirmation]

        D1 --> D2 --> D3 --> D4 --> D5
    end
```

## Level 2 - Connection Tracking Flow

```mermaid
flowchart TB
    subgraph CreateConnection[Create Connection Flow]
        CC1[Receive Request]
        CC2[Validate Source & Target]
        CC3{Nodes<br/>Exist?}
        CC4[Reject Request]
        CC5[Create Connection]
        CC6[Update Topology Cache]
        CC7[Return Connection]

        CC1 --> CC2 --> CC3
        CC3 -->|No| CC4
        CC3 -->|Yes| CC5 --> CC6 --> CC7
    end

    subgraph MonitorConnection[Monitor Connection]
        MC1[Collect Connection Metrics]
        MC2[Update Bandwidth]
        MC3[Update Latency]
        MC4[Update Packet Loss]
        MC5{Connection<br/>Healthy?}
        MC6[Mark Active]
        MC7[Mark Failed]

        MC1 --> MC2 --> MC3 --> MC4 --> MC5
        MC5 -->|Yes| MC6
        MC5 -->|No| MC7
    end
```

## Level 2 - Traffic Monitoring Flow

```mermaid
flowchart TB
    subgraph TrafficCollection[Traffic Collection]
        T1[Receive Metrics from Agents]
        T2[Validate Data]
        T3[Save to TrafficRepo]
        T4[Update Node Status]
    end

    subgraph TrafficAnalysis[Traffic Analysis]
        A1[Load Recent Traffic]
        A2[Calculate Utilization]
        A3{Threshold<br/>Exceeded?}
        A4[Normal Operation]
        A5[High Utilization]
        A6[Critical State]
        A7{Alert<br/>Needed?}
        A8[Send Alert]
    end

    T1 --> T2 --> T3 --> T4
    T4 --> A1 --> A2 --> A3
    A3 -->|<70%| A4
    A3 -->|70-90%| A5
    A3 -->|>90%| A6
    A4 & A5 & A6 --> A7
    A7 -->|Yes| A8
```

## Level 2 - Topology Visualization Flow

```mermaid
flowchart TB
    subgraph BuildTopology[Build Topology]
        T1[Load All Nodes]
        T2[Load All Connections]
        T3[Build Graph Structure]
        T4[Calculate Positions]
        T5[Add Traffic Status]
        T6[Add Metrics]
        T7[Return Topology Data]

        T1 --> T2 --> T3 --> T4 --> T5 --> T6 --> T7
    end

    subgraph FilterTopology[Filter Topology]
        F1[Apply Cluster Filter]
        F2[Apply Namespace Filter]
        F3[Apply Depth Limit]
        F4[Prune Isolated Nodes]

        F1 --> F2 --> F3 --> F4
    end
```

## Level 2 - Flow Analysis

```mermaid
flowchart TB
    subgraph FlowAnalysis[Network Flow Analysis]
        FA1[Load Traffic Data]
        FA2[Group by Connection]
        FA3[Calculate Bandwidth]
        FA4[Calculate Latency]
        FA5[Identify Top Flows]
        FA6[Detect Anomalies]
        FA7[Generate Report]

        FA1 --> FA2 --> FA3 --> FA4 --> FA5 --> FA6 --> FA7
    end

    subgraph AnomalyDetection[Anomaly Detection]
        AD1[Compare with Baseline]
        AD2{Deviation<br/>Significant?}
        AD3[Flag Anomaly]
        AD4[Trigger Investigation]

        AD1 --> AD2
        AD2 -->|Yes| AD3 --> AD4
    end
```

## Data Store Interactions

```mermaid
flowchart LR
    subgraph Application
        NM[Node Management]
        CM[Connection Management]
        TM[Traffic Monitor]
        TB[Topology Builder]
        FA[Flow Analyzer]
    end

    subgraph Database[PostgreSQL]
        N[network_map_nodes]
        C[network_map_connections]
        T[network_map_traffic]
    end

    subgraph Cache[Redis Cache]
        TC[Topology Cache]
        MC[Metrics Cache]
    end

    NM <-->|CRUD| N
    CM <-->|CRUD| C
    TM -->|Insert| T
    TM <-->|Cache| MC
    TB <-->|Query| N
    TB <-->|Query| C
    TB <-->|Cache| TC
    FA <-->|Query| T
```

## Integration Points

```mermaid
flowchart TB
    subgraph NetworkMapModule[Network Map Module]
        NM[Node Management]
        TM[Traffic Monitor]
    end

    subgraph MonitoringAgents[Monitoring Agents]
        MA[Agent Collector]
    end

    subgraph AlertingModule[Alerting Module]
        AM[Alert Manager]
    end

    subgraph InfrastructureModule[Infrastructure Module]
        IM[Infrastructure Discovery]
    end

    MA -->|Traffic Metrics| TM
    IM -->|Node Discovery| NM
    TM -->|Anomaly Alerts| AM
    NM -->|Node Registry| IM
```
