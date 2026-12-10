# Network Map Module

## Overview

The Network Map module provides a unified topology view of all network resources in the monitored environment. It aggregates data from VMs (Virtual Machines), Kubernetes nodes, TFO-Agent instances, Kubernetes pods, Kubernetes services, and Kubernetes ingresses into a single graph of `nodes` and `connections`. The `GetNetworkTopologyHandler` is the primary query handler — it builds this graph on-demand from live database records without maintaining a separate topology store. Connections are inferred from structural relationships (e.g., K8s nodes in the same cluster, agents co-located on VMs, services exposing pods).

## Architecture

```
network-map/
├── domain/
│   ├── aggregates/
│   │   ├── NetworkNode.ts      # Node in the topology (server, container, service, etc.)
│   │   └── NetworkConnection.ts
│   ├── repositories/
│   │   ├── INetworkNodeRepository.ts
│   │   └── INetworkConnectionRepository.ts
│   └── value-objects/
├── application/
│   ├── commands/
│   │   ├── CreateNode.command.ts
│   │   ├── UpdateNode.command.ts
│   │   ├── DeleteNode.command.ts
│   │   ├── CreateConnection.command.ts
│   │   └── DeleteConnection.command.ts
│   ├── handlers/
│   │   ├── CreateNode.handler.ts
│   │   ├── UpdateNode.handler.ts
│   │   ├── DeleteNode.handler.ts
│   │   ├── CreateConnection.handler.ts
│   │   ├── DeleteConnection.handler.ts
│   │   ├── GetNode.handler.ts
│   │   ├── ListNodes.handler.ts
│   │   ├── GetNodeConnections.handler.ts
│   │   ├── GetNetworkTopology.handler.ts   # Primary topology builder
│   │   ├── GetNetworkFlow.handler.ts
│   │   ├── GetNetworkFlowsHandler.ts
│   │   ├── GetDnsQueriesHandler.ts
│   │   ├── GetNetworkPathsHandler.ts
│   │   └── GetNodeTrafficHandler.ts
│   └── queries/
│       ├── GetNetworkTopology.query.ts
│       ├── ListNodes.query.ts
│       ├── GetNodeConnections.query.ts
│       └── GetNetworkFlow.query.ts
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/
│   │   │   ├── NetworkNode.entity.ts
│   │   │   └── NetworkConnection.entity.ts
│   │   ├── repositories/
│   │   ├── migrations/postgresql/    # range 1721*
│   │   └── seeds/postgresql/
└── presentation/
    └── controllers/
        └── NetworkMap.controller.ts  # /api/v2/network-map
```

## Domain Model

### NetworkNode

A node in the network topology represents a single network-reachable entity:

| Field | Description |
|-------|-------------|
| `id` | Prefixed node ID: `vm-{id}`, `k8s-{id}`, `agent-{id}`, `pod-{id}`, `svc-{id}`, `ing-{id}` |
| `name` | Human-readable name |
| `type` | `server`, `container`, `service`, `ingress`, `gateway` |
| `status` | `healthy`, `degraded`, `down`, `unknown` |
| `ipAddress` | Primary IP address |
| `metadata` | Raw source data (provider, region, zone, cluster, labels) |

### NetworkConnection

An edge in the topology graph:

| Field | Description |
|-------|-------------|
| `id` | Derived from source+target node IDs |
| `sourceNodeId` | Origin node |
| `targetNodeId` | Destination node |
| `port` | Primary port number |
| `status` | `active`, `inactive` |
| `metadata` | `{ type: "k8s-cluster-internal" \| "agent-vm" \| "pod-service" \| ... }` |

### NetworkCluster

A logical grouping of K8s nodes in the same cluster:

```typescript
interface NetworkCluster {
  id: string;         // Kubernetes cluster_id
  name: string;       // Kubernetes cluster_name
  provider: string;   // eks, gke, aks, vanilla
  region: string;
  nodeIds: string[];  // All k8s-{id} node IDs in this cluster
}
```

## GetNetworkTopology Handler

The `GetNetworkTopologyHandler` is the core of the Network Map module. It builds the full topology on each request by executing 3–6 queries against the database:

```mermaid
flowchart TD
    Execute["execute(query: GetNetworkTopologyQuery)"] --> Q1["Query 1: vm_instances\n(LEFT JOIN agents on hostname match)"]
    Execute --> Q2["Query 2: kubernetes_nodes"]
    Execute --> Q3["Query 3: agents\n(exclude those matched to VMs)"]
    Q1 --> VMs["Map VM rows → server nodes\nstatus: running→healthy, stopped→down, else→unknown"]
    Q2 --> K8sNodes["Map K8s nodes → server nodes\nReady→healthy, NotReady→degraded, else→down"]
    Q2 --> Clusters["Group by cluster_id → NetworkCluster[]"]
    Q2 --> ClusterConns["Infer hub-spoke connections\nbetween nodes in same cluster (port 6443)"]
    Q3 --> Agents["Map remaining agents → server nodes\nactive→healthy, else→down"]
    
    Clusters --> HasClusters{clusterIds.length > 0?}
    HasClusters --> |Yes| Q4["Query 4: kubernetes_pods"]
    HasClusters --> |Yes| Q5["Query 5: kubernetes_services"]
    HasClusters --> |Yes| Q6["Query 6: kubernetes_ingresses"]
    
    Q4 --> Pods["Map pods → container nodes"]
    Q5 --> Services["Map k8s services → service nodes"]
    Q6 --> Ingresses["Map ingresses → ingress nodes"]
    
    VMs --> Merge["Merge all nodes"]
    K8sNodes --> Merge
    Agents --> Merge
    Pods --> Merge
    Services --> Merge
    Ingresses --> Merge
    ClusterConns --> AllConns["Merge all connections"]
    
    Merge --> Summary["Build summary:\ntotalNodes, healthyNodes, degradedNodes, downNodes, unknownNodes, totalConnections, totalClusters"]
    AllConns --> Summary
    Summary --> Result["Return NetworkTopologyResult\n{ nodes, connections, clusters, summary, generatedAt }"]
```

### Node ID Prefixing

Node IDs are prefixed with their source type to prevent collisions between resources that share UUID namespaces:

| Source | ID format | Example |
|--------|-----------|---------|
| VM | `vm-{vm.id}` | `vm-3fa85f64-5717-4562-b3fc-2c963f66afa6` |
| K8s Node | `k8s-{kn.id}` | `k8s-8b1f9c23-4e5d-...` |
| Agent | `agent-{a.id}` | `agent-ae7b3c12-...` |
| Pod | `pod-{p.id}` | `pod-f47ac10b-...` |
| K8s Service | `svc-{s.id}` | `svc-12f4cd72-...` |
| Ingress | `ing-{i.id}` | `ing-9b83aa11-...` |

### Status Mapping

**VM status:**
- `running` → `healthy`
- `stopped` → `down`
- other → `unknown`

**Kubernetes Node status:**
- `Ready` → `healthy`
- `NotReady` → `degraded`
- other → `down`

**Agent status:**
- `active` → `healthy`
- other → `down`

**Pod status:**
- `Running` → `healthy`
- `Pending` → `degraded`
- other → `down`

### Agent-VM Deduplication

Agents deployed on VMs would appear as duplicate nodes in the topology. The handler prevents this by:

1. Collecting all VM hostnames into a `Set<string> vmHostnames`
2. Filtering out agents where `agent.host` is in `vmHostnames`

This means VMs with a linked TFO-Agent show only the VM node (with its agent's monitoring data accessible through the VM's `agent_id` reference).

### Cluster Connection Inference

For each K8s cluster with ≥2 nodes, the handler creates hub-and-spoke connections:

```typescript
const hub = nodeIds[0];  // First node is the "hub"
for (let i = 1; i < nodeIds.length; i++) {
  connections.push(makeConnection(
    `conn-k8s-cluster-${hub}-${nodeIds[i]}`,
    hub,
    nodeIds[i],
    { type: "k8s-cluster-internal" },
    6443,  // Kubernetes API server port
  ));
}
```

## Query Parameters

```typescript
class GetNetworkTopologyQuery {
  constructor(
    organizationId: string,
    depth?: number,      // Depth limit for topology traversal (future use)
    cluster?: string,    // Filter to a specific cluster name
    namespace?: string,  // Filter to a specific K8s namespace
  ) {}
}
```

When `cluster` is specified, the K8s node query adds `andWhere("kn.cluster_name = :cluster", { cluster })`.

## Database Schema

### PostgreSQL Tables (range 1721*)

```mermaid
erDiagram
    network_nodes {
        uuid id PK
        varchar name
        varchar type
        varchar status
        varchar ip_address
        varchar mac_address
        varchar os_type
        varchar environment
        text[] tags
        jsonb metadata
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    network_connections {
        uuid id PK
        uuid source_node_id FK
        uuid target_node_id FK
        int port
        varchar protocol
        varchar status
        jsonb metadata
        uuid organization_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    network_nodes ||--o{ network_connections : "source"
    network_nodes ||--o{ network_connections : "target"
```

## CQRS Registration

All handlers are registered via `NetworkMapCommandHandlers` and `NetworkMapQueryHandlers` arrays:

```typescript
// network-map.module.ts
providers: [
  ...NetworkMapCommandHandlers,   // Create/Update/Delete Node/Connection
  ...NetworkMapQueryHandlers,     // Get/List Nodes + GetNetworkTopology + Flow/DNS/Paths/Traffic
]
```

`GetNetworkTopologyHandler` is included in `NetworkMapQueryHandlers`.

## REST API

Base path: `/api/v2/network-map`

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| GET | `/topology` | `network-map:read` | Get full network topology graph |
| GET | `/nodes` | `network-map:read` | List all nodes with optional filters |
| GET | `/nodes/:id` | `network-map:read` | Get node details |
| POST | `/nodes` | `network-map:create` | Manually create a node |
| PUT | `/nodes/:id` | `network-map:update` | Update node |
| DELETE | `/nodes/:id` | `network-map:delete` | Remove node |
| GET | `/nodes/:id/connections` | `network-map:read` | Get node connections |
| POST | `/connections` | `network-map:create` | Create connection |
| DELETE | `/connections/:id` | `network-map:delete` | Remove connection |
| GET | `/flows` | `network-map:read` | Get network flow data |
| GET | `/dns-queries` | `network-map:read` | Get DNS query analytics |
| GET | `/paths` | `network-map:read` | Get network path analysis |
| GET | `/traffic/:nodeId` | `network-map:read` | Get per-node traffic stats |

### Topology Query Parameters

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `cluster` | string | — | Filter to specific cluster name |
| `namespace` | string | — | Filter to specific K8s namespace |
| `depth` | number | — | Reserved for future traversal depth limiting |

### Topology Response

```json
{
  "nodes": [
    {
      "id": "vm-3fa85f64-5717-4562-b3fc-2c963f66afa6",
      "name": "web-server-1",
      "type": "server",
      "status": "healthy",
      "ipAddress": "10.0.0.1",
      "metadata": {
        "provider": "aws",
        "region": "ap-southeast-1",
        "zone": "ap-southeast-1a",
        "instanceType": "t3.medium",
        "osType": "linux",
        "cpuCores": 2,
        "memoryGb": 4
      }
    },
    {
      "id": "k8s-8b1f9c23-4e5d-4f6b-b3c7-1a2b3c4d5e6f",
      "name": "k8s-worker-1",
      "type": "server",
      "status": "healthy",
      "ipAddress": null,
      "metadata": {
        "cluster_id": "cluster-prod",
        "cluster_name": "prod",
        "kubernetes_version": "1.28.5",
        "provider": "eks"
      }
    }
  ],
  "connections": [
    {
      "id": "conn-k8s-cluster-k8s-node-1-k8s-node-2",
      "sourceNodeId": "k8s-node-1",
      "targetNodeId": "k8s-node-2",
      "port": 6443,
      "status": "active",
      "metadata": {
        "type": "k8s-cluster-internal"
      }
    }
  ],
  "clusters": [
    {
      "id": "cluster-prod",
      "name": "prod",
      "provider": "eks",
      "region": "ap-southeast-1",
      "nodeIds": ["k8s-node-1", "k8s-node-2", "k8s-node-3"]
    }
  ],
  "summary": {
    "totalNodes": 25,
    "healthyNodes": 22,
    "degradedNodes": 2,
    "downNodes": 1,
    "unknownNodes": 0,
    "totalConnections": 18,
    "totalClusters": 2
  },
  "generatedAt": 1751356800000
}
```

## Data Sources

The topology builder joins data from multiple tables maintained by other modules:

| Table | Owner Module | Contents |
|-------|-------------|----------|
| `vm_instances` | VM Monitoring | Virtual machines with provider/region/zone/status |
| `kubernetes_nodes` | Kubernetes Monitoring | K8s nodes with cluster membership |
| `agents` | Agent Module | TFO-Agent registrations |
| `kubernetes_pods` | Kubernetes Monitoring | Pod instances with node placement |
| `kubernetes_services` | Kubernetes Monitoring | K8s services with cluster IPs and ports |
| `kubernetes_ingresses` | Kubernetes Monitoring | K8s ingresses with rules and TLS |

## Data Flow Diagram

```mermaid
flowchart LR
    FE["Frontend\n(Vue 3 Topology View)"] --> |GET /topology| API["NetworkMap.controller.ts\n/api/v2/network-map"]
    API --> |QueryBus| TopologyHandler["GetNetworkTopologyHandler"]
    
    TopologyHandler --> |Query| VMs[("vm_instances\n(PostgreSQL)")]
    TopologyHandler --> |Query| K8sNodes[("kubernetes_nodes\n(PostgreSQL)")]
    TopologyHandler --> |Query| Agents[("agents\n(PostgreSQL)")]
    TopologyHandler --> |Query (if k8s)| Pods[("kubernetes_pods\n(PostgreSQL)")]
    TopologyHandler --> |Query (if k8s)| Services[("kubernetes_services\n(PostgreSQL)")]
    TopologyHandler --> |Query (if k8s)| Ingresses[("kubernetes_ingresses\n(PostgreSQL)")]
    
    VMs --> |Mapped| Topology["NetworkTopologyResult\n{ nodes, connections, clusters, summary }"]
    K8sNodes --> |Mapped| Topology
    Agents --> |Filtered/Mapped| Topology
    Pods --> |Mapped| Topology
    Services --> |Mapped| Topology
    Ingresses --> |Mapped| Topology
    
    Topology --> FE
    
    TFOAgent["TFO-Agent\n(K8s cluster)"] --> |Sync| AgentMod["Agent Module"]
    AgentMod --> Agents
    K8sMod["Kubernetes Module\n(node/pod/svc/ing sync)"] --> K8sNodes
    K8sMod --> Pods
    K8sMod --> Services
    K8sMod --> Ingresses
    VMSyncJob["VM Discovery\n(cloud provider APIs)"] --> VMs
```

## Testing

### Running Tests

```bash
cd backend
pnpm jest src/modules/monitoring/network-map --coverage
```

### Test Files

| File | Coverage | Description |
|------|----------|-------------|
| `__tests__/GetNetworkTopologyHandler.spec.ts` | GetNetworkTopologyHandler | Empty topology, VM mapping, K8s node mapping, cluster grouping, cluster connections, agent deduplication, status mapping, timestamp |

### Key Test Scenarios

**Empty topology:**
```typescript
it('returns empty topology when no resources found', async () => {
  const result = await handler.execute(new GetNetworkTopologyQuery(ORG_ID));
  expect(result.nodes).toEqual([]);
  expect(result.connections).toEqual([]);
  expect(result.clusters).toEqual([]);
  expect(result.summary.totalNodes).toBe(0);
});
```

**VM status mapping:**
```typescript
it('maps running VM to healthy status', async () => {
  // vm.status = "running" → node.status = "healthy"
  const result = await handler.execute(query);
  expect(result.nodes[0].status).toBe('healthy');
});

it('maps stopped VM to down status', async () => {
  // vm.status = "stopped" → node.status = "down"
  const result = await handler.execute(query);
  expect(result.nodes[0].status).toBe('down');
});
```

**K8s cluster connection inference:**
```typescript
it('creates hub-and-spoke connections between k8s nodes in same cluster', async () => {
  // 2 nodes in same cluster → 1 connection port 6443
  const k8sConnections = result.connections.filter(
    c => c.metadata?.type === 'k8s-cluster-internal'
  );
  expect(k8sConnections).toHaveLength(1);
  expect(k8sConnections[0].port).toBe(6443);
});
```

**Agent-VM deduplication:**
```typescript
it('deduplicates agents that share hostname with VMs', async () => {
  // Agent with host="server-1" is excluded when VM with hostname="server-1" exists
  const agentNodes = result.nodes.filter(n => n.id.startsWith('agent-'));
  expect(agentNodes).toHaveLength(0);
});
```

**Cluster grouping:**
```typescript
it('includes k8s cluster summary in clusters array', async () => {
  // 2 K8s nodes with same cluster_id → 1 cluster with nodeIds.length=2
  expect(result.clusters).toHaveLength(1);
  expect(result.clusters[0].nodeIds).toHaveLength(2);
});
```

## Coverage Targets

- Domain layer: ≥95%
- Application layer: ≥90%
- Infrastructure layer: ≥85%
- Presentation layer: ≥85%

## Seed Data

Network map seeds create example topology entries in `network_nodes` and `network_connections` tables for the development environment. The seed data represents a realistic multi-region deployment with:

- 5 VM nodes (3 web tier, 1 app tier, 1 database)
- 6 K8s nodes across 2 clusters (prod: 4 nodes, staging: 2 nodes)
- 3 agent nodes (standalone servers)
- 18 connections (intra-cluster + cross-tier)

## OpenAPI Reference

Swagger documentation available at `/api/v2/docs` under the "Network Map" tag. All endpoints require Bearer token authentication.

Swagger decorators:
- `@ApiTags("Network Map")` on the controller class
- `@ApiBearerAuth()` on the controller class
- `@ApiOperation({ summary: "..." })` on each endpoint method
- `@ApiResponse({ status: 200, ... })` on primary responses

## Multi-Tenancy

All topology queries are scoped to `organization_id`. The handler includes `WHERE vm.organization_id = :organizationId` and equivalent filters on every query to ensure complete tenant isolation. Clusters are only built from nodes belonging to the requesting organization.

## Future Enhancements

- **Real-time topology updates** via WebSocket push when K8s/VM sync events occur
- **Path analysis** (`GetNetworkPathsHandler`) — find all routes between two nodes
- **Traffic flow visualization** (`GetNetworkFlowsHandler`) — overlay byte/packet rates on edges
- **DNS query analytics** (`GetDnsQueriesHandler`) — show DNS resolution patterns from agent captures
- **Depth parameter** — implement BFS/DFS traversal depth limiting for very large topologies
