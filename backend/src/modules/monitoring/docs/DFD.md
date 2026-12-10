# Data Flow Diagram (DFD) - Monitoring Module

## Overview

The Monitoring Module implements infrastructure monitoring for agents, VMs, and Kubernetes clusters.

## Data Flow Diagram

```mermaid
flowchart TB
    subgraph External["External Systems"]
        Agents["Monitoring Agents<br/>Node Exporter, OTEL"]
        K8sAPI["Kubernetes API<br/>kubectl, API Server"]
        Client["Frontend Client"]
    end

    subgraph MonitoringModule["Monitoring Module"]
        subgraph AgentSubModule["Agent Sub-Module"]
            AgentRegistry["Agent Registry"]
            AgentHealth["Health Monitor"]
            ConfigDistributor["Config Distributor"]
        end

        subgraph VMSubModule["VM Sub-Module"]
            VMCollector["Metrics Collector"]
            VMAnalyzer["Resource Analyzer"]
        end

        subgraph K8sSubModule["Kubernetes Sub-Module"]
            ClusterConnector["Cluster Connector"]
            ResourceWatcher["Resource Watcher"]
            ServiceMap["Service Discovery"]
        end

        subgraph Controllers["Presentation Layer"]
            AgentController["Agent Controller"]
            VMController["VM Controller"]
            ClusterController["Cluster Controller"]
        end
    end

    subgraph DataStores["Data Stores"]
        PostgreSQL[("PostgreSQL<br/>Agents, Clusters")]
        ClickHouse[("ClickHouse<br/>Metrics")]
    end

    %% Agent Flow
    Agents -->|Register| AgentRegistry
    Agents -->|Heartbeat| AgentHealth
    AgentRegistry --> PostgreSQL
    AgentHealth --> PostgreSQL
    ConfigDistributor -->|Push Config| Agents

    %% VM Flow
    Agents -->|Metrics| VMCollector
    VMCollector --> ClickHouse
    VMCollector --> VMAnalyzer
    VMAnalyzer -.->|Alerts| VMController

    %% K8s Flow
    K8sAPI --> ClusterConnector
    ClusterConnector --> ResourceWatcher
    ResourceWatcher --> PostgreSQL
    ResourceWatcher --> ServiceMap

    %% API Flow
    Client --> AgentController
    Client --> VMController
    Client --> ClusterController
    AgentController --> PostgreSQL
    VMController --> ClickHouse
    ClusterController --> PostgreSQL

    style MonitoringModule fill:#e1f5ff
    style AgentSubModule fill:#ffe1f5
    style VMSubModule fill:#fff4e1
    style K8sSubModule fill:#e0ffff
```

## Key Components

### Agent Registry

- Agent registration and discovery
- Agent metadata management
- Version tracking

### Health Monitor

- Heartbeat processing
- Status transitions
- Alert on agent failures

### Resource Watcher

- Kubernetes API polling
- Resource state caching
- Event stream processing

### Metrics Collector

- Prometheus scraping
- OTLP ingestion
- ClickHouse storage

---

**License**: Apache-2.0
**Module Status**: Production-ready
