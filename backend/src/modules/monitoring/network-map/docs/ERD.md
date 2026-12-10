# Network Map Module - Entity Relationship Diagram

## Overview

This document describes the database schema and entity relationships for the Network Map module.

## Entity Relationship Diagram

```mermaid
erDiagram
    ORGANIZATION ||--o{ NETWORK_MAP_NODE : "has many"
    WORKSPACE ||--o{ NETWORK_MAP_NODE : "contains"
    NETWORK_MAP_NODE ||--o{ NETWORK_MAP_CONNECTION : "source"
    NETWORK_MAP_NODE ||--o{ NETWORK_MAP_CONNECTION : "target"
    NETWORK_MAP_NODE ||--o{ NETWORK_MAP_TRAFFIC : "generates"

    NETWORK_MAP_NODE {
        uuid id PK
        uuid organization_id FK
        uuid workspace_id FK "nullable"
        varchar(255) name
        node_type type
        node_status status
        varchar(45) ip_address "nullable"
        varchar(255) hostname "nullable"
        integer port "nullable"
        varchar(255) namespace "nullable"
        varchar(255) cluster "nullable"
        varchar(100) region "nullable"
        varchar(100) zone "nullable"
        jsonb tags
        jsonb metadata "nullable"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at "nullable"
    }

    NETWORK_MAP_CONNECTION {
        uuid id PK
        uuid source_node_id FK
        uuid target_node_id FK
        connection_type type
        connection_status status
        integer source_port "nullable"
        integer target_port "nullable"
        varchar(50) protocol "nullable"
        decimal bandwidth "nullable"
        decimal latency "nullable"
        decimal packet_loss "nullable"
        jsonb metadata "nullable"
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at "nullable"
    }

    NETWORK_MAP_TRAFFIC {
        uuid id PK
        uuid node_id FK
        decimal cpu_usage "nullable"
        decimal memory_usage "nullable"
        decimal disk_usage "nullable"
        decimal network_in "nullable"
        decimal network_out "nullable"
        integer active_connections "nullable"
        decimal request_rate "nullable"
        decimal error_rate "nullable"
        timestamptz timestamp
        uuid organization_id FK
        timestamptz created_at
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
```

## Table Descriptions

### network_map_nodes

The main table storing network node configurations and current state.

| Column          | Type         | Description                                                 |
| --------------- | ------------ | ----------------------------------------------------------- |
| id              | UUID         | Primary key                                                 |
| organization_id | UUID         | Owning organization                                         |
| workspace_id    | UUID         | Owning workspace (nullable)                                 |
| name            | VARCHAR(255) | Node display name                                           |
| type            | ENUM         | Node type (server, container, pod, vm, load_balancer, etc.) |
| status          | ENUM         | Current status (online, offline, degraded, unknown)         |
| ip_address      | VARCHAR(45)  | IP address (IPv4 or IPv6)                                   |
| hostname        | VARCHAR(255) | Hostname or FQDN                                            |
| port            | INTEGER      | Primary port number                                         |
| namespace       | VARCHAR(255) | Kubernetes namespace or logical grouping                    |
| cluster         | VARCHAR(255) | Cluster name                                                |
| region          | VARCHAR(100) | Cloud region                                                |
| zone            | VARCHAR(100) | Availability zone                                           |
| tags            | JSONB        | Array of tags for filtering                                 |
| metadata        | JSONB        | Additional custom data                                      |
| created_at      | TIMESTAMPTZ  | Creation timestamp                                          |
| updated_at      | TIMESTAMPTZ  | Last update timestamp                                       |
| deleted_at      | TIMESTAMPTZ  | Deletion timestamp (soft delete)                            |

### network_map_connections

Stores network connections between nodes.

| Column          | Type        | Description                                                |
| --------------- | ----------- | ---------------------------------------------------------- |
| id              | UUID        | Primary key                                                |
| source_node_id  | UUID        | Source node                                                |
| target_node_id  | UUID        | Target node                                                |
| type            | ENUM        | Connection type (tcp, udp, http, https, grpc, websocket)   |
| status          | ENUM        | Connection status (established, listening, closed, failed) |
| source_port     | INTEGER     | Source port number                                         |
| target_port     | INTEGER     | Target port number                                         |
| protocol        | VARCHAR(50) | Application protocol                                       |
| bandwidth       | DECIMAL     | Bandwidth in bytes/sec                                     |
| latency         | DECIMAL     | Latency in milliseconds                                    |
| packet_loss     | DECIMAL     | Packet loss percentage                                     |
| metadata        | JSONB       | Additional data                                            |
| organization_id | UUID        | Owning organization                                        |
| created_at      | TIMESTAMPTZ | Creation timestamp                                         |
| updated_at      | TIMESTAMPTZ | Last update timestamp                                      |
| deleted_at      | TIMESTAMPTZ | Deletion timestamp (soft delete)                           |

### network_map_traffic (Time-Series)

Stores network traffic metrics. This table grows rapidly and should be partitioned by time.

| Column             | Type        | Description                          |
| ------------------ | ----------- | ------------------------------------ |
| id                 | UUID        | Primary key                          |
| node_id            | UUID        | Reference to node                    |
| cpu_usage          | DECIMAL     | CPU usage percentage                 |
| memory_usage       | DECIMAL     | Memory usage percentage              |
| disk_usage         | DECIMAL     | Disk usage percentage                |
| network_in         | DECIMAL     | Incoming network traffic (bytes/sec) |
| network_out        | DECIMAL     | Outgoing network traffic (bytes/sec) |
| active_connections | INTEGER     | Number of active connections         |
| request_rate       | DECIMAL     | Requests per second                  |
| error_rate         | DECIMAL     | Error rate percentage                |
| timestamp          | TIMESTAMPTZ | Metric timestamp                     |
| organization_id    | UUID        | Owning organization                  |
| created_at         | TIMESTAMPTZ | Record creation timestamp            |

## Indexes

### network_map_nodes

```sql
CREATE INDEX idx_nodes_org ON network_map_nodes(organization_id);
CREATE INDEX idx_nodes_workspace ON network_map_nodes(workspace_id);
CREATE INDEX idx_nodes_type ON network_map_nodes(type);
CREATE INDEX idx_nodes_status ON network_map_nodes(status);
CREATE INDEX idx_nodes_ip ON network_map_nodes(ip_address);
CREATE INDEX idx_nodes_cluster ON network_map_nodes(cluster);
CREATE INDEX idx_nodes_namespace ON network_map_nodes(namespace);
CREATE INDEX idx_nodes_org_status ON network_map_nodes(organization_id, status);
```

### network_map_connections

```sql
CREATE INDEX idx_connections_source ON network_map_connections(source_node_id);
CREATE INDEX idx_connections_target ON network_map_connections(target_node_id);
CREATE INDEX idx_connections_org ON network_map_connections(organization_id);
CREATE INDEX idx_connections_status ON network_map_connections(status);
```

### network_map_traffic

```sql
CREATE INDEX idx_traffic_node ON network_map_traffic(node_id);
CREATE INDEX idx_traffic_node_time ON network_map_traffic(node_id, timestamp DESC);
CREATE INDEX idx_traffic_org ON network_map_traffic(organization_id);
CREATE INDEX idx_traffic_timestamp ON network_map_traffic(timestamp);
```

## Enums

### node_type

```sql
CREATE TYPE node_type AS ENUM (
    'server',
    'container',
    'pod',
    'vm',
    'load_balancer',
    'gateway',
    'firewall',
    'router',
    'switch'
);
```

### node_status

```sql
CREATE TYPE node_status AS ENUM (
    'online',
    'offline',
    'degraded',
    'unknown'
);
```

### connection_type

```sql
CREATE TYPE connection_type AS ENUM (
    'tcp',
    'udp',
    'http',
    'https',
    'grpc',
    'websocket'
);
```

### connection_status

```sql
CREATE TYPE connection_status AS ENUM (
    'established',
    'listening',
    'closed',
    'failed'
);
```

## Data Retention

The `network_map_traffic` table should implement data retention policies:

- **Raw data**: Keep for 7-30 days depending on plan
- **Hourly aggregates**: Keep for 90 days
- **Daily aggregates**: Keep for 2 years

Consider using TimescaleDB or PostgreSQL table partitioning for efficient time-series storage.
