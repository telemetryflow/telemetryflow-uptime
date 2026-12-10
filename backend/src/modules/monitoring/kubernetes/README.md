# Kubernetes Monitoring Module

The Kubernetes Monitoring module provides full lifecycle management for Kubernetes clusters connected to TelemetryFlow. It handles cluster registration, state synchronization from TFO-Agent, real-time metrics ingestion via ClickHouse, pod log aggregation from three sources, and supports proxied live queries to the TFO-Agent's in-cluster HTTP API.

---

## Architecture Overview

```mermaid
flowchart TB
    subgraph Presentation
        CC[ClusterController\n/api/v2/monitoring/kubernetes]
        DC[DeploymentController]
        NC[NetworkResourcesController]
        SC[StorageController]
        PW[PrometheusWriteController]
        AP[AgentProxyController]
    end

    subgraph Application
        direction TB
        subgraph Commands
            RC[RegisterClusterCommand]
            ARC[AgentRegisterClusterCommand]
            UC[UpdateClusterCommand]
            DeC[DeregisterClusterCommand]
            SYNC[SyncClusterStateCommand]
            BAPI[BindApiKeyToClusterCommand]
            SD[SyncDeploymentCommand]
        end
        subgraph Queries
            LC[ListClustersQuery]
            GC[GetClusterQuery]
            GS[GetKubernetesStatsQuery]
            GO[GetKubernetesOverviewQuery]
            GNM[GetK8sNodeMetricsQuery]
            GPD[GetPodDetailQuery]
            GPL[GetPodLogsQuery]
            GND[GetNodeDetailQuery]
        end
    end

    subgraph Domain
        direction TB
        KC[KubernetesCluster - Aggregate]
        VOS[Value Objects: ClusterId, K8sProvider, ClusterStatus]
        ENT[Entities: Node, Pod, Namespace, Deployment, Service, Ingress, PV, PVC, Workload, Event]
        REPO[Repository Interfaces: ICluster, INode, IPod, INamespace, IDeployment, IService, IIngress, IPV, IPVC, IWorkload, IEvent]
    end

    subgraph Infrastructure
        direction TB
        PG[PostgreSQL: 17 tables\nclusters, nodes, pods, namespaces,\ndeployments, services, ingresses,\npvs, pvcs, workloads, events, ...]
        CH[ClickHouse: kubernetes_metrics\nkubernetes_metrics_1m/_1h/_1d\nkubernetes_pod_logs\nkubernetes_events\nprometheus_metrics]
    end

    Presentation --> Application
    Application --> Domain
    Domain --> Infrastructure
```

---

## DDD Layer Breakdown

### Domain Layer (`domain/`)

#### Aggregate Root

| Class | Type | Description |
|-------|------|-------------|
| `KubernetesCluster` | Aggregate Root | Top-level cluster entity with provider, status, and counts |

#### Entities

| Entity | Description |
|--------|-------------|
| `KubernetesNode` | Worker/master node with capacity and conditions |
| `KubernetesPod` | Pod with phase, containers, resource requests/limits |
| `KubernetesNamespace` | Namespace with status and resource quotas |
| `KubernetesDeployment` | Deployment with replica counts and conditions |
| `KubernetesService` | Service with type, ports, cluster IP, external IPs |
| `KubernetesIngress` | Ingress with rules, TLS, and load balancer status |
| `KubernetesPersistentVolume` | PV with capacity, access modes, reclaim policy |
| `KubernetesPersistentVolumeClaim` | PVC with phase and bound PV |
| `KubernetesWorkload` | Generic workload (DaemonSet, StatefulSet, ReplicaSet) |
| `KubernetesEvent` | Cluster event with reason, type, source |

#### Value Objects

| Class | Description |
|-------|-------------|
| `ClusterId` | UUID-based cluster identifier |
| `K8sProvider` | Enum: eks, gke, aks, ack, cce, self-managed, k3s, kind, minikube, rancher, openshift, okd, microshift, kubesphere, other |
| `ClusterStatus` | Enum: connected, disconnected, unknown, error |
| `NodeStatus` | Enum: Ready, NotReady, Unknown |
| `PodPhase` | Enum: Pending, Running, Succeeded, Failed, Unknown |
| `NamespaceStatus` | Enum: Active, Terminating |

#### KubernetesCluster Aggregate — Key Methods

```typescript
// Create new cluster (manual registration)
KubernetesCluster.create({ name, provider, organizationId, ... })

// Reconstitute from DB
KubernetesCluster.reconstitute({ id, name, status, nodeCount, ... })

// Update metadata
cluster.update({ name?, displayName?, apiServerUrl?, version?, region?, labels?, annotations? })

// Bind or unbind an API key for TFO-Agent authentication
cluster.bindApiKey(apiKeyId: string | null)

// Update operational status
cluster.updateStatus(ClusterStatusEnum.CONNECTED)

// Update resource counts (from agent sync)
cluster.updateCounts(nodeCount: number, podCount: number, namespaceCount: number)

// Update TFO-Agent endpoint for live proxied queries
cluster.updateAgentEndpoint(endpoint: string | undefined)

// Soft-delete
cluster.delete()
```

### Application Layer (`application/`)

**Commands:**

| Command | Handler | Description |
|---------|---------|-------------|
| `RegisterClusterCommand` | `RegisterClusterHandler` | Manual cluster registration with name uniqueness check |
| `AgentRegisterClusterCommand` | `AgentRegisterClusterHandler` | Find-or-create cluster from TFO-Agent (idempotent) |
| `UpdateClusterCommand` | `UpdateClusterHandler` | Update cluster metadata |
| `DeregisterClusterCommand` | `DeregisterClusterHandler` | Soft-delete cluster and all resources |
| `SyncClusterStateCommand` | `SyncClusterStateHandler` | Full state sync from TFO-Agent payload (nodes, pods, namespaces, deployments, services, ingresses) |
| `BindApiKeyToClusterCommand` | `BindApiKeyToClusterHandler` | Bind/unbind an API key for agent authentication |
| `SyncDeploymentCommand` | `SyncDeploymentHandler` | Update single deployment replica counts |

**Queries:**

| Query | Handler | Description |
|-------|---------|-------------|
| `ListClustersQuery` | `ListClustersHandler` | Paginated cluster list with filters |
| `GetClusterQuery` | `GetClusterHandler` | Single cluster detail |
| `GetKubernetesStatsQuery` | `GetKubernetesStatsHandler` | Aggregated K8S statistics |
| `GetKubernetesOverviewQuery` | `GetKubernetesOverviewHandler` | Dashboard overview with time-series from ClickHouse |
| `GetK8sNodeMetricsQuery` | `GetK8sNodeMetricsHandler` | Per-node CPU%, memory%, disk, network time-series |
| `GetPodDetailQuery` | `GetPodDetailHandler` | Pod metadata + live container info |
| `GetPodLogsQuery` | `GetPodLogsHandler` | Multi-source pod logs (pod_logs + events + main logs) |
| `GetNodeDetailQuery` | `GetNodeDetailHandler` | Node detail with conditions |
| `GetKVMetricsQuery` | `GetPVMetricsHandler` | Persistent volume metrics |
| `GetApiServerMetricsQuery` | `GetApiServerMetricsHandler` | API server health and request rates |
| `GetCoreDnsMetricsQuery` | `GetCoreDnsMetricsHandler` | CoreDNS query rates and latency |

### Infrastructure Layer (`infrastructure/`)

**PostgreSQL Tables (17 total):**

| Table | Description |
|-------|-------------|
| `kubernetes_clusters` | Cluster registration with provider, status, apiKeyId |
| `kubernetes_nodes` | Node inventory with capacity, allocatable, conditions |
| `kubernetes_pods` | Pod inventory with phase, containers, resource specs |
| `kubernetes_namespaces` | Namespace inventory with resource quotas |
| `kubernetes_deployments` | Deployment specs and replica states |
| `kubernetes_services` | Services with type, ports, external IPs, selectors |
| `kubernetes_ingresses` | Ingress rules, TLS, and load balancer status |
| `kubernetes_pvs` | Persistent volumes with capacity and access modes |
| `kubernetes_pvcs` | PVC claims with bound PV reference |
| `kubernetes_workloads` | DaemonSets, StatefulSets, ReplicaSets |
| `kubernetes_events` | Cluster events (Warning/Normal) |

**ClickHouse Tables / Views:**

| Table / View | Engine | Description |
|--------------|--------|-------------|
| `kubernetes_metrics` | ReplacingMergeTree | Raw K8S metrics from TFO-Agent |
| `kubernetes_metrics_1m` | AggregatingMergeTree | 1-minute rollup MV |
| `kubernetes_metrics_1h` | AggregatingMergeTree | 1-hour rollup MV |
| `kubernetes_metrics_1d` | AggregatingMergeTree | 1-day rollup MV |
| `kubernetes_pod_logs` | MergeTree | TFO-Agent collected pod logs |
| `kubernetes_events` | MergeTree | Kubernetes events from agent |
| `kubernetes_node_logs` | MergeTree | Node-level system logs |
| `prometheus_metrics` | ReplacingMergeTree | Prometheus format metrics |

**PostgreSQL Migrations (17):**
- `1711000000011` through `1711000000027` — full schema evolution

**ClickHouse Migrations (16):**
- `1711000000015` through `1711000000030` — tables, views, and schema fixes

### Presentation Layer (`presentation/`)

**Controllers:**

| Controller | Base Path | Description |
|------------|-----------|-------------|
| `ClusterController` | `/api/v2/monitoring/kubernetes` | Cluster CRUD, stats, overview, metrics |
| `DeploymentController` | `/api/v2/monitoring/kubernetes/clusters/:id/deployments` | Deployment list and details |
| `NetworkResourcesController` | `/api/v2/monitoring/kubernetes/clusters/:id/network` | Services, endpoints, ingresses |
| `StorageController` | `/api/v2/monitoring/kubernetes/clusters/:id/storage` | PVs and PVCs |
| `PrometheusWriteController` | `/api/v2/monitoring/kubernetes/:id/prometheus` | Remote write endpoint for Prometheus metrics |
| `AgentProxyController` | `/api/v2/monitoring/kubernetes/:id/proxy` | Proxy to TFO-Agent's live K8S HTTP API |

---

## API Endpoints

### Cluster Management

| Method | Path | Auth | Permission | Description |
|--------|------|------|------------|-------------|
| `GET` | `/api/v2/monitoring/kubernetes/stats` | JWT | `monitoring:kubernetes:read` | Aggregated K8S resource counts |
| `GET` | `/api/v2/monitoring/kubernetes/overview` | JWT | `monitoring:kubernetes:read` | Dashboard overview with time-series |
| `GET` | `/api/v2/monitoring/kubernetes/clusters` | JWT | `monitoring:kubernetes:read` | List clusters |
| `POST` | `/api/v2/monitoring/kubernetes/clusters` | JWT | `monitoring:kubernetes:write` | Register cluster (manual) |
| `POST` | `/api/v2/monitoring/kubernetes/clusters/agent-register` | API Key | — | Find-or-create cluster (TFO-Agent) |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id` | JWT | `monitoring:kubernetes:read` | Get cluster detail |
| `PUT` | `/api/v2/monitoring/kubernetes/clusters/:id` | JWT | `monitoring:kubernetes:write` | Update cluster |
| `DELETE` | `/api/v2/monitoring/kubernetes/clusters/:id` | JWT | `monitoring:kubernetes:delete` | Deregister cluster |
| `POST` | `/api/v2/monitoring/kubernetes/clusters/:id/bind-api-key` | JWT | `monitoring:kubernetes:write` | Bind API key to cluster |
| `POST` | `/api/v2/monitoring/kubernetes/clusters/:id/sync` | API Key | — | Sync cluster state from TFO-Agent |

### Metrics

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/metrics/nodes` | Per-node CPU%, memory%, disk, network time-series |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/metrics/api-server` | API server request rates and latency |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/metrics/coredns` | CoreDNS query rates and cache hits |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/metrics/pv` | Persistent volume usage metrics |
| `POST` | `/api/v2/monitoring/kubernetes/:id/prometheus/api/v1/write` | Prometheus remote write (protobuf) |

### Workload Resources

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/nodes` | List nodes |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/nodes/:name` | Node detail |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/namespaces` | List namespaces |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/pods` | List pods |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/pods/:name` | Pod detail |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/pods/:name/logs` | Pod logs (multi-source) |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/deployments` | List deployments |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/deployments/:name` | Deployment detail |

### Network Resources

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/network/services` | List services |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/network/endpoints` | List endpoints |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/network/ingresses` | List ingresses |

### Storage Resources

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/storage/pvs` | List persistent volumes |
| `GET` | `/api/v2/monitoring/kubernetes/clusters/:id/storage/pvcs` | List persistent volume claims |

---

## Database Schema

### `kubernetes_clusters` (PostgreSQL)

```sql
CREATE TABLE kubernetes_clusters (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(255) NOT NULL,
  display_name      VARCHAR(255),
  api_server_url    VARCHAR(1024),
  version           VARCHAR(50),
  provider          VARCHAR(50) DEFAULT 'self-managed',   -- K8sProviderEnum
  region            VARCHAR(100),
  status            VARCHAR(50) DEFAULT 'unknown',        -- ClusterStatusEnum
  node_count        INTEGER DEFAULT 0,
  pod_count         INTEGER DEFAULT 0,
  namespace_count   INTEGER DEFAULT 0,
  labels            JSONB DEFAULT '{}',
  annotations       JSONB DEFAULT '{}',
  api_key_id        UUID REFERENCES api_keys(id),         -- TFO-Agent auth key
  agent_endpoint    VARCHAR(1024),                        -- TFO-Agent HTTP API
  organization_id   UUID NOT NULL REFERENCES organizations(organization_id),
  workspace_id      UUID,
  tenant_id         UUID,
  created_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at        TIMESTAMP WITH TIME ZONE
);
CREATE UNIQUE INDEX idx_k8s_cluster_name_org ON kubernetes_clusters(name, organization_id)
  WHERE deleted_at IS NULL;
```

### `kubernetes_metrics` (ClickHouse)

```sql
CREATE TABLE ${database}.kubernetes_metrics (
  organization_id  UUID,
  cluster_id       UUID,
  node_name        String,
  namespace        String,
  pod_name         String,
  container_name   String,
  metric_name      String,
  timestamp        DateTime64(3),
  value            Float64,
  labels           Map(String, String),
  ingestion_time   DateTime64(3) DEFAULT now64(3)
)
ENGINE = ReplacingMergeTree(ingestion_time)
PARTITION BY toYYYYMM(timestamp)
ORDER BY (organization_id, cluster_id, metric_name, node_name, timestamp)
TTL toDateTime(timestamp) + INTERVAL 30 DAY;
```

---

## ClickHouse Query Pattern

All datetime comparisons against `DateTime64` columns MUST use `parseDateTime64BestEffort`:

```typescript
// Correct — works with ISO 8601 strings from frontend
`timestamp >= parseDateTime64BestEffort('${fromIso}', 3)`
`timestamp <= parseDateTime64BestEffort('${toIso}', 3)`

// Wrong — causes "Cannot convert string to type DateTime64(3)" at runtime
`timestamp >= '${fromIso}'`
`timestamp >= toDateTime64('${fromIso}', 3)`  // toDateTime64 also fails on ISO strings
```

---

## RBAC Scope

| Permission | Minimum Tier | Description |
|------------|-------------|-------------|
| `monitoring:kubernetes:read` | Tier 4 (Viewer) | View clusters, metrics, workloads |
| `monitoring:kubernetes:write` | Tier 3 (Developer) | Register/update clusters and workloads |
| `monitoring:kubernetes:delete` | Tier 2 (Administrator) | Deregister clusters |

Agent-initiated endpoints (agent-register, sync) use API Key authentication.

---

## TFO-Agent Integration

```mermaid
sequenceDiagram
    participant TFO as TFO-Agent (K8S)
    participant API as TFO Platform API
    participant PG as PostgreSQL
    participant CH as ClickHouse

    TFO->>API: POST /monitoring/kubernetes/clusters/agent-register
    Note over API: Validates API Key (TfoApiKeyGuard)
    API->>PG: UPSERT kubernetes_clusters (find-or-create)
    API-->>TFO: { id: "cluster-uuid", isNew: true }

    TFO->>API: POST /monitoring/kubernetes/clusters/{id}/sync
    Note over API: Full state payload: nodes, pods, namespaces,\ndeployments, services, ingresses, PVs, PVCs
    API->>PG: Upsert all resource tables
    API->>PG: UPDATE cluster node_count, pod_count, namespace_count

    loop Metrics (every 30s)
        TFO-->>CH: OTLP metrics → k8s.* prefix
        Note over CH: ReplacingMergeTree deduplication
        CH->>CH: Aggregate via MVs (1m, 1h, 1d)
    end

    opt Live Proxy Queries
        API->>TFO: HTTP proxy to agent_endpoint/api/v1/...
        TFO-->>API: Live kubectl-equivalent data
        API-->>Client: Streamed response
    end
```

### Agent Sync Phase Details

The `SyncClusterStateHandler` processes the full cluster state in 11 phases:
1. Validate cluster exists and belongs to org
2. Upsert nodes (with capacity, allocatable, conditions, labels)
3. Upsert namespaces (with resource quotas)
4. Upsert pods (with containers, phase, resource specs)
5. Upsert deployments (with replica counts, conditions)
6. Upsert services (with type, ports, cluster IP, external IPs, selectors)
7. Upsert ingresses (with rules, TLS, load balancer status)
8. Upsert persistent volumes
9. Upsert persistent volume claims
10. Upsert workloads (DaemonSets, StatefulSets, ReplicaSets)
11. Update cluster resource counts

---

## Pod Logs — Multi-Source Aggregation

`GetPodLogsHandler` queries three ClickHouse sources in parallel and merges/deduplicates:

```mermaid
flowchart LR
    PL[kubernetes_pod_logs\nTFO-Agent collected logs]
    EV[kubernetes_events\nK8S warning/normal events]
    ML[logs table\nOTLP/FluentBit container logs]

    PL --> MRG{Merge + Sort\nby timestamp}
    EV --> MRG
    ML --> MRG
    MRG --> DEDUP{Deduplicate\ntimestamp+body}
    DEDUP --> RESULT[Unified log stream]
```

All three sources use `parseDateTime64BestEffort` for datetime filtering.

---

## Metric Prefixes and MV Routing

TelemetryFlow metric names for Kubernetes use the `k8s.*` prefix:

| Prefix | Routed To | Description |
|--------|-----------|-------------|
| `k8s.*` | `kubernetes_metrics` + MVs | Standard K8S node/pod metrics |
| `container.cadvisor.*` | `kubernetes_metrics` | cAdvisor container metrics |
| `prometheus.*` | `prometheus_metrics` | Raw Prometheus scrape data |

The `TelemetryGraphService` routes `k8s.*` queries to the appropriate MV based on the time interval:

| Interval | MV Used | Granularity |
|----------|---------|-------------|
| ≤ 30m | `kubernetes_metrics` (raw) | Second-level |
| ≤ 3h | `kubernetes_metrics_1m` | 1-minute |
| ≤ 7d | `kubernetes_metrics_1h` | 1-hour |
| > 7d | `kubernetes_metrics_1d` | 1-day |

---

## K8s Provider Reference

| Provider | Enum Value | Managed? |
|----------|-----------|---------|
| Amazon EKS | `eks` | Yes |
| Google GKE | `gke` | Yes |
| Azure AKS | `aks` | Yes |
| Alibaba ACK | `ack` | Yes |
| Huawei CCE | `cce` | Yes |
| Self-Managed | `self-managed` | No |
| K3s | `k3s` | No |
| KinD | `kind` | No (dev) |
| Minikube | `minikube` | No (dev) |
| Rancher | `rancher` | No |
| OpenShift | `openshift` | Partial |
| OKD | `okd` | No |
| MicroShift | `microshift` | No |
| KubeSphere | `kubesphere` | No |
| Other | `other` | No |

---

## API Key Binding

Each Kubernetes cluster can be bound to one API key for TFO-Agent authentication:

```mermaid
sequenceDiagram
    participant Admin
    participant API as TFO Platform
    participant DB as PostgreSQL

    Admin->>API: POST /api-keys (create key type=kubernetes)
    API->>DB: INSERT api_keys

    Admin->>API: POST /monitoring/kubernetes/clusters/:id/bind-api-key
    Note over API: { "apiKeyId": "key-uuid" }
    API->>DB: UPDATE kubernetes_clusters SET api_key_id

    Note over Admin: Distribute key to TFO-Agent
    Note over Admin: Agent uses X-TFO-Key header
```

The `TfoApiKeyGuard` validates the `X-TFO-Key` header on agent-initiated endpoints and extracts `organizationId` from the key.

---

## Testing

### Coverage Targets

| Layer | Target |
|-------|--------|
| Domain (aggregate + value objects) | 95% |
| Application (handlers) | 90% |
| Infrastructure | 85% |
| Presentation (controllers) | 85% |

### Test Files

```
__tests__/
├── KubernetesCluster.spec.ts         - Aggregate creation, update, status, counts
├── RegisterCluster.handler.spec.ts   - Registration handler with uniqueness check
├── SyncClusterState.handler.spec.ts  - Full 11-phase state sync
├── GetK8sNodeMetrics.handler.spec.ts - Per-node metrics query
├── GetKubernetesOverview.handler.spec.ts - Dashboard overview
├── ListDeployments.handler.spec.ts   - Deployment list query
├── ListNodes.handler.spec.ts         - Node list query
├── ListPods.handler.spec.ts          - Pod list query
└── Cluster.controller.spec.ts         - HTTP layer tests
```

### Running Tests

```bash
# Run all kubernetes module tests
pnpm test --testPathPattern="monitoring/kubernetes"

# With coverage
pnpm test:cov --testPathPattern="monitoring/kubernetes"
```

---

## Error Handling

| Error | HTTP Status | Trigger |
|-------|-------------|---------|
| `ConflictException` | 409 | Cluster name already exists in organization |
| `NotFoundException` | 404 | Cluster/resource ID not found |
| `UnauthorizedException` | 401 | Invalid JWT or API key |
| `ForbiddenException` | 403 | Insufficient permissions |
| `BadRequestException` | 400 | Invalid request parameters |

Domain-layer errors use `DomainError` subclasses mapped to HTTP 400 by the global exception filter.

---

## Component Registry IDs

Frontend components referencing Kubernetes module use registry ID prefix `K8S`:

| Type | ID Range | Count |
|------|----------|-------|
| Graphs | `K8S1####` | 79 |
| Stat Panels | `K8S2####` | — |
| DataTables | `K8S3####` | 8 (clusters, nodes, pods, namespaces, deployments, services, endpoints, ingresses) |
