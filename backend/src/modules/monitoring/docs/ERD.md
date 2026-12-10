# Monitoring Module - Entity Relationship Diagram

## Overview

This ERD represents the Monitoring module entities for agent, VM, and Kubernetes monitoring.

## Entity Relationship Diagram

```mermaid
erDiagram
    MonitoringAgent ||--o{ MonitoringTarget : "monitors"
    MonitoringTarget }o--|| Organization : "belongs to"
    KubernetesCluster ||--o{ KubernetesNode : "contains"
    KubernetesCluster ||--o{ KubernetesPod : "contains"
    KubernetesCluster }o--|| Organization : "belongs to"

    MonitoringAgent {
        uuid id PK
        varchar name
        varchar type "node_exporter|windows_exporter|otel_collector"
        varchar hostname
        varchar ip_address
        varchar version
        varchar status "active|inactive|error"
        jsonb config
        jsonb labels
        timestamp last_heartbeat
        uuid organization_id FK
        timestamp created_at
        timestamp updated_at
    }

    MonitoringTarget {
        uuid id PK
        varchar name
        varchar type "vm|container|kubernetes|database"
        varchar endpoint
        jsonb labels
        boolean is_active
        uuid agent_id FK
        uuid organization_id FK
        timestamp created_at
        timestamp updated_at
    }

    VMMetrics {
        uuid id PK
        uuid target_id FK
        float64 cpu_usage
        float64 memory_usage
        float64 disk_usage
        float64 network_rx_bytes
        float64 network_tx_bytes
        int32 load_1m
        int32 load_5m
        int32 load_15m
        timestamp timestamp
    }

    KubernetesCluster {
        uuid id PK
        varchar name
        varchar api_endpoint
        varchar auth_method "kubeconfig|token|service_account"
        jsonb config
        varchar status "connected|disconnected|error"
        varchar version
        uuid organization_id FK
        timestamp created_at
        timestamp updated_at
    }

    KubernetesNode {
        uuid id PK
        uuid cluster_id FK
        varchar name
        varchar status "Ready|NotReady|Unknown"
        varchar role "master|worker"
        jsonb capacity
        jsonb allocatable
        jsonb conditions
        timestamp last_seen
    }

    KubernetesPod {
        uuid id PK
        uuid cluster_id FK
        varchar namespace
        varchar name
        varchar phase "Pending|Running|Succeeded|Failed|Unknown"
        varchar node_name
        jsonb containers
        jsonb labels
        timestamp started_at
    }

    Organization {
        uuid id PK
        varchar name
    }
```

## Key Constraints

- MonitoringAgent.name: Unique per organization
- KubernetesCluster.name: Unique per organization
- MonitoringTarget: (agent_id, endpoint) unique

## Indexes

- MonitoringAgent: (organization_id, status)
- MonitoringTarget: (organization_id, type)
- KubernetesCluster: (organization_id)
- KubernetesNode: (cluster_id, status)
- KubernetesPod: (cluster_id, namespace, phase)
- VMMetrics: (target_id, timestamp)
