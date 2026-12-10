# Service Map Module

## Overview

The Service Map module provides comprehensive visualization and monitoring of service dependencies and relationships in microservices architectures. It enables organizations to understand service topology, track health metrics, and identify bottlenecks in distributed systems.

## Features

### Core Capabilities

- **Service Registry**: Centralized service registration and discovery
- **Dependency Mapping**: Automatic and manual dependency relationship tracking
- **Health Monitoring**: Real-time service health and performance metrics
- **Topology Visualization**: Interactive service dependency graphs
- **Impact Analysis**: Understand downstream effects of service failures

### Service Types

```mermaid
graph TB
    subgraph ServiceTypes[Service Types]
        subgraph Backend
            API[API<br/>REST/GraphQL APIs]
            Backend[Backend<br/>Backend Services]
            Microservice[Microservice<br/>Microservices]
            Worker[Worker<br/>Background Workers]
            Cron[Cron<br/>Scheduled Jobs]
        end

        subgraph Data
            Database[Database<br/>PostgreSQL, MySQL, etc.]
            Cache[Cache<br/>Redis, Memcached]
            Queue[Queue<br/>Kafka, RabbitMQ]
        end

        subgraph Frontend
            Web[Web<br/>Web Applications]
            FrontendApp[Frontend<br/>SPA, Mobile Apps]
        end

        subgraph External
            ExternalAPI[External<br/>Third-party APIs]
            Lambda[Lambda<br/>Serverless Functions]
        end
    end

    style Backend fill:#3b82f6,color:#fff
    style Data fill:#10b981,color:#fff
    style Frontend fill:#f59e0b,color:#fff
    style External fill:#8b5cf6,color:#fff
```

| Category     | Types                                    |
| ------------ | ---------------------------------------- |
| **Backend**  | API, Backend, Microservice, Worker, Cron |
| **Data**     | Database, Cache, Queue                   |
| **Frontend** | Web, Frontend                            |
| **External** | External Service, Lambda                 |

### Dependency Types

```mermaid
graph LR
    subgraph DependencyTypes[Service Dependency Types]
        Sync[Sync<br/>HTTP, gRPC<br/>Synchronous]
        Async[Async<br/>Message Queues<br/>Asynchronous]
        Database[Database<br/>SQL, NoSQL<br/>Data Access]
        Cache[Cache<br/>Redis, Memcached<br/>Caching Layer]
        Queue[Queue<br/>Kafka, RabbitMQ<br/>Event Streaming]
        API[API<br/>REST, GraphQL<br/>API Calls]
    end

    style Sync fill:#3b82f6,color:#fff
    style Async fill:#10b981,color:#fff
    style Database fill:#f59e0b,color:#fff
    style Cache fill:#ef4444,color:#fff
    style Queue fill:#8b5cf6,color:#fff
    style API fill:#ec4899,color:#fff
```

- **Sync**: Synchronous communication (HTTP, gRPC)
- **Async**: Asynchronous communication (message queues)
- **Database**: Database connections
- **Cache**: Cache connections
- **Queue**: Message queue connections
- **API**: REST/GraphQL API calls

## Architecture

### Domain Model

```mermaid
flowchart TB
    subgraph ServiceMapModule[Service Map Module]
        subgraph Domain[Domain Layer]
            Service[Service<br/>- name, type, status<br/>- endpoint, version<br/>- namespace, environment]
            Dependency[ServiceDependency<br/>- source, target<br/>- type, status<br/>- latency, error rate]
            Metrics[ServiceMetric<br/>- health score<br/>- uptime, latency<br/>- request/error rate]
        end

        subgraph Infrastructure[Infrastructure Layer]
            ServiceRepo[(Service<br/>Repository)]
            DependencyRepo[(Dependency<br/>Repository)]
            MetricRepo[(Metric<br/>Repository)]
        end

        subgraph Presentation[Presentation Layer]
            API[REST API<br/>ServiceMapController]
        end
    end

    Service -->|1:N| Dependency
    Service -->|1:N| Metrics
    API --> ServiceRepo
    API --> DependencyRepo
    API --> MetricRepo
```

### Module Structure

```mermaid
graph TB
    subgraph servicemap[service-map/]
        subgraph domain[domain/]
            subgraph aggregates[aggregates/]
                Service[Service.ts<br/>Service configuration]
                ServiceDependency[ServiceDependency.ts<br/>Dependency relationships]
            end

            subgraph valueobjects[value-objects/]
                ServiceHealth[ServiceHealth.ts<br/>Health metrics]
            end
        end

        subgraph infrastructure[infrastructure/]
            subgraph persistence[persistence/]
                subgraph entities[entities/]
                    ServiceEntity[Service.entity.ts]
                    DependencyEntity[ServiceDependency.entity.ts]
                    MetricEntity[ServiceMetric.entity.ts]
                end

                subgraph repositories[repositories/]
                    ServiceRepo[ServiceRepository.ts]
                    DependencyRepo[ServiceDependencyRepository.ts]
                    MetricRepo[ServiceMetricRepository.ts]
                end
            end
        end

        subgraph presentation[presentation/]
            subgraph controllers[controllers/]
                ServiceMapController[ServiceMap.controller.ts]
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

        ServiceMapModule[service-map.module.ts]
        Index[index.ts]
    end
```

### Service Health Metrics

```mermaid
graph TB
    subgraph HealthMetrics[Service Health Metrics]
        HealthScore[Health Score<br/>0-100 Overall Health]
        Uptime[Uptime<br/>Availability %]
        Latency[Latency<br/>P50, P95, P99]
        ErrorRate[Error Rate<br/>Failed Requests %]
        RequestRate[Request Rate<br/>Requests per Second]
        Throughput[Throughput<br/>Data Transfer Rate]
    end

    style HealthScore fill:#10b981,color:#fff
    style Uptime fill:#3b82f6,color:#fff
    style Latency fill:#f59e0b,color:#fff
    style ErrorRate fill:#ef4444,color:#fff
    style RequestRate fill:#8b5cf6,color:#fff
    style Throughput fill:#ec4899,color:#fff
```

## Service Configuration

### Service Example

```typescript
const apiService: Service = {
  name: "API Gateway",
  type: ServiceType.API,
  status: ServiceStatus.HEALTHY,
  version: "1.0.0",
  endpoint: "https://api.telemetryflow.id",
  namespace: "production",
  environment: "prod",
  tags: ["critical", "public"],
};
```

### Dependency Example

```typescript
const dependency: ServiceDependency = {
  sourceServiceId: "api-gateway-id",
  targetServiceId: "user-service-id",
  type: DependencyType.SYNC,
  status: DependencyStatus.ACTIVE,
  protocol: "http",
  latencyMs: 45.2,
  errorRate: 0.01,
  requestRate: 1500,
};
```

## API Endpoints

| Method | Endpoint                                            | Description                |
| ------ | --------------------------------------------------- | -------------------------- |
| GET    | `/monitoring/service-map`                           | Get complete service map   |
| GET    | `/monitoring/service-map/services`                  | List all services          |
| POST   | `/monitoring/service-map/services`                  | Create a new service       |
| GET    | `/monitoring/service-map/services/:id`              | Get service details        |
| PUT    | `/monitoring/service-map/services/:id`              | Update a service           |
| DELETE | `/monitoring/service-map/services/:id`              | Delete a service           |
| GET    | `/monitoring/service-map/services/:id/dependencies` | Get service dependencies   |
| GET    | `/monitoring/service-map/services/:id/health`       | Get service health metrics |
| POST   | `/monitoring/service-map/dependencies`              | Create a dependency        |
| DELETE | `/monitoring/service-map/dependencies/:id`          | Delete a dependency        |
| GET    | `/monitoring/service-map/topology`                  | Get service topology graph |

## Integration Points

```mermaid
flowchart LR
    ServiceMap[Service Map Module]
    Telemetry[Telemetry Module]
    Monitoring[Monitoring Module]
    Alerting[Alerting Module]

    Telemetry -->|Metrics Feed| ServiceMap
    ServiceMap -->|Health Status| Monitoring
    ServiceMap -->|Alerts| Alerting
```

## Database Tables

- `service_map_services`: Service configurations
- `service_map_dependencies`: Service relationships
- `service_map_metrics`: Time-series health data

See [ERD.md](./ERD.md) for detailed entity relationships.

## Related Documentation

- [ERD.md](./ERD.md) - Entity Relationship Diagram
- [DFD.md](./DFD.md) - Data Flow Diagram
- [API Documentation](./api/README.md) - API Specification
