# Monitoring Module

**Version**: 1.0.0
**Type**: Self-Contained DDD Module
**Status**: Production Ready

---

## Module Overview

Complete Infrastructure Monitoring module with multiple sub-modules providing comprehensive observability for modern infrastructure.

```mermaid
graph TB
    subgraph MonitoringModule[Monitoring Module]
        subgraph CoreModules[Core Monitoring Modules]
            Agent[Agent Management<br/>Registration & Health]
            VM[VM Monitoring<br/>CPU, Memory, Disk, Network]
            K8s[Kubernetes Monitoring<br/>Clusters, Pods, Nodes]
        end
        
        subgraph AdvancedModules[Advanced Monitoring Modules]
            Uptime[Uptime Monitoring<br/>24+ Protocol Types]
            NetworkMap[Network Map<br/>Topology & Traffic]
            ServiceMap[Service Map<br/>Dependencies & Health]
            StatusPage[Status Pages<br/>Public Incidents]
        end
    end
    
    style CoreModules fill:#e1f5ff
    style AdvancedModules fill:#ffe1f5
```

### Core Sub-Modules

1. **Agent**: Monitoring agent management and health
2. **VM (Virtual Machines)**: Server/VM monitoring (CPU, Memory, Disk, Network)
3. **Kubernetes**: Kubernetes cluster monitoring

### Advanced Sub-Modules

4. **Uptime**: Multi-protocol uptime monitoring (HTTP, TCP, DNS, gRPC, databases, etc.)
5. **Network Map**: Network topology visualization and traffic analysis
6. **Service Map**: Service dependency mapping and health tracking
7. **Status Page**: Public status pages with incident management

---

## Module Architecture

```mermaid
graph TB
    subgraph Presentation[Presentation Layer]
        AgentAPI[Agent API]
        VMAPI[VM API]
        K8sAPI[Kubernetes API]
        UptimeAPI[Uptime API]
        NetworkAPI[Network Map API]
        ServiceAPI[Service Map API]
        StatusAPI[Status Page API]
    end
    
    subgraph Application[Application Layer]
        AgentService[Agent Service]
        VMService[VM Service]
        K8sService[K8s Service]
        UptimeService[Uptime Service]
        NetworkService[Network Service]
        ServiceMapService[Service Map Service]
        StatusService[Status Service]
    end
    
    subgraph Domain[Domain Layer]
        AgentAgg[Agent Aggregates]
        VMAgg[VM Aggregates]
        K8sAgg[K8s Aggregates]
        UptimeAgg[Uptime Aggregates]
        NetworkAgg[Network Aggregates]
        ServiceAgg[Service Aggregates]
        StatusAgg[Status Aggregates]
    end
    
    subgraph Infrastructure[Infrastructure Layer]
        PostgreSQL[(PostgreSQL<br/>Configuration)]
        ClickHouse[(ClickHouse<br/>Metrics)]
        Redis[(Redis<br/>Cache)]
    end
    
    Presentation --> Application
    Application --> Domain
    Domain --> Infrastructure
    
    style Presentation fill:#e1f5ff
    style Application fill:#fff4e1
    style Domain fill:#ffe1f5
    style Infrastructure fill:#e0ffff
```

---

## Sub-Modules

### 1. Agent Sub-Module

```mermaid
graph LR
    subgraph AgentModule[Agent Management]
        Registration[Agent Registration<br/>& Discovery]
        Health[Health Monitoring<br/>& Heartbeat]
        Config[Configuration<br/>Distribution]
        Version[Version<br/>Management]
    end
    
    style Registration fill:#10b981,color:#fff
    style Health fill:#3b82f6,color:#fff
    style Config fill:#f59e0b,color:#fff
    style Version fill:#8b5cf6,color:#fff
```

**Features**:
- Agent registration and discovery
- Agent health monitoring
- Configuration distribution
- Agent version management

**Supported Agent Types**:
- `node_exporter` - Linux/Unix node metrics
- `windows_exporter` - Windows node metrics
- `otel_collector` - OpenTelemetry collector
- `telegraf` - InfluxDB Telegraf agent

### 2. VM Sub-Module

```mermaid
graph TB
    subgraph VMMonitoring[VM Monitoring]
        CPU[CPU Utilization<br/>Usage, Load Average]
        Memory[Memory Usage<br/>RAM, Swap]
        Disk[Disk I/O<br/>Capacity, IOPS]
        Network[Network Traffic<br/>RX/TX Bytes]
        Process[Process Monitoring<br/>Top Processes]
    end
    
    style CPU fill:#ef4444,color:#fff
    style Memory fill:#3b82f6,color:#fff
    style Disk fill:#f59e0b,color:#fff
    style Network fill:#10b981,color:#fff
    style Process fill:#8b5cf6,color:#fff
```

**Features**:
- CPU utilization monitoring
- Memory usage tracking
- Disk I/O and capacity
- Network traffic analysis
- Process monitoring

### 3. Kubernetes Sub-Module

```mermaid
graph TB
    subgraph K8sMonitoring[Kubernetes Monitoring]
        Cluster[Cluster Health<br/>API Server Status]
        Nodes[Node Status<br/>Resources & Conditions]
        Pods[Pod Lifecycle<br/>Running, Failed, Pending]
        Deployments[Deployment Status<br/>Replicas & Rollouts]
        PV[PersistentVolumes<br/>Storage Monitoring]
        Services[Service Discovery<br/>Endpoints & DNS]
    end
    
    style Cluster fill:#326ce5,color:#fff
    style Nodes fill:#3b82f6,color:#fff
    style Pods fill:#10b981,color:#fff
    style Deployments fill:#f59e0b,color:#fff
    style PV fill:#8b5cf6,color:#fff
    style Services fill:#ec4899,color:#fff
```

**Features**:
- Cluster health monitoring
- Node status and resources
- Pod lifecycle tracking
- Deployment status
- PersistentVolume monitoring
- Service discovery

### 4. Uptime Sub-Module

```mermaid
graph LR
    subgraph UptimeMonitoring[Uptime Monitoring]
        HTTP[HTTP/HTTPS<br/>API Endpoints]
        Network[TCP/UDP/DNS<br/>Network Services]
        DB[Databases<br/>PostgreSQL, MySQL, etc.]
        Queue[Message Queues<br/>Kafka, RabbitMQ]
        Custom[Custom Checks<br/>Scripts & Plugins]
    end
    
    style HTTP fill:#10b981,color:#fff
    style Network fill:#3b82f6,color:#fff
    style DB fill:#f59e0b,color:#fff
    style Queue fill:#8b5cf6,color:#fff
    style Custom fill:#ec4899,color:#fff
```

**Features**:
- 24+ protocol types (HTTP, TCP, DNS, gRPC, databases, etc.)
- Multi-region checks
- SSL certificate monitoring
- Response time tracking (P50, P95, P99)
- Keyword and JSON validation

### 5. Network Map Sub-Module

```mermaid
graph TB
    subgraph NetworkMap[Network Map]
        Topology[Network Topology<br/>Visualization]
        Nodes[Node Management<br/>Servers, Containers]
        Connections[Connection Tracking<br/>Traffic Flow]
        Traffic[Traffic Metrics<br/>Bandwidth, Latency]
    end
    
    style Topology fill:#3b82f6,color:#fff
    style Nodes fill:#10b981,color:#fff
    style Connections fill:#f59e0b,color:#fff
    style Traffic fill:#8b5cf6,color:#fff
```

**Features**:
- Network topology visualization
- Node management (servers, containers, pods, etc.)
- Connection tracking
- Traffic metrics and flow analysis

### 6. Service Map Sub-Module

```mermaid
graph TB
    subgraph ServiceMap[Service Map]
        Services[Service Topology<br/>Microservices]
        Dependencies[Dependency Tracking<br/>Service Mesh]
        Health[Health Metrics<br/>Latency, Errors]
        Discovery[Service Discovery<br/>Auto-detection]
    end
    
    style Services fill:#3b82f6,color:#fff
    style Dependencies fill:#10b981,color:#fff
    style Health fill:#ef4444,color:#fff
    style Discovery fill:#f59e0b,color:#fff
```

**Features**:
- Service topology visualization
- Service dependency tracking
- Health metrics (latency, error rate, throughput)
- Service mesh monitoring

### 7. Status Page Sub-Module

```mermaid
graph LR
    subgraph StatusPage[Status Page]
        Public[Public Pages<br/>Customer-Facing]
        Incidents[Incident Management<br/>Timeline & Updates]
        Subscribers[Subscriber Notifications<br/>Email Alerts]
        Custom[Custom Domains<br/>Branding]
    end
    
    style Public fill:#10b981,color:#fff
    style Incidents fill:#ef4444,color:#fff
    style Subscribers fill:#3b82f6,color:#fff
    style Custom fill:#8b5cf6,color:#fff
```

**Features**:
- Public status pages with custom branding
- Incident management with timeline
- Subscriber notifications
- Custom domain support with SSL

---

## Database Schema

```mermaid
erDiagram
    Organization ||--o{ MonitoringAgent : "owns"
    Organization ||--o{ MonitoringTarget : "owns"
    Organization ||--o{ KubernetesCluster : "owns"
    Organization ||--o{ UptimeMonitor : "owns"
    Organization ||--o{ NetworkNode : "owns"
    Organization ||--o{ Service : "owns"
    Organization ||--o{ StatusPage : "owns"
    
    MonitoringAgent ||--o{ MonitoringTarget : "monitors"
    KubernetesCluster ||--o{ KubernetesNode : "contains"
    KubernetesCluster ||--o{ KubernetesPod : "contains"
    
    NetworkNode ||--o{ NetworkConnection : "source"
    NetworkNode ||--o{ NetworkConnection : "target"
    
    Service ||--o{ ServiceDependency : "source"
    Service ||--o{ ServiceDependency : "target"
    
    StatusPage ||--o{ Incident : "has"
    StatusPage ||--o{ Subscriber : "has"
    
    MonitoringAgent {
        uuid id PK
        varchar name
        varchar type
        varchar status
        timestamp last_heartbeat
    }
    
    MonitoringTarget {
        uuid id PK
        varchar name
        varchar type
        uuid agent_id FK
    }
    
    KubernetesCluster {
        uuid id PK
        varchar name
        varchar api_endpoint
        varchar status
    }
    
    UptimeMonitor {
        uuid id PK
        varchar name
        varchar type
        varchar status
        int interval
    }
    
    NetworkNode {
        uuid id PK
        varchar name
        varchar type
        varchar status
    }
    
    Service {
        uuid id PK
        varchar name
        varchar type
        varchar status
    }
    
    StatusPage {
        uuid id PK
        varchar title
        varchar slug
        varchar overall_status
    }
```

### PostgreSQL Tables

**Core Monitoring**:
- `monitoring_agents` - Registered agents
- `monitoring_targets` - Monitored targets
- `kubernetes_clusters` - K8s cluster configs
- `kubernetes_nodes` - K8s nodes
- `kubernetes_pods` - K8s pods

**Advanced Monitoring**:
- `uptime_monitors` - Uptime monitor configurations
- `uptime_checks` - Check results (time-series)
- `network_nodes` - Network topology nodes
- `network_connections` - Network connections
- `services` - Service map services
- `service_dependencies` - Service dependencies
- `status_pages` - Status page configurations
- `status_page_incidents` - Incidents
- `status_page_subscribers` - Email subscribers

### ClickHouse Tables

**Metrics Storage**:
- `vm_metrics` - VM performance metrics
- `network_traffic` - Network traffic metrics
- `uptime_checks` - Uptime check results
- `service_metrics` - Service health metrics

---

## API Endpoints

### Agent Management

| Method | Endpoint                | Description         |
| ------ | ----------------------- | ------------------- |
| POST   | `/agents/register`      | Register agent      |
| GET    | `/agents`               | List agents         |
| GET    | `/agents/:id`           | Get agent details   |
| PUT    | `/agents/:id/config`    | Update agent config |
| DELETE | `/agents/:id`           | Unregister agent    |
| POST   | `/agents/:id/heartbeat` | Agent heartbeat     |

### VM Monitoring

| Method | Endpoint           | Description         |
| ------ | ------------------ | ------------------- |
| GET    | `/vms`             | List VMs            |
| GET    | `/vms/:id`         | Get VM details      |
| GET    | `/vms/:id/cpu`     | Get CPU metrics     |
| GET    | `/vms/:id/memory`  | Get memory metrics  |
| GET    | `/vms/:id/disk`    | Get disk metrics    |
| GET    | `/vms/:id/network` | Get network metrics |

### Kubernetes Monitoring

| Method | Endpoint                               | Description         |
| ------ | -------------------------------------- | ------------------- |
| POST   | `/kubernetes/clusters`                 | Register cluster    |
| GET    | `/kubernetes/clusters`                 | List clusters       |
| GET    | `/kubernetes/clusters/:id`             | Get cluster details |
| GET    | `/kubernetes/clusters/:id/nodes`       | Get nodes           |
| GET    | `/kubernetes/clusters/:id/pods`        | Get pods            |
| GET    | `/kubernetes/clusters/:id/deployments` | Get deployments     |
| GET    | `/kubernetes/clusters/:id/services`    | Get services        |

### Uptime Monitoring

| Method | Endpoint                    | Description           |
| ------ | --------------------------- | --------------------- |
| GET    | `/uptime/monitors`          | List monitors         |
| POST   | `/uptime/monitors`          | Create monitor        |
| GET    | `/uptime/monitors/:id`      | Get monitor details   |
| PUT    | `/uptime/monitors/:id`      | Update monitor        |
| DELETE | `/uptime/monitors/:id`      | Delete monitor        |
| POST   | `/uptime/monitors/:id/pause`| Pause monitor         |
| GET    | `/uptime/monitors/:id/stats`| Get uptime statistics |

### Network Map

| Method | Endpoint                      | Description              |
| ------ | ----------------------------- | ------------------------ |
| GET    | `/network-map`                | Get complete network map |
| GET    | `/network-map/nodes`          | List network nodes       |
| POST   | `/network-map/nodes`          | Create node              |
| GET    | `/network-map/nodes/:id`      | Get node details         |
| GET    | `/network-map/topology`       | Get topology graph       |
| GET    | `/network-map/flow`           | Get network flow         |

### Service Map

| Method | Endpoint                          | Description              |
| ------ | --------------------------------- | ------------------------ |
| GET    | `/service-map`                    | Get complete service map |
| GET    | `/service-map/services`           | List services            |
| POST   | `/service-map/services`           | Create service           |
| GET    | `/service-map/services/:id`       | Get service details      |
| GET    | `/service-map/services/:id/health`| Get health metrics       |
| GET    | `/service-map/topology`           | Get topology graph       |

### Status Pages

| Method | Endpoint                                  | Description           |
| ------ | ----------------------------------------- | --------------------- |
| GET    | `/status-pages`                           | List status pages     |
| POST   | `/status-pages`                           | Create status page    |
| GET    | `/status-pages/:id`                       | Get status page       |
| POST   | `/status-pages/:id/incidents`             | Create incident       |
| GET    | `/public/status/:slug`                    | Get public page       |
| POST   | `/public/status/:slug/subscribe`          | Subscribe to updates  |

---

## Data Flow

```mermaid
sequenceDiagram
    participant Agent as Monitoring Agent
    participant API as Monitoring API
    participant Service as Monitoring Service
    participant PG as PostgreSQL
    participant CH as ClickHouse
    participant Cache as Redis Cache
    
    Note over Agent,Cache: Agent Registration
    Agent->>API: POST /agents/register
    API->>Service: Register Agent
    Service->>PG: Store Agent Config
    PG-->>Service: Agent ID
    Service-->>API: Registration Success
    API-->>Agent: Agent ID & Config
    
    Note over Agent,Cache: Metrics Collection
    loop Every 30s
        Agent->>API: POST /metrics
        API->>Service: Process Metrics
        Service->>CH: Store Time-Series Data
        Service->>Cache: Update Latest Values
    end
    
    Note over Agent,Cache: Health Monitoring
    loop Every 10s
        Agent->>API: POST /heartbeat
        API->>Service: Update Health Status
        Service->>PG: Update last_heartbeat
        Service->>Cache: Update Status
    end
    
    Note over Agent,Cache: Query Metrics
    API->>Service: GET /vms/:id/cpu
    Service->>Cache: Check Cache
    alt Cache Hit
        Cache-->>Service: Cached Data
    else Cache Miss
        Service->>CH: Query Metrics
        CH-->>Service: Time-Series Data
        Service->>Cache: Update Cache
    end
    Service-->>API: Metrics Response
```

---

## Integration Architecture

```mermaid
graph TB
    subgraph External[External Systems]
        Agents[Monitoring Agents<br/>Node Exporter, OTEL]
        K8sAPI[Kubernetes API]
        Targets[Monitored Targets<br/>Services, APIs, DBs]
    end
    
    subgraph MonitoringModule[Monitoring Module]
        subgraph Core[Core Monitoring]
            AgentMgmt[Agent Management]
            VMMonitor[VM Monitoring]
            K8sMonitor[K8s Monitoring]
        end
        
        subgraph Advanced[Advanced Monitoring]
            Uptime[Uptime Monitoring]
            NetworkMap[Network Map]
            ServiceMap[Service Map]
            StatusPage[Status Pages]
        end
    end
    
    subgraph OtherModules[Other Modules]
        Notification[Notification Module<br/>Email, Slack, Webhook]
        Alerting[Alerting Module<br/>Alert Rules & Triggers]
        Subscription[Subscription Module<br/>Usage Limits]
    end
    
    subgraph Storage[Data Storage]
        PG[(PostgreSQL<br/>Configuration)]
        CH[(ClickHouse<br/>Metrics)]
        Redis[(Redis<br/>Cache)]
    end
    
    Agents --> AgentMgmt
    Agents --> VMMonitor
    K8sAPI --> K8sMonitor
    Targets --> Uptime
    
    AgentMgmt --> PG
    VMMonitor --> CH
    K8sMonitor --> PG
    Uptime --> PG
    Uptime --> CH
    NetworkMap --> CH
    ServiceMap --> CH
    StatusPage --> PG
    
    Core --> Redis
    Advanced --> Redis
    
    Uptime --> Notification
    StatusPage --> Notification
    VMMonitor --> Alerting
    K8sMonitor --> Alerting
    
    Core --> Subscription
    Advanced --> Subscription
    
    style Core fill:#e1f5ff
    style Advanced fill:#ffe1f5
    style Storage fill:#e0ffff
```

---

## Module Dependencies

```mermaid
graph LR
    subgraph Monitoring[Monitoring Module]
        Agent[Agent]
        VM[VM]
        K8s[Kubernetes]
        Uptime[Uptime]
        Network[Network Map]
        Service[Service Map]
        Status[Status Page]
    end
    
    subgraph External[External Modules]
        Auth[Authentication]
        Notif[Notification]
        Alert[Alerting]
        Sub[Subscription]
    end
    
    Agent -.->|uses| Auth
    VM -.->|uses| Auth
    K8s -.->|uses| Auth
    Uptime -.->|uses| Auth
    Network -.->|uses| Auth
    Service -.->|uses| Auth
    Status -.->|uses| Auth
    
    Uptime -->|sends alerts| Notif
    Status -->|sends emails| Notif
    
    VM -->|triggers| Alert
    K8s -->|triggers| Alert
    Uptime -->|triggers| Alert
    
    Agent -->|tracks usage| Sub
    Uptime -->|tracks usage| Sub
    
    style Monitoring fill:#e1f5ff
    style External fill:#ffe1f5
```

---

## Agent Types

```mermaid
graph TB
    subgraph AgentTypes[Supported Agent Types]
        NodeExporter[node_exporter<br/>Linux/Unix Metrics<br/>CPU, Memory, Disk, Network]
        WindowsExporter[windows_exporter<br/>Windows Metrics<br/>Performance Counters]
        OTELCollector[otel_collector<br/>OpenTelemetry<br/>Traces, Metrics, Logs]
        Telegraf[telegraf<br/>InfluxDB Agent<br/>Plugin-based Collection]
    end
    
    style NodeExporter fill:#10b981,color:#fff
    style WindowsExporter fill:#3b82f6,color:#fff
    style OTELCollector fill:#f59e0b,color:#fff
    style Telegraf fill:#8b5cf6,color:#fff
```

| Type               | Description             | Platform        |
| ------------------ | ----------------------- | --------------- |
| `node_exporter`    | Linux/Unix node metrics | Linux, Unix     |
| `windows_exporter` | Windows node metrics    | Windows         |
| `otel_collector`   | OpenTelemetry collector | Cross-platform  |
| `telegraf`         | InfluxDB Telegraf agent | Cross-platform  |

---

## Documentation

- **API Documentation**: See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md)
- **OpenAPI Specs**: 
  - [Uptime API](../uptime/docs/api/openapi.yaml)
  - [Network Map API](../network-map/docs/api/openapi.yaml)
  - [Service Map API](../service-map/docs/api/openapi.yaml)
  - [Status Page API](../status-page/docs/api/openapi.yaml)
- **Module Documentation**:
  - [Uptime Module](../uptime/docs/MODULE.md)
  - [Network Map Module](../network-map/docs/MODULE.md)
  - [Service Map Module](../service-map/docs/MODULE.md)
  - [Status Page Module](../status-page/docs/MODULE.md)
- **Data Flow**: See [DFD.md](./DFD.md)
- **Entity Relationships**: See [ERD.md](./ERD.md)
