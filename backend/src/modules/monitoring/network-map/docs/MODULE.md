# Network Map Module

## Overview

The Network Map module provides comprehensive visualization and monitoring of network infrastructure, including nodes, connections, and traffic flow. It enables organizations to understand network topology, track performance metrics, and identify network bottlenecks.

## Features

### Core Capabilities

- **Node Management**: Track servers, containers, pods, VMs, load balancers, and network devices
- **Connection Tracking**: Monitor TCP, UDP, HTTP, HTTPS, gRPC, and WebSocket connections
- **Traffic Monitoring**: Real-time network traffic analysis and metrics
- **Topology Visualization**: Interactive network topology graphs
- **Flow Analysis**: Network flow patterns and bandwidth utilization

### Node Types

```mermaid
graph TB
    subgraph NodeTypes[Network Node Types]
        subgraph Compute
            Server[Server<br/>Physical/Virtual Servers]
            Container[Container<br/>Docker Containers]
            Pod[Pod<br/>Kubernetes Pods]
            VM[VM<br/>Virtual Machines]
        end

        subgraph Network
            LB[Load Balancer<br/>Traffic Distribution]
            Gateway[Gateway<br/>Network Gateway]
            Firewall[Firewall<br/>Security Device]
            Router[Router<br/>Network Router]
            Switch[Switch<br/>Network Switch]
        end

        subgraph Services
            Database[Database<br/>DB Servers]
            Cache[Cache<br/>Redis, Memcached]
            Queue[Queue<br/>Message Queues]
            External[External<br/>Third-party Services]
        end
    end

    style Compute fill:#3b82f6,color:#fff
    style Network fill:#10b981,color:#fff
    style Services fill:#f59e0b,color:#fff
```

| Category     | Types                                            |
| ------------ | ------------------------------------------------ |
| **Compute**  | Server, Container, Pod, VM                       |
| **Network**  | Load Balancer, Gateway, Firewall, Router, Switch |
| **Services** | Database, Cache, Queue, External                 |

### Connection Types

```mermaid
graph LR
    subgraph ConnectionTypes[Network Connection Types]
        TCP[TCP<br/>Reliable Stream]
        UDP[UDP<br/>Datagram]
        HTTP[HTTP<br/>Web Traffic]
        HTTPS[HTTPS<br/>Secure Web]
        gRPC[gRPC<br/>RPC Protocol]
        WS[WebSocket<br/>Bidirectional]
        DB[Database<br/>DB Protocols]
        MQ[Message Queue<br/>Async Messaging]
    end

    style TCP fill:#3b82f6,color:#fff
    style UDP fill:#10b981,color:#fff
    style HTTP fill:#f59e0b,color:#fff
    style HTTPS fill:#ef4444,color:#fff
    style gRPC fill:#8b5cf6,color:#fff
    style WS fill:#ec4899,color:#fff
    style DB fill:#06b6d4,color:#fff
    style MQ fill:#f97316,color:#fff
```

- **TCP**: TCP connections
- **UDP**: UDP connections
- **HTTP**: HTTP connections
- **HTTPS**: HTTPS connections
- **gRPC**: gRPC connections
- **WebSocket**: WebSocket connections
- **Database**: Database-specific protocols
- **Message Queue**: Async messaging protocols

## Architecture

### Domain Model

```mermaid
flowchart TB
    subgraph NetworkMapModule[Network Map Module]
        subgraph Domain[Domain Layer]
            Node[NetworkNode<br/>- name, type, status<br/>- ip, hostname, port<br/>- cluster, namespace]
            Connection[NetworkConnection<br/>- source, target<br/>- type, status<br/>- bandwidth, latency]
            Traffic[NetworkTraffic<br/>- cpu, memory, disk<br/>- network in/out<br/>- connections, errors]
        end

        subgraph Infrastructure[Infrastructure Layer]
            NodeRepo[(Node<br/>Repository)]
            ConnectionRepo[(Connection<br/>Repository)]
            TrafficRepo[(Traffic<br/>Repository)]
        end

        subgraph Presentation[Presentation Layer]
            API[REST API<br/>NetworkMapController]
        end
    end

    Node -->|1:N| Connection
    Node -->|1:N| Traffic
    API --> NodeRepo
    API --> ConnectionRepo
    API --> TrafficRepo
```

### Module Structure

```mermaid
graph TB
    subgraph networkmap[network-map/]
        subgraph domain[domain/]
            subgraph aggregates[aggregates/]
                NetworkNode[NetworkNode.ts<br/>Node configuration]
                NetworkConnection[NetworkConnection.ts<br/>Connection relationships]
            end

            subgraph valueobjects[value-objects/]
                NetworkMetrics[NetworkMetrics.ts<br/>Traffic metrics]
            end
        end

        subgraph infrastructure[infrastructure/]
            subgraph persistence[persistence/]
                subgraph entities[entities/]
                    NodeEntity[NetworkNode.entity.ts]
                    ConnectionEntity[NetworkConnection.entity.ts]
                    TrafficEntity[NetworkTraffic.entity.ts]
                end

                subgraph repositories[repositories/]
                    NodeRepo[NetworkNodeRepository.ts]
                    ConnectionRepo[NetworkConnectionRepository.ts]
                    TrafficRepo[NetworkTrafficRepository.ts]
                end
            end
        end

        subgraph presentation[presentation/]
            subgraph controllers[controllers/]
                NetworkMapController[NetworkMap.controller.ts]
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

        NetworkMapModule[network-map.module.ts]
        Index[index.ts]
    end
```

## Network Configuration

### Node Example

```typescript
const webServer: NetworkNode = {
  name: "web-server-01",
  type: NodeType.SERVER,
  status: NodeStatus.ONLINE,
  ipAddress: "192.168.1.100",
  hostname: "web01.telemetryflow.id",
  port: 80,
  cluster: "prod-cluster",
  namespace: "production",
  region: "us-east-1",
  zone: "us-east-1a",
  tags: ["web", "production"],
};
```

### Connection Example

```typescript
const connection: NetworkConnection = {
  sourceNodeId: "web-server-id",
  targetNodeId: "database-id",
  type: ConnectionType.TCP,
  status: ConnectionStatus.ESTABLISHED,
  sourcePort: 45678,
  targetPort: 5432,
  protocol: "postgresql",
  bandwidth: 1024000,
  latency: 2.5,
  packetLoss: 0.01,
};
```

## API Endpoints

| Method | Endpoint                                        | Description                |
| ------ | ----------------------------------------------- | -------------------------- |
| GET    | `/monitoring/network-map`                       | Get complete network map   |
| GET    | `/monitoring/network-map/nodes`                 | List all nodes             |
| POST   | `/monitoring/network-map/nodes`                 | Create a new node          |
| GET    | `/monitoring/network-map/nodes/:id`             | Get node details           |
| PUT    | `/monitoring/network-map/nodes/:id`             | Update a node              |
| DELETE | `/monitoring/network-map/nodes/:id`             | Delete a node              |
| GET    | `/monitoring/network-map/nodes/:id/connections` | Get node connections       |
| GET    | `/monitoring/network-map/nodes/:id/traffic`     | Get node traffic metrics   |
| POST   | `/monitoring/network-map/connections`           | Create a connection        |
| DELETE | `/monitoring/network-map/connections/:id`       | Delete a connection        |
| GET    | `/monitoring/network-map/topology`              | Get network topology graph |
| GET    | `/monitoring/network-map/flow`                  | Get network flow analysis  |

## Integration Points

```mermaid
flowchart LR
    NetworkMap[Network Map Module]
    Agents[Monitoring Agents]
    Infrastructure[Infrastructure Mgmt]
    Alerting[Alerting Module]

    Agents -->|Metrics Feed| NetworkMap
    Infrastructure -->|Node Discovery| NetworkMap
    NetworkMap -->|Anomaly Alerts| Alerting
```

## Database Tables

- `network_map_nodes`: Network node configurations
- `network_map_connections`: Network connections
- `network_map_traffic`: Time-series traffic data

See [ERD.md](./ERD.md) for detailed entity relationships.

## Related Documentation

- [ERD.md](./ERD.md) - Entity Relationship Diagram
- [DFD.md](./DFD.md) - Data Flow Diagram
- [API Documentation](./api/README.md) - API Specification
