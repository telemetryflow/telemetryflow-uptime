# TFO Agent Monitoring Module

The Agent Monitoring module manages the lifecycle of TelemetryFlow agents (TFO-Agent, TFO-Collector, Prometheus, OTel Collector, and others) deployed across the organization's infrastructure. It provides registration, heartbeat tracking, health history, and real-time status monitoring.

---

## Architecture Overview

```mermaid
flowchart TB
    subgraph Presentation
        AC[AgentController\n/api/v2/monitoring/agents]
    end

    subgraph Application
        direction TB
        subgraph Commands
            RA[RegisterAgentCommand]
            UA[UpdateAgentCommand]
            DA[DeregisterAgentCommand]
            RH[RecordHeartbeatCommand]
        end
        subgraph Queries
            GA[GetAgentQuery]
            LA[ListAgentsQuery]
            GH[GetAgentHealthQuery]
            GS[GetAgentStatsQuery]
        end
        subgraph Handlers
            RAH[RegisterAgentHandler]
            UAH[UpdateAgentHandler]
            DAH[DeregisterAgentHandler]
            RHH[RecordHeartbeatHandler]
            GAH[GetAgentHandler]
            LAH[ListAgentsHandler]
            GHH[GetAgentHealthHandler]
            GSH[GetAgentStatsHandler]
        end
    end

    subgraph Domain
        direction TB
        subgraph Aggregates
            AG[Agent]
        end
        subgraph ValueObjects
            AID[AgentId]
            AS[AgentStatus]
            AT[AgentType]
        end
        subgraph Events
            ARE[AgentRegisteredEvent]
            AHU[AgentHealthUpdatedEvent]
            AHR[AgentHeartbeatReceivedEvent]
            ADE[AgentDeregisteredEvent]
        end
        subgraph Repositories
            IAR[IAgentRepository]
        end
    end

    subgraph Infrastructure
        direction TB
        subgraph Persistence
            AE[Agent.entity - PostgreSQL]
            AHC[AgentHealthCheck.entity - PostgreSQL]
            AREP[AgentRepository]
            AHREP[AgentHealthRepository]
        end
    end

    AC --> Commands
    AC --> Queries
    Commands --> Handlers
    Queries --> Handlers
    Handlers --> Domain
    Domain --> Persistence
```

---

## DDD Layer Breakdown

### Domain Layer (`domain/`)

| Class | Type | Description |
|-------|------|-------------|
| `Agent` | Aggregate Root | Core business entity representing a monitoring agent |
| `AgentId` | Value Object | UUID-based identifier with validation |
| `AgentStatus` | Value Object | Enum: healthy, unhealthy, unknown, offline, degraded, warning |
| `AgentType` | Value Object | Enum: tfo-agent, tfo-collector, otel-collector, prometheus, fluentbit, telegraf, vector, datadog, custom |
| `IAgentRepository` | Repository Interface | Persistence contract for Agent aggregates |
| `AgentRegisteredEvent` | Domain Event | Emitted when a new agent is registered |
| `AgentHealthUpdatedEvent` | Domain Event | Emitted when agent health status changes |
| `AgentHeartbeatReceivedEvent` | Domain Event | Emitted on each heartbeat receipt |
| `AgentDeregisteredEvent` | Domain Event | Emitted when an agent is deregistered |

#### Agent Aggregate — Key Methods

```typescript
// Create a new agent (emits AgentRegisteredEvent)
Agent.create({ name, type, host, organizationId, ... })

// Reconstitute from DB without emitting events
Agent.reconstitute({ id, name, type, host, status, ... })

// Update mutable fields
agent.update({ name?, host?, port?, version?, labels?, config? })

// Update status — emits AgentHealthUpdatedEvent if status changed
agent.updateStatus(AgentStatusEnum.HEALTHY, responseTimeMs?, errorMessage?)

// Record heartbeat — sets lastHeartbeat, auto-heals if unhealthy
agent.recordHeartbeat(status?: AgentStatusEnum)

// Deregister — sets deletedAt, emits AgentDeregisteredEvent
agent.deregister(reason?: string)

// Staleness check
agent.isStale(thresholdMinutes?: number): boolean
```

### Application Layer (`application/`)

**Commands** (write operations):

| Command | Handler | Description |
|---------|---------|-------------|
| `RegisterAgentCommand` | `RegisterAgentHandler` | Create a new agent; validates name+host uniqueness per org |
| `UpdateAgentCommand` | `UpdateAgentHandler` | Update agent metadata |
| `DeregisterAgentCommand` | `DeregisterAgentHandler` | Soft-delete an agent |
| `RecordHeartbeatCommand` | `RecordHeartbeatHandler` | Process a heartbeat; upsert health check record |

**Queries** (read operations):

| Query | Handler | Description |
|-------|---------|-------------|
| `GetAgentQuery` | `GetAgentHandler` | Fetch single agent with latest metrics and host context |
| `ListAgentsQuery` | `ListAgentsHandler` | Paginated agent list with batch health fetch |
| `GetAgentHealthQuery` | `GetAgentHealthHandler` | Time-range health check history |
| `GetAgentStatsQuery` | `GetAgentStatsHandler` | Aggregated statistics (status distribution, counts) |

**DTOs:**
- `AgentResponseDto` — Full agent detail including `latestMetrics`, `systemInfo`, `hostContext`
- `AgentListResponseDto` — Paginated list result
- `AgentHealthResponseDto` — Health check history records
- `AgentStatsResponseDto` — Status distribution and trend data

### Infrastructure Layer (`infrastructure/`)

**PostgreSQL Entities:**

| Entity | Table | Description |
|--------|-------|-------------|
| `Agent.entity` | `monitoring_agents` | Agent registration and status |
| `AgentHealthCheck.entity` | `agent_health_checks` | Health check records with JSONB metrics |

**Migrations:**
- `1711000000001-CreateAgentsTable` — Creates `monitoring_agents` table
- `1711000000002-CreateAgentHealthChecksTable` — Creates `agent_health_checks` table

**Repository Implementations:**
- `AgentRepository` — TypeORM implementation of `IAgentRepository`
- `AgentHealthRepository` — Manages health check records; implements `IAgentHealthRepository`

### Presentation Layer (`presentation/`)

**Controller:** `AgentController` — `GET|POST|PUT|DELETE /api/v2/monitoring/agents`

**Guards:**
- `TfoApiKeyGuard` — API key authentication for machine-to-machine endpoints (heartbeat, register)
- `JwtAuthGuard + PermissionsGuard` — JWT authentication for dashboard endpoints

---

## API Endpoints

| Method | Path | Auth | Permission | Description |
|--------|------|------|------------|-------------|
| `POST` | `/api/v2/monitoring/agents` | API Key | — | Register a new monitoring agent |
| `POST` | `/api/v2/monitoring/agents/:id/heartbeat` | API Key | — | Record agent heartbeat with system metrics |
| `GET` | `/api/v2/monitoring/agents` | JWT | `monitoring:agent:read` | List all agents with pagination |
| `GET` | `/api/v2/monitoring/agents/stats` | JWT | `monitoring:agent:read` | Agent statistics (status distribution, counts) |
| `GET` | `/api/v2/monitoring/agents/:id` | JWT | `monitoring:agent:read` | Get agent detail with latest metrics |
| `PUT` | `/api/v2/monitoring/agents/:id` | JWT | `monitoring:agent:write` | Update agent metadata |
| `DELETE` | `/api/v2/monitoring/agents/:id` | JWT | `monitoring:agent:delete` | Deregister (soft-delete) an agent |
| `GET` | `/api/v2/monitoring/agents/:id/health` | JWT | `monitoring:agent:read` | Get agent health check history |

### Request / Response Examples

**Register Agent (API Key)**
```json
POST /api/v2/monitoring/agents
Headers: { "X-Api-Key": "tfk_..." }

{
  "name": "tfo-agent-prod-001",
  "type": "tfo-agent",
  "host": "10.0.1.100",
  "port": 4317,
  "version": "2.1.0",
  "organizationId": "org-uuid",
  "labels": { "env": "production", "region": "us-east-1" }
}
```

**Heartbeat (API Key)**
```json
POST /api/v2/monitoring/agents/agent-uuid/heartbeat
Headers: { "X-Api-Key": "tfk_..." }

{
  "status": "healthy",
  "responseTimeMs": 12,
  "systemInfo": {
    "cpuCores": 4,
    "cpuUsage": 23.5,
    "memoryTotal": 8192,
    "memoryUsage": 65.2
  }
}
```

---

## Database Schema

### `monitoring_agents` (PostgreSQL)

```sql
CREATE TABLE monitoring_agents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(255) NOT NULL,
  type            VARCHAR(50) NOT NULL,      -- tfo-agent|tfo-collector|...
  host            VARCHAR(255) NOT NULL,
  port            INTEGER,
  status          VARCHAR(50) DEFAULT 'unknown',
  version         VARCHAR(50),
  labels          JSONB DEFAULT '{}',
  config          JSONB DEFAULT '{}',
  last_heartbeat  TIMESTAMP WITH TIME ZONE,
  organization_id UUID NOT NULL REFERENCES organizations(organization_id),
  workspace_id    UUID,
  tenant_id       UUID,
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at      TIMESTAMP WITH TIME ZONE  -- soft delete
);
CREATE INDEX idx_agents_org ON monitoring_agents(organization_id, deleted_at);
CREATE INDEX idx_agents_status ON monitoring_agents(status, organization_id);
CREATE UNIQUE INDEX idx_agents_name_org ON monitoring_agents(name, organization_id)
  WHERE deleted_at IS NULL;
```

### `agent_health_checks` (PostgreSQL)

```sql
CREATE TABLE agent_health_checks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id        UUID NOT NULL REFERENCES monitoring_agents(id),
  status          VARCHAR(50) NOT NULL,
  response_time_ms INTEGER,
  error_message   TEXT,
  metrics         JSONB,     -- raw systemInfo / resource metrics
  checked_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
CREATE INDEX idx_health_agent_id ON agent_health_checks(agent_id, checked_at DESC);
```

---

## RBAC Scope

| Permission | Tier | Description |
|------------|------|-------------|
| `monitoring:agent:read` | Tier 4+ | List and view agent details |
| `monitoring:agent:write` | Tier 3+ | Register and update agents |
| `monitoring:agent:delete` | Tier 2+ | Deregister agents |

Machine-to-machine endpoints (register, heartbeat) use API Key authentication — no JWT/permission required for agent-initiated calls.

---

## Integration Points

### NATS Domain Events

| Event | Subject | Consumers |
|-------|---------|-----------|
| `AgentRegisteredEvent` | `agent.registered` | VM module, Notification module |
| `AgentHealthUpdatedEvent` | `agent.health_updated` | Alert module, Dashboard |
| `AgentHeartbeatReceivedEvent` | `agent.heartbeat` | Uptime module |
| `AgentDeregisteredEvent` | `agent.deregistered` | VM module (unlink) |

### TFO-Agent Sync Flow

```mermaid
sequenceDiagram
    participant TFO as TFO-Agent
    participant GW as TFO Platform API
    participant DB as PostgreSQL

    TFO->>GW: POST /monitoring/agents (register)
    Note over GW: Validate API Key
    GW->>DB: INSERT monitoring_agents
    GW-->>TFO: { id: "agent-uuid" }

    loop Every 30 seconds
        TFO->>GW: POST /monitoring/agents/{id}/heartbeat
        Note over GW: systemInfo metrics payload
        GW->>DB: UPDATE monitoring_agents SET last_heartbeat, status
        GW->>DB: INSERT agent_health_checks
        GW-->>TFO: { success: true }
    end
```

### VM Module Integration

When a TFO-Agent registers, it may link itself to an existing `VirtualMachine` record via `agentId`. The `GetAgentHandler` includes a three-tier host context fallback:
1. Health check metrics (`hostContext` field in JSONB)
2. Agent labels (`cloud.provider`, `cloud.region`)
3. Linked VM record via `virtual_machines.agent_id`

---

## Metrics Payload Format

The heartbeat endpoint accepts two payload formats from different agent implementations:

### Go TFO-Agent (flat `systemInfo` object)
```json
{
  "status": "healthy",
  "systemInfo": {
    "cpuCores": 4,
    "cpuUsage": 23.5,
    "memoryTotal": 8589934592,
    "memoryUsed": 5368709120,
    "diskTotal": 107374182400,
    "hostname": "prod-vm-001",
    "os": "linux",
    "cloudProvider": "aws",
    "cloudRegion": "us-east-1"
  }
}
```

### TypeScript TFO-Collector (nested structure)
```json
{
  "status": "healthy",
  "metrics": {
    "cpu": { "usage": 23.5, "cores": 4 },
    "memory": { "total": 8192, "used": 5120, "usedPercent": 62.5 },
    "hostContext": { "type": "vm", "provider": "aws", "region": "us-east-1" }
  }
}
```

---

## Agent Type Reference

| Type | Enum Value | Description |
|------|-----------|-------------|
| TFO-Agent | `tfo-agent` | Native TelemetryFlow agent (Go binary) |
| TFO-Collector | `tfo-collector` | TelemetryFlow collector service |
| OTel Collector | `otel-collector` | OpenTelemetry Collector |
| Prometheus | `prometheus` | Prometheus scraper |
| FluentBit | `fluentbit` | Log collector |
| Telegraf | `telegraf` | InfluxData Telegraf agent |
| Vector | `vector` | Vector observability pipeline |
| Datadog | `datadog` | Datadog agent (migration path) |
| Custom | `custom` | Custom agent implementation |

---

## Agent Status Reference

| Status | Meaning | `isHealthy()` | `isAvailable()` |
|--------|---------|---------------|-----------------|
| `healthy` | Agent responding normally | true | true |
| `degraded` | Partial degradation, some metrics missing | false | true |
| `warning` | Warning condition, not critical | false | true |
| `unhealthy` | Agent not responding correctly | false | false |
| `offline` | Agent confirmed offline | false | false |
| `unknown` | Status not yet determined (initial) | false | false |

Staleness threshold: agents with no heartbeat for 5+ minutes (configurable) are considered stale. The `RecordHeartbeatHandler` auto-heals unhealthy agents to `healthy` on successful heartbeat.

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
├── Agent.spec.ts                    - Aggregate lifecycle, domain events, staleness
├── AgentValueObjects.spec.ts        - AgentId, AgentStatus, AgentType
├── RegisterAgent.handler.spec.ts    - Registration with uniqueness checks
├── DeregisterAgent.handler.spec.ts  - Soft-delete with event publishing
└── Agent.controller.spec.ts         - HTTP layer with mocked buses
```

### Running Tests

```bash
# Run all agent module tests
pnpm test --testPathPattern="monitoring/agent"

# With coverage
pnpm test:cov --testPathPattern="monitoring/agent"
```

---

## Module Registration

The agent module is registered in `app.module.ts` as `AgentModule`. It imports:
- `CqrsModule` — command/query bus
- `TypeOrmModule.forFeature([AgentEntity, AgentHealthCheckEntity, VirtualMachineEntity])`
- `SharedModule` — shared services

The module exports `AgentController` and registers all 8 command/query handlers.

---

## Error Handling

| Error | HTTP Status | Trigger |
|-------|-------------|---------|
| `ConflictException` | 409 | Agent name or host already exists in organization |
| `NotFoundException` | 404 | Agent ID not found |
| `UnauthorizedException` | 401 | Invalid or missing API key / JWT |
| `ForbiddenException` | 403 | Insufficient permissions |
| `BadRequestException` | 400 | Invalid request payload (class-validator) |

All errors are handled by NestJS global exception filter and mapped to RFC 7807 Problem Details responses.

---

## Component Registry IDs

Frontend components referencing the Agent module use registry ID prefix `AGT`:

| Type | ID Range | Example Entries |
|------|----------|-----------------|
| Graphs | `AGT1####` | Agent CPU, memory, heartbeat latency trends |
| Stat Panels | `AGT2####` | Total agents, healthy count, offline count, warning count |
| DataTables | `AGT3####` | Agent list table with status, type, host, version |

---

## Staleness Detection

The platform automatically marks agents as stale using the `isStale()` method on the aggregate. The default threshold is 5 minutes with no heartbeat. This is surfaced in:
- The `GetAgentHandler` which adds a `isStale` flag to the response DTO
- The `ListAgentsHandler` which supports `lastSeenWithinMinutes` filter to exclude stale agents from list views
- Frontend status badges that show `stale` in amber when `lastHeartbeat > 5 minutes`

To configure the threshold, pass `thresholdMinutes` to `isStale(thresholdMinutes)`. The default 5 minutes applies to all dashboard status checks.

---

## Dependency Injection Configuration

The Agent module uses the token pattern for repository injection:

```typescript
// Module providers
providers: [
  { provide: AGENT_REPOSITORY, useClass: AgentRepository },
  { provide: AGENT_HEALTH_REPOSITORY, useClass: AgentHealthRepository },
  // CQRS handlers
  RegisterAgentHandler,
  UpdateAgentHandler,
  DeregisterAgentHandler,
  RecordHeartbeatHandler,
  GetAgentHandler,
  ListAgentsHandler,
  GetAgentHealthHandler,
  GetAgentStatsHandler,
]

// Handler injection
constructor(
  @Inject(AGENT_REPOSITORY)
  private readonly agentRepository: IAgentRepository,
  private readonly eventBus: EventBus,
) {}
```

---

## Module File Structure

```
monitoring/agent/
├── agent.module.ts
├── application/
│   ├── commands/
│   │   ├── RegisterAgent.command.ts
│   │   ├── UpdateAgent.command.ts
│   │   ├── DeregisterAgent.command.ts
│   │   ├── RecordHeartbeat.command.ts
│   │   └── index.ts
│   ├── dto/
│   │   ├── AgentResponse.dto.ts
│   │   ├── AgentHealthResponse.dto.ts
│   │   ├── AgentStats.dto.ts
│   │   └── index.ts
│   ├── handlers/
│   │   ├── RegisterAgent.handler.ts
│   │   ├── UpdateAgent.handler.ts
│   │   ├── DeregisterAgent.handler.ts
│   │   ├── RecordHeartbeat.handler.ts
│   │   ├── GetAgent.handler.ts        # extractMetricsFromHealth, hostContextFromLabels
│   │   ├── ListAgents.handler.ts
│   │   ├── GetAgentHealth.handler.ts
│   │   ├── GetAgentStats.handler.ts
│   │   └── index.ts
│   ├── queries/
│   │   ├── GetAgent.query.ts
│   │   ├── ListAgents.query.ts
│   │   ├── GetAgentHealth.query.ts
│   │   ├── GetAgentStats.query.ts
│   │   └── index.ts
│   └── index.ts
├── domain/
│   ├── aggregates/
│   │   ├── Agent.ts
│   │   └── index.ts
│   ├── events/
│   │   ├── AgentRegistered.event.ts
│   │   ├── AgentHealthUpdated.event.ts
│   │   ├── AgentHeartbeatReceived.event.ts
│   │   ├── AgentDeregistered.event.ts
│   │   └── index.ts
│   ├── repositories/
│   │   ├── IAgentRepository.ts
│   │   └── index.ts
│   ├── value-objects/
│   │   ├── AgentId.ts
│   │   ├── AgentStatus.ts
│   │   ├── AgentType.ts
│   │   └── index.ts
│   └── index.ts
├── infrastructure/
│   ├── persistence/
│   │   ├── entities/
│   │   │   ├── Agent.entity.ts
│   │   │   ├── AgentHealthCheck.entity.ts
│   │   │   └── index.ts
│   │   ├── migrations/
│   │   │   ├── 1711000000001-CreateAgentsTable.ts
│   │   │   ├── 1711000000002-CreateAgentHealthChecksTable.ts
│   │   │   └── index.ts
│   │   ├── seeds/
│   │   │   └── index.ts
│   │   ├── AgentRepository.ts
│   │   ├── AgentMapper.ts
│   │   ├── AgentHealthRepository.ts
│   │   ├── IAgentHealthRepository.ts
│   │   └── index.ts
│   └── index.ts
├── presentation/
│   ├── controllers/
│   │   ├── Agent.controller.ts
│   │   └── index.ts
│   ├── dto/
│   │   ├── RegisterAgent.dto.ts
│   │   ├── UpdateAgent.dto.ts
│   │   ├── HeartbeatAgent.dto.ts
│   │   ├── ListAgents.dto.ts
│   │   ├── AgentMetrics.dto.ts
│   │   └── index.ts
│   ├── guards/
│   │   └── TfoApiKey.guard.ts
│   └── index.ts
├── __tests__/
│   ├── Agent.spec.ts
│   ├── AgentValueObjects.spec.ts
│   ├── RegisterAgent.handler.spec.ts
│   ├── DeregisterAgent.handler.spec.ts
│   └── Agent.controller.spec.ts
└── README.md
```
