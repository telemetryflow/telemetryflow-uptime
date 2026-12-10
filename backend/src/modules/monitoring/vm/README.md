# Virtual Machine Monitoring Module

The VM Monitoring module tracks virtual machines, bare-metal servers, and cloud instances connected to the TelemetryFlow platform. It manages VM registration, heartbeat tracking, real-time metrics ingestion via ClickHouse, and integrates with the TFO-Agent to correlate host-level telemetry.

---

## Architecture Overview

```mermaid
flowchart TB
    subgraph Presentation
        VMC[VMController\n/api/v2/monitoring/vms]
    end

    subgraph Application
        direction TB
        subgraph Commands
            RVM[RegisterVMCommand]
            UVM[UpdateVMCommand]
            DVM[DeregisterVMCommand]
            HVM[RecordVMHeartbeatCommand]
        end
        subgraph Queries
            GVM[GetVMQuery]
            LVM[ListVMsQuery]
        end
        subgraph Handlers
            RVMH[RegisterVMHandler]
            UVMH[UpdateVMHandler]
            DVMH[DeregisterVMHandler]
            HVMH[RecordVMHeartbeatHandler]
            GVMH[GetVMHandler]
            LVMH[ListVMsHandler]
            SVMH[SyncVMFromHeartbeatHandler]
        end
    end

    subgraph Domain
        direction TB
        subgraph Aggregates
            VM[VirtualMachine]
        end
        subgraph ValueObjects
            VMID[VMId]
            VMPROV[VMProviderEnum]
            VMSTAT[VMStatusEnum]
            OSTYPE[OSTypeEnum]
        end
        subgraph Repositories
            IVMR[IVMRepository]
        end
    end

    subgraph Infrastructure
        direction TB
        VME[VirtualMachine.entity - PostgreSQL]
        VMREP[VMRepository]
        VMMAP[VMMapper]
        subgraph ClickHouse
            VMM[vm_metrics - raw MergeTree]
            VMM1m[vm_metrics_1m - 1-minute MV]
            VMM1h[vm_metrics_1h - 1-hour MV]
            VMM1d[vm_metrics_1d - 1-day MV]
        end
    end

    VMC --> Commands
    VMC --> Queries
    Commands --> Handlers
    Queries --> Handlers
    Handlers --> Domain
    Domain --> Persistence
    VMC --> ClickHouse
```

---

## DDD Layer Breakdown

### Domain Layer (`domain/`)

| Class | Type | Description |
|-------|------|-------------|
| `VirtualMachine` | Aggregate Root | Core entity representing a monitored VM or bare-metal host |
| `VMId` | Value Object | UUID-based identifier |
| `VMProviderEnum` | Enum | aws, gcp, azure, vmware, proxmox, bare-metal, rancher, k3s, other |
| `VMStatusEnum` | Enum | running, stopped, terminated, unknown |
| `OSTypeEnum` | Enum | linux, windows, other |
| `IVMRepository` | Repository Interface | Persistence contract |

#### VirtualMachine Aggregate — Key Methods

```typescript
// Create a new VM record
VirtualMachine.create({ name, provider, osType, organizationId, ... })

// Reconstitute from DB
VirtualMachine.reconstitute({ id, name, status, ... })

// Update VM properties
vm.update(updates: Partial<VirtualMachineProps>)

// Record heartbeat — sets lastSeen and status to RUNNING
vm.recordHeartbeat()

// Soft-delete
vm.delete()
```

### Application Layer (`application/`)

**Commands:**

| Command | Handler | Description |
|---------|---------|-------------|
| `RegisterVMCommand` | `RegisterVMHandler` | Create VM record; validates name uniqueness per org |
| `UpdateVMCommand` | `UpdateVMHandler` | Update VM properties (hostname, IPs, labels, etc.) |
| `DeregisterVMCommand` | `DeregisterVMHandler` | Soft-delete a VM |
| `RecordVMHeartbeatCommand` | `RecordVMHeartbeatHandler` | Update lastSeen and set status RUNNING |

**Queries:**

| Query | Handler | Description |
|-------|---------|-------------|
| `GetVMQuery` | `GetVMHandler` | Fetch single VM by ID |
| `ListVMsQuery` | `ListVMsHandler` | Paginated VM list with filters |

**Additional Handlers:**
- `SyncVMFromHeartbeatHandler` — Upsert VM from TFO-Agent heartbeat payload (find-or-create by host)

**DTOs:**
- `VMResponseDto` — Full VM detail including provider, OS, resource specs
- `VMListResponseDto` — Paginated list result

### Infrastructure Layer (`infrastructure/`)

**PostgreSQL Entity:**

| Entity | Table | Description |
|--------|-------|-------------|
| `VirtualMachine.entity` | `virtual_machines` | VM registration records |

**Migrations:**
- `1711000000031-CreateVMsTable` — Creates `virtual_machines` table with all columns
- `1711000000032-AddHostIdToVMs` — Adds `host_id` column for TFO-Agent correlation

**ClickHouse Tables (time-series metrics):**

| Table / View | Engine | Description |
|--------------|--------|-------------|
| `vm_metrics` | ReplacingMergeTree | Raw VM metrics (CPU, memory, disk, network) |
| `vm_metrics_1m` | AggregatingMergeTree | 1-minute rollups via materialized view |
| `vm_metrics_1h` | AggregatingMergeTree | 1-hour rollups via materialized view |
| `vm_metrics_1d` | AggregatingMergeTree | 1-day rollups via materialized view |

ClickHouse migrations:
- `1711000000034-CreateVMMetricsTable`
- `1711000000035-CreateVMMetricsViews`
- `1711000000036-AddVMMetricsIntervalViews`

### Presentation Layer (`presentation/`)

**Controller:** `VMController` — `GET|POST|PUT|DELETE /api/v2/monitoring/vms`

---

## API Endpoints

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| `GET` | `/api/v2/monitoring/vms` | `monitoring:vm:read` | List VMs with pagination |
| `POST` | `/api/v2/monitoring/vms` | `monitoring:vm:write` | Register a new VM |
| `GET` | `/api/v2/monitoring/vms/:id` | `monitoring:vm:read` | Get VM detail |
| `PUT` | `/api/v2/monitoring/vms/:id` | `monitoring:vm:write` | Update VM properties |
| `DELETE` | `/api/v2/monitoring/vms/:id` | `monitoring:vm:delete` | Deregister (soft-delete) VM |
| `POST` | `/api/v2/monitoring/vms/:id/heartbeat` | `monitoring:vm:write` | Record VM heartbeat |
| `GET` | `/api/v2/monitoring/vms/:id/metrics` | `monitoring:vm:read` | Get VM time-series metrics |

All endpoints require JWT authentication (`Authorization: Bearer <token>`).

### Request / Response Examples

**Register VM**
```json
POST /api/v2/monitoring/vms

{
  "name": "prod-web-001",
  "displayName": "Production Web Server 001",
  "hostname": "prod-web-001.internal",
  "ipAddresses": ["10.0.1.100", "192.168.0.50"],
  "provider": "aws",
  "instanceType": "t3.large",
  "region": "us-east-1",
  "zone": "us-east-1a",
  "osType": "linux",
  "osName": "Ubuntu",
  "osVersion": "22.04",
  "cpuCores": 2,
  "memoryGb": 8,
  "diskGb": 100,
  "labels": { "env": "production", "tier": "web" }
}
```

**Get VM Metrics**
```json
GET /api/v2/monitoring/vms/vm-uuid/metrics?from=2026-07-01T00:00:00Z&to=2026-07-01T01:00:00Z&metricName=cpu.usage_percent

{
  "vm": "vm-uuid",
  "from": "2026-07-01T00:00:00.000Z",
  "to": "2026-07-01T01:00:00.000Z",
  "metrics": [
    { "timestamp": "2026-07-01T00:00:00", "metric_name": "cpu.usage_percent", "value": 23.5 }
  ]
}
```

---

## Database Schema

### `virtual_machines` (PostgreSQL)

```sql
CREATE TABLE virtual_machines (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(255) NOT NULL,
  display_name    VARCHAR(255),
  hostname        VARCHAR(255),
  ip_addresses    TEXT[],                         -- ARRAY of IP strings
  provider        VARCHAR(50) NOT NULL,           -- VMProviderEnum
  instance_type   VARCHAR(100),
  region          VARCHAR(100),
  zone            VARCHAR(100),
  status          VARCHAR(50) DEFAULT 'unknown', -- VMStatusEnum
  os_type         VARCHAR(50) NOT NULL,           -- OSTypeEnum
  os_name         VARCHAR(100),
  os_version      VARCHAR(50),
  cpu_cores       INTEGER,
  memory_gb       DECIMAL(10,2),
  disk_gb         DECIMAL(10,2),
  agent_id        VARCHAR(255),                   -- links to monitoring_agents.id
  host_id         VARCHAR(255),                   -- deterministic host UUID from TFO-Agent
  labels          JSONB DEFAULT '{}',
  tags            JSONB DEFAULT '{}',
  last_seen       TIMESTAMP WITH TIME ZONE,
  organization_id UUID NOT NULL REFERENCES organizations(organization_id),
  workspace_id    UUID,
  tenant_id       UUID,
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at      TIMESTAMP WITH TIME ZONE
);
CREATE INDEX idx_vms_org ON virtual_machines(organization_id, deleted_at);
CREATE INDEX idx_vms_status ON virtual_machines(status, organization_id);
CREATE INDEX idx_vms_agent ON virtual_machines(agent_id) WHERE agent_id IS NOT NULL;
CREATE UNIQUE INDEX idx_vms_name_org ON virtual_machines(name, organization_id)
  WHERE deleted_at IS NULL;
```

### `vm_metrics` (ClickHouse)

```sql
CREATE TABLE ${database}.vm_metrics (
  organization_id  UUID,
  vm_id            UUID,
  metric_name      String,
  timestamp        DateTime64(3),
  value            Float64,
  labels           Map(String, String),
  ingestion_time   DateTime64(3) DEFAULT now64(3)
)
ENGINE = ReplacingMergeTree(ingestion_time)
PARTITION BY toYYYYMM(timestamp)
ORDER BY (organization_id, vm_id, metric_name, timestamp)
TTL toDateTime(timestamp) + INTERVAL 90 DAY;
```

---

## ClickHouse Query Pattern

All datetime parameters MUST use `parseDateTime64BestEffort`:

```typescript
// Correct
`timestamp >= parseDateTime64BestEffort('${fromIso}', 3)`
`timestamp <= parseDateTime64BestEffort('${toIso}', 3)`

// Wrong — will cause runtime error with ISO 8601 strings
`timestamp >= '${fromIso}'`
```

---

## RBAC Scope

| Permission | Minimum Tier | Description |
|------------|-------------|-------------|
| `monitoring:vm:read` | Tier 4 (Viewer) | List and view VMs |
| `monitoring:vm:write` | Tier 3 (Developer) | Register and update VMs |
| `monitoring:vm:delete` | Tier 2 (Administrator) | Deregister VMs |

---

## Integration Points

### TFO-Agent Integration

TFO-Agent running on a VM automatically registers the host and sends heartbeats:

```mermaid
sequenceDiagram
    participant Agent as TFO-Agent (VM)
    participant API as TFO Platform API
    participant PG as PostgreSQL
    participant CH as ClickHouse

    Agent->>API: POST /monitoring/agents (register)
    API->>PG: INSERT monitoring_agents

    loop Every 30s
        Agent->>API: POST /monitoring/agents/{id}/heartbeat
        Note over API: systemInfo includes cloudProvider, region, instanceType
        API->>PG: UPSERT virtual_machines (SyncVMFromHeartbeatHandler)
        Agent-->>CH: OTLP metrics (via /v1/metrics)
        CH->>CH: INSERT vm_metrics
    end
```

### Query Module Integration

The VM controller uses `QueryVMsQuery` and `GetVMByIdQuery` from the Query module (`@/modules/query/application/queries`), which provides unified data access through `TenantContext`.

### Agent Module Cross-Reference

The `GetAgentHandler` queries the `virtual_machines` table to resolve host context for agents that have a linked VM (via `agent_id`). This enables the dashboard to show cloud provider, region, and instance type even when the agent's heartbeat metrics don't include those fields.

---

## VM Provider Reference

| Provider | Enum | Deployment Context |
|----------|------|--------------------|
| AWS EC2 | `aws` | Amazon Web Services instances |
| Google Cloud | `gcp` | Google Compute Engine |
| Azure | `azure` | Azure Virtual Machines |
| VMware | `vmware` | vSphere/ESXi virtual machines |
| Proxmox | `proxmox` | Proxmox VE hypervisor |
| Bare Metal | `bare-metal` | Physical servers without hypervisor |
| Rancher | `rancher` | Rancher-managed K8S nodes |
| K3s | `k3s` | K3s lightweight Kubernetes nodes |
| Other | `other` | Unknown or unsupported provider |

---

## Metrics Available

VM metrics ingested via TFO-Agent (stored in `vm_metrics` ClickHouse table):

| Metric Name | Unit | Description |
|-------------|------|-------------|
| `cpu.usage_percent` | % | Total CPU utilization |
| `cpu.per_core` | % | Per-core utilization array |
| `memory.usage_percent` | % | RAM utilization |
| `memory.used_bytes` | bytes | Used memory |
| `memory.available_bytes` | bytes | Available memory |
| `disk.usage_percent` | % | Disk utilization |
| `disk.read_bytes_sec` | bytes/s | Disk read throughput |
| `disk.write_bytes_sec` | bytes/s | Disk write throughput |
| `network.bytes_recv_sec` | bytes/s | Network receive rate |
| `network.bytes_sent_sec` | bytes/s | Network transmit rate |
| `load.avg_1m` | — | 1-minute load average |
| `load.avg_5m` | — | 5-minute load average |
| `load.avg_15m` | — | 15-minute load average |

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
├── VirtualMachine.spec.ts        - Aggregate lifecycle and domain methods
├── RegisterVM.handler.spec.ts    - Command handler with uniqueness checks
└── VM.controller.spec.ts         - HTTP layer with mocked CQRS buses
```

### Running Tests

```bash
# Run all VM module tests
pnpm test --testPathPattern="monitoring/vm"

# With coverage
pnpm test:cov --testPathPattern="monitoring/vm"
```

---

## Error Handling

| Error | HTTP Status | Trigger |
|-------|-------------|---------|
| `ConflictException` | 409 | VM name already exists in organization |
| `NotFoundException` | 404 | VM ID not found |
| `BadRequestException` | 400 | User has no organization, invalid UUID |
| `UnauthorizedException` | 401 | Missing or invalid JWT token |
| `ForbiddenException` | 403 | Insufficient RBAC permissions |

---

## Caching

VM metrics responses are cached using the dual-layer cache:
- **L1 (in-memory):** 60s TTL via `MetricsCache` (module-scoped `vm` cache)
- Cache key includes: `op`, `vmId`, `from`, `to`, `metricName`, `organizationId`, `limit`

The cache is invalidated on each heartbeat/status change via domain event propagation.

---

## Component Registry IDs

Frontend components referencing VM module use registry ID prefix `INF`:

| Type | ID Range | Example Entries |
|------|----------|-----------------|
| Graphs | `INF1####` | CPU usage, memory utilization, disk I/O, network throughput |
| Stat Panels | `INF2####` | Total VMs, running, stopped, terminated, provider distribution |
| DataTables | `INF3####` | VM list with status, provider, region, OS, last seen |

---

## Module File Structure

```
monitoring/vm/
├── vm.module.ts
├── application/
│   ├── commands/
│   │   ├── RegisterVM.command.ts
│   │   ├── UpdateVM.command.ts
│   │   ├── DeregisterVM.command.ts
│   │   ├── RecordVMHeartbeat.command.ts
│   │   └── index.ts
│   ├── dto/
│   │   ├── VMResponse.dto.ts
│   │   └── index.ts
│   ├── handlers/
│   │   ├── RegisterVM.handler.ts
│   │   ├── UpdateVM.handler.ts
│   │   ├── DeregisterVM.handler.ts
│   │   ├── RecordVMHeartbeat.handler.ts
│   │   ├── GetVM.handler.ts
│   │   ├── ListVMs.handler.ts
│   │   ├── SyncVMFromHeartbeat.handler.ts
│   │   └── index.ts
│   ├── queries/
│   │   ├── GetVM.query.ts
│   │   ├── ListVMs.query.ts
│   │   └── index.ts
│   └── index.ts
├── domain/
│   ├── aggregates/
│   │   ├── VirtualMachine.ts
│   │   └── index.ts
│   ├── repositories/
│   │   ├── IVMRepository.ts
│   │   └── index.ts
│   ├── value-objects/
│   │   └── index.ts              # VMId, VMProviderEnum, VMStatusEnum, OSTypeEnum
│   └── index.ts
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/
│   │   │   ├── VirtualMachine.entity.ts
│   │   │   └── index.ts
│   │   ├── migrations/
│   │   │   ├── postgres/
│   │   │   │   ├── 1711000000031-CreateVMsTable.ts
│   │   │   │   ├── 1711000000032-AddHostIdToVMs.ts
│   │   │   │   └── index.ts
│   │   │   ├── clickhouse/
│   │   │   │   ├── 1711000000034-CreateVMMetricsTable.ts
│   │   │   │   ├── 1711000000035-CreateVMMetricsViews.ts
│   │   │   │   ├── 1711000000036-AddVMMetricsIntervalViews.ts
│   │   │   │   └── index.ts
│   │   │   └── index.ts
│   │   ├── seeds/
│   │   │   └── index.ts
│   │   ├── VMRepository.ts
│   │   ├── VMMapper.ts
│   │   └── index.ts
│   └── index.ts
├── presentation/
│   ├── controllers/
│   │   ├── VM.controller.ts
│   │   └── index.ts
│   └── index.ts
├── __tests__/
│   ├── VirtualMachine.spec.ts
│   ├── RegisterVM.handler.spec.ts
│   └── VM.controller.spec.ts
└── README.md
```

---

## SyncVMFromHeartbeat Pattern

When TFO-Agent sends a heartbeat with `systemInfo`, the platform uses `SyncVMFromHeartbeatHandler` to automatically upsert the VM record:

```mermaid
sequenceDiagram
    participant Agent as TFO-Agent
    participant API as TFO Platform
    participant PG as PostgreSQL

    Agent->>API: POST /monitoring/agents/{id}/heartbeat
    Note over API: { systemInfo: { hostname, cloudProvider, region, ... } }
    API->>PG: SELECT * FROM virtual_machines WHERE agent_id = ?

    alt VM exists
        API->>PG: UPDATE virtual_machines SET last_seen, status = running
    else VM not found
        API->>PG: INSERT virtual_machines (auto-register)
        Note over API: provider derived from cloudProvider/virtualizationType
        Note over API: osType derived from os field
    end
```

This ensures that any TFO-Agent running on a VM will automatically register the host on first heartbeat, without requiring manual registration through the dashboard.

---

## Dependency Injection Configuration

```typescript
// vm.module.ts providers
providers: [
  { provide: VM_REPOSITORY, useClass: VMRepository },
  RegisterVMHandler,
  UpdateVMHandler,
  DeregisterVMHandler,
  RecordVMHeartbeatHandler,
  GetVMHandler,
  ListVMsHandler,
  SyncVMFromHeartbeatHandler,
]

// Handler injection pattern
constructor(
  @Inject(VM_REPOSITORY)
  private readonly vmRepository: IVMRepository,
  private readonly eventBus: EventBus,
) {}
```
