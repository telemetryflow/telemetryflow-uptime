/**
 * Service Map API client
 * Manages microservice topology, dependencies, and per-service metrics
 * Uses collectorClient for real HTTP calls with config.useMock branching
 */

import { collectorClient } from "./collector";
import { config } from "@/config";

// ==================== TYPES ====================
// Note: Types are also available in @/types/service-map.ts

export type ServiceStatus = "healthy" | "degraded" | "unhealthy" | "unknown";
export type ServiceType =
  | "api"
  | "worker"
  | "database"
  | "cache"
  | "queue"
  | "gateway"
  | "external"
  | "frontend"
  | "storage";
export type DependencyType =
  | "sync"
  | "async"
  | "database"
  | "cache"
  | "queue"
  | "external";

export interface ServiceNode {
  id: string;
  name: string;
  displayName: string;
  type: ServiceType;
  status: ServiceStatus;
  version: string;
  namespace: string;
  environment: string;
  language: string;
  framework: string;
  owner: string;
  repository: string;
  description: string;
  instances: number;
  tags: string[];
  // Map-tab filter dimensions (Wave 1a). Optional — populated from real sources
  // by the topology handler; undefined when the source is unavailable.
  // - cluster:         k8s cluster name (from service catalog metadata.clusterName / environment)
  // - provider:        kubernetes_clusters.provider (e.g. gke, eks, aks, k3s)
  // - region:          kubernetes_clusters.region
  // - serviceIdentity: stable "<namespace>/<name>" workload identity
  provider?: string;
  region?: string;
  cluster?: string;
  serviceIdentity?: string;
  metrics: ServiceMetricsSummary;
  createdAt: number;
  updatedAt: number;
  lastSeenAt: number;
}

export interface ServiceMetricsSummary {
  requestRate: number;
  errorRate: number;
  p50Latency: number;
  p75Latency: number;
  p90Latency: number;
  p95Latency: number;
  p99Latency: number;
  avgLatency: number;
  successRate: number;
  throughput: number;
  saturation: number;
  availability: number;
}

export interface ServiceDependency {
  id: string;
  sourceServiceId: string;
  targetServiceId: string;
  type: DependencyType;
  protocol: string;
  requestRate: number;
  errorRate: number;
  avgLatency: number;
  p99Latency: number;
  isHealthy: boolean;
  isCriticalPath: boolean;
  metadata: Record<string, unknown>;
  discoveredAt: number;
  lastSeenAt: number;
}

export interface ServiceTopology {
  services: ServiceNode[];
  dependencies: ServiceDependency[];
  summary: ServiceTopologySummary;
  generatedAt: number;
}

export interface ServiceTopologySummary {
  totalServices: number;
  healthyServices: number;
  degradedServices: number;
  unhealthyServices: number;
  totalDependencies: number;
  criticalPathDependencies: number;
  avgRequestRate: number;
  avgErrorRate: number;
  avgLatency: number;
}

export interface ServiceDetailedMetrics {
  serviceName: string;
  topEndpoints: EndpointMetrics[];
  timeSeries: {
    latency: [number, number][];
    requestRate: [number, number][];
    errorRate: [number, number][];
  };
  resourceUtilization: ResourceUtilization | null;
}

export interface EndpointMetrics {
  path: string;
  method: string;
  requestRate: number;
  errorRate: number;
  avgLatency: number;
  p50Latency: number;
  p95Latency: number;
  p99Latency: number;
}

export interface ResourceUtilization {
  cpuUsage: number;
  memoryUsage: number;
  diskUsage: number;
  networkBandwidth: number;
}

// ==================== ENDPOINTS ====================

export const SERVICE_MAP_ENDPOINTS = {
  SERVICES: "/api/v2/monitoring/service-map/services",
  DEPENDENCIES: "/api/v2/monitoring/service-map/dependencies",
  // Topology is served by @Get("topology") — the trace-first (Kiali-style)
  // discovery handler that derives services from distinct service_name in the
  // ClickHouse `traces` table (the actual collected APM services). The bare
  // root @Get() reads the PostgreSQL service_map_services catalog, which is only
  // populated by manual CreateService/SyncK8sServices and is empty for a normal
  // org — so it must NOT be used for the topology/dependency graph.
  TOPOLOGY: "/api/v2/monitoring/service-map/topology",
  SERVICE_METRICS: (id: string) =>
    `/api/v2/monitoring/service-map/services/${id}/metrics`,
  // Applications datatable feed
  APPLICATIONS: "/api/v2/monitoring/service-map/applications",
  // Per-application resource trend time-series (CPU / memory / disk / network)
  APPLICATION_TRENDS: "/api/v2/monitoring/service-map/applications/trends",
} as const;

// ==================== APPLICATIONS ====================

/**
 * Application type — drives the type icon + label in the Applications table.
 * Covers infrastructure/role types plus a broad set of runtime/language types.
 * The row `type` field is typed as `ApplicationType | string` so the backend can
 * send any additional runtime without breaking the client (falls back to a
 * neutral code icon + the raw value as label).
 */
export type ApplicationType =
  // Infra / role
  | "database"
  | "cache"
  | "queue"
  | "web"
  | "proxy"
  | "k8s"
  | "unknown"
  // Languages / runtimes
  | "golang"
  | "java"
  | "node"
  | "javascript"
  | "typescript"
  | "python"
  | "ruby"
  | "php"
  | "dotnet"
  | "dotnetcore"
  | "csharp"
  | "fsharp"
  | "rust"
  | "cpp"
  | "c"
  | "kotlin"
  | "scala"
  | "clojure"
  | "elixir"
  | "erlang"
  | "haskell"
  | "swift"
  | "objectivec"
  | "perl"
  | "lua"
  | "dart"
  | "r"
  | "julia"
  | "groovy";

/** A single row in the Applications datatable (Service Map → Applications tab). */
export interface ApplicationRow {
  id: string;
  name: string;
  namespace: string;
  type: ApplicationType | string;
  status: ServiceStatus;
  // Real filter dimensions (Applications tab). Optional — populated from real
  // sources by GetServiceApplicationsHandler; undefined when unavailable.
  // - cluster:     k8s cluster name (service_map_services metadata.clusterName)
  // - provider:    kubernetes_clusters.provider (resolved by cluster name)
  // - region:      kubernetes_clusters.region (resolved by cluster name)
  // - environment: service catalog environment (service_map_services.environment)
  provider?: string;
  region?: string;
  cluster?: string;
  environment?: string;
  instances: { ready: number; total: number };
  restarts: number;
  cpu: {
    usageMilli: number | null;
    requestMilli: number | null;
    limitMilli: number | null;
  };
  memory: {
    usageMi: number | null;
    requestMi: number | null;
    limitMi: number | null;
  };
  disk: { usedMi: number | null; capacityMi: number | null };
  network: { ioBytesPerSec: number | null };
  // RED metrics — always null in Phase 1 (render as "—").
  requestRate: number | null;
  errorRate: number | null;
  latencyP99: number | null;
  upstreams: number | null;
}

export interface ApplicationsSummary {
  total: number;
  sloViolation: number;
  warning: number;
  errorsInLogs: number;
  ok: number;
}

export interface ApplicationsResponse {
  applications: ApplicationRow[];
  summary: ApplicationsSummary;
  generatedAt: string;
}

/**
 * Per-application resource trend time-series. Each entry is `[timestampMs, value]`.
 * - `cpu`     — CPU usage in millicores
 * - `memory`  — memory usage in MiB
 * - `disk`    — disk used in MiB
 * - `network` — network I/O in bytes/sec
 * Empty arrays mean "no data" — the chart renders an empty plot (NO fabrication).
 */
export interface ApplicationTrends {
  cpu: [number, number][];
  memory: [number, number][];
  disk: [number, number][];
  network: [number, number][];
}

// ==================== MOCK DATA ====================

function generateMockServices(): ServiceNode[] {
  const now = Date.now();

  return [
    {
      id: "svc-api-gateway",
      name: "api-gateway",
      displayName: "API Gateway",
      type: "gateway",
      status: "healthy",
      version: "3.5.2",
      namespace: "platform",
      environment: "production",
      language: "Go",
      framework: "Kong",
      owner: "platform-team",
      repository: "github.com/devopscorner/api-gateway",
      description:
        "Main API gateway handling routing, rate limiting, and authentication",
      instances: 3,
      tags: ["critical", "ingress", "production"],
      metrics: {
        requestRate: 12500,
        errorRate: 0.12,
        p50Latency: 4.2,
        p75Latency: 9.9,
        p90Latency: 14.9,
        p95Latency: 18.5,
        p99Latency: 45.2,
        avgLatency: 8.3,
        successRate: 99.88,
        throughput: 12350,
        saturation: 35,
        availability: 99.99,
      },
      createdAt: now - 365 * 24 * 60 * 60 * 1000,
      updatedAt: now - 7 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-auth-service",
      name: "auth-service",
      displayName: "Auth Service",
      type: "api",
      status: "healthy",
      version: "2.8.1",
      namespace: "iam",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "iam-team",
      repository: "github.com/devopscorner/auth-service",
      description:
        "Authentication and authorization service with JWT, OAuth2, and MFA support",
      instances: 2,
      tags: ["critical", "auth", "production"],
      metrics: {
        requestRate: 3200,
        errorRate: 0.05,
        p50Latency: 12.5,
        p75Latency: 21.8,
        p90Latency: 30,
        p95Latency: 35.8,
        p99Latency: 78.3,
        avgLatency: 18.2,
        successRate: 99.95,
        throughput: 3198,
        saturation: 42,
        availability: 99.98,
      },
      createdAt: now - 300 * 24 * 60 * 60 * 1000,
      updatedAt: now - 3 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-telemetry-collector",
      name: "telemetry-collector",
      displayName: "Telemetry Collector",
      type: "api",
      status: "degraded",
      version: "0.92.0",
      namespace: "telemetry",
      environment: "production",
      language: "Go",
      framework: "OpenTelemetry",
      owner: "observability-team",
      repository: "github.com/devopscorner/telemetry-collector",
      description: "OTLP collector for metrics, logs, and traces ingestion",
      instances: 4,
      tags: ["critical", "telemetry", "production"],
      metrics: {
        requestRate: 45000,
        errorRate: 1.8,
        p50Latency: 2.1,
        p75Latency: 4.7,
        p90Latency: 6.9,
        p95Latency: 8.5,
        p99Latency: 22.1,
        avgLatency: 4.5,
        successRate: 98.2,
        throughput: 44190,
        saturation: 88,
        availability: 99.8,
      },
      createdAt: now - 250 * 24 * 60 * 60 * 1000,
      updatedAt: now - 1 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-metrics-store",
      name: "metrics-store",
      displayName: "Metrics Store",
      type: "database",
      status: "healthy",
      version: "2.48.0",
      namespace: "telemetry",
      environment: "production",
      language: "Go",
      framework: "Prometheus/Thanos",
      owner: "observability-team",
      repository: "github.com/devopscorner/metrics-store",
      description:
        "Long-term metrics storage with Thanos for high availability",
      instances: 3,
      tags: ["critical", "storage", "production"],
      metrics: {
        requestRate: 8500,
        errorRate: 0.02,
        p50Latency: 5.3,
        p75Latency: 13.3,
        p90Latency: 20.2,
        p95Latency: 25.2,
        p99Latency: 65.8,
        avgLatency: 12.1,
        successRate: 99.98,
        throughput: 8498,
        saturation: 62,
        availability: 99.99,
      },
      createdAt: now - 350 * 24 * 60 * 60 * 1000,
      updatedAt: now - 14 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-log-aggregator",
      name: "log-aggregator",
      displayName: "Log Aggregator",
      type: "worker",
      status: "healthy",
      version: "8.12.2",
      namespace: "telemetry",
      environment: "production",
      language: "Java",
      framework: "Elasticsearch",
      owner: "observability-team",
      repository: "github.com/devopscorner/log-aggregator",
      description:
        "Centralized log aggregation and indexing with Elasticsearch",
      instances: 3,
      tags: ["storage", "logs", "production"],
      metrics: {
        requestRate: 22000,
        errorRate: 0.08,
        p50Latency: 8.2,
        p75Latency: 21.9,
        p90Latency: 33.9,
        p95Latency: 42.5,
        p99Latency: 120.3,
        avgLatency: 15.6,
        successRate: 99.92,
        throughput: 21982,
        saturation: 71,
        availability: 99.95,
      },
      createdAt: now - 320 * 24 * 60 * 60 * 1000,
      updatedAt: now - 5 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-alert-engine",
      name: "alert-engine",
      displayName: "Alert Engine",
      type: "worker",
      status: "healthy",
      version: "1.5.3",
      namespace: "monitoring",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "monitoring-team",
      repository: "github.com/devopscorner/alert-engine",
      description:
        "Alert rule evaluation engine with multi-channel notification support",
      instances: 2,
      tags: ["monitoring", "alerts", "production"],
      metrics: {
        requestRate: 1500,
        errorRate: 0.1,
        p50Latency: 15.8,
        p75Latency: 31.6,
        p90Latency: 45.4,
        p95Latency: 55.2,
        p99Latency: 120.5,
        avgLatency: 25.3,
        successRate: 99.9,
        throughput: 1499,
        saturation: 38,
        availability: 99.97,
      },
      createdAt: now - 200 * 24 * 60 * 60 * 1000,
      updatedAt: now - 10 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-notification-service",
      name: "notification-service",
      displayName: "Notification Service",
      type: "worker",
      status: "healthy",
      version: "1.2.0",
      namespace: "monitoring",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "monitoring-team",
      repository: "github.com/devopscorner/notification-service",
      description:
        "Multi-channel notification delivery (email, Slack, PagerDuty, webhooks)",
      instances: 2,
      tags: ["notifications", "production"],
      metrics: {
        requestRate: 450,
        errorRate: 0.3,
        p50Latency: 85.2,
        p75Latency: 151.4,
        p90Latency: 209.4,
        p95Latency: 250.8,
        p99Latency: 550.1,
        avgLatency: 120.5,
        successRate: 99.7,
        throughput: 449,
        saturation: 22,
        availability: 99.95,
      },
      createdAt: now - 180 * 24 * 60 * 60 * 1000,
      updatedAt: now - 8 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-uptime-checker",
      name: "uptime-checker",
      displayName: "Uptime Checker",
      type: "worker",
      status: "healthy",
      version: "1.4.2",
      namespace: "monitoring",
      environment: "production",
      language: "Go",
      framework: "Custom",
      owner: "monitoring-team",
      repository: "github.com/devopscorner/uptime-checker",
      description: "Distributed uptime monitoring with multi-region probes",
      instances: 6,
      tags: ["monitoring", "uptime", "production"],
      metrics: {
        requestRate: 850,
        errorRate: 0.15,
        p50Latency: 180.5,
        p75Latency: 288.4,
        p90Latency: 382.8,
        p95Latency: 450.2,
        p99Latency: 850.8,
        avgLatency: 220.3,
        successRate: 99.85,
        throughput: 849,
        saturation: 15,
        availability: 99.99,
      },
      createdAt: now - 220 * 24 * 60 * 60 * 1000,
      updatedAt: now - 4 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-redis-cache",
      name: "redis-cache",
      displayName: "Redis Cache",
      type: "cache",
      status: "healthy",
      version: "7.0.14",
      namespace: "infrastructure",
      environment: "production",
      language: "C",
      framework: "Redis",
      owner: "platform-team",
      repository: "",
      description:
        "Distributed cache for session management and API response caching",
      instances: 3,
      tags: ["infrastructure", "cache", "production"],
      metrics: {
        requestRate: 32000,
        errorRate: 0.01,
        p50Latency: 0.5,
        p75Latency: 1,
        p90Latency: 1.5,
        p95Latency: 1.8,
        p99Latency: 4.2,
        avgLatency: 0.8,
        successRate: 99.99,
        throughput: 31997,
        saturation: 56,
        availability: 99.999,
      },
      createdAt: now - 400 * 24 * 60 * 60 * 1000,
      updatedAt: now - 30 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-postgresql",
      name: "postgresql",
      displayName: "PostgreSQL",
      type: "database",
      status: "healthy",
      version: "15.4",
      namespace: "infrastructure",
      environment: "production",
      language: "C",
      framework: "PostgreSQL",
      owner: "platform-team",
      repository: "",
      description:
        "Primary relational database for IAM, configuration, and operational data",
      instances: 2,
      tags: ["critical", "infrastructure", "database", "production"],
      metrics: {
        requestRate: 5800,
        errorRate: 0.03,
        p50Latency: 2.8,
        p75Latency: 6.7,
        p90Latency: 10.1,
        p95Latency: 12.5,
        p99Latency: 35.2,
        avgLatency: 5.2,
        successRate: 99.97,
        throughput: 5798,
        saturation: 45,
        availability: 99.99,
      },
      createdAt: now - 500 * 24 * 60 * 60 * 1000,
      updatedAt: now - 20 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-message-queue",
      name: "nats",
      displayName: "NATS Messaging",
      type: "queue",
      status: "healthy",
      version: "2.10.4",
      namespace: "infrastructure",
      environment: "production",
      language: "Go",
      framework: "NATS",
      owner: "platform-team",
      repository: "",
      description: "Cross-module domain event messaging (pub/sub)",
      instances: 1,
      tags: ["infrastructure", "messaging", "events", "production"],
      metrics: {
        requestRate: 18000,
        errorRate: 0.05,
        p50Latency: 0.4,
        p75Latency: 1,
        p90Latency: 1.4,
        p95Latency: 1.8,
        p99Latency: 4.5,
        avgLatency: 0.7,
        successRate: 99.95,
        throughput: 17991,
        saturation: 28,
        availability: 99.99,
      },
      createdAt: now - 380 * 24 * 60 * 60 * 1000,
      updatedAt: now - 15 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-redis-bullmq",
      name: "redis-bullmq",
      displayName: "BullMQ Queue",
      type: "queue",
      status: "healthy",
      version: "7.0.15",
      namespace: "infrastructure",
      environment: "production",
      language: "C",
      framework: "Redis / BullMQ",
      owner: "platform-team",
      repository: "",
      description:
        "Job queue broker — ingestion, domain-events, alerts, notifications (DB 1)",
      instances: 1,
      tags: ["infrastructure", "queue", "messaging", "production"],
      metrics: {
        requestRate: 5200,
        errorRate: 0.02,
        p50Latency: 0.5,
        p75Latency: 1.2,
        p90Latency: 1.8,
        p95Latency: 2.2,
        p99Latency: 5.8,
        avgLatency: 0.9,
        successRate: 99.98,
        throughput: 5199,
        saturation: 32,
        availability: 99.98,
      },
      createdAt: now - 380 * 24 * 60 * 60 * 1000,
      updatedAt: now - 15 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-clickhouse",
      name: "clickhouse",
      displayName: "ClickHouse",
      type: "database",
      status: "healthy",
      version: "24.3.6",
      namespace: "infrastructure",
      environment: "production",
      language: "C++",
      framework: "ClickHouse",
      owner: "observability-team",
      repository: "",
      description:
        "Time-series analytics database (metrics, traces, logs, audit)",
      instances: 1,
      tags: ["infrastructure", "database", "analytics", "critical", "production"],
      metrics: {
        requestRate: 28000,
        errorRate: 0.01,
        p50Latency: 3.5,
        p75Latency: 9.4,
        p90Latency: 14.5,
        p95Latency: 18.2,
        p99Latency: 52.4,
        avgLatency: 7.1,
        successRate: 99.99,
        throughput: 27997,
        saturation: 55,
        availability: 99.99,
      },
      createdAt: now - 500 * 24 * 60 * 60 * 1000,
      updatedAt: now - 20 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-dashboard-frontend",
      name: "dashboard-frontend",
      displayName: "Dashboard Frontend",
      type: "frontend",
      status: "healthy",
      version: "1.3.0",
      namespace: "frontend",
      environment: "production",
      language: "TypeScript",
      framework: "Vue 3 / Nuxt",
      owner: "frontend-team",
      repository: "github.com/devopscorner/dashboard-frontend",
      description: "TelemetryFlow-Viz dashboard application",
      instances: 2,
      tags: ["frontend", "production"],
      metrics: {
        requestRate: 2800,
        errorRate: 0.08,
        p50Latency: 45.2,
        p75Latency: 75.3,
        p90Latency: 101.7,
        p95Latency: 120.5,
        p99Latency: 280.3,
        avgLatency: 65.8,
        successRate: 99.92,
        throughput: 2798,
        saturation: 25,
        availability: 99.97,
      },
      createdAt: now - 280 * 24 * 60 * 60 * 1000,
      updatedAt: now - 2 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // ── Platform APIs ──────────────────────────────────────
    {
      id: "svc-user-service",
      name: "user-service",
      displayName: "User Service",
      type: "api",
      status: "healthy",
      version: "2.4.1",
      namespace: "iam",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "iam-team",
      repository: "github.com/devopscorner/user-service",
      description: "User CRUD, profile management, and invitation flows",
      instances: 2,
      tags: ["iam", "production"],
      metrics: { requestRate: 1800, errorRate: 0.04, p50Latency: 14.2, p75Latency: 25.5, p90Latency: 35.4, p95Latency: 42.5, p99Latency: 95.1, avgLatency: 20.3, successRate: 99.96, throughput: 1799, saturation: 28, availability: 99.98 },
      createdAt: now - 270 * 24 * 60 * 60 * 1000, updatedAt: now - 4 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-tenant-service",
      name: "tenant-service",
      displayName: "Tenant Service",
      type: "api",
      status: "healthy",
      version: "1.8.0",
      namespace: "iam",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "iam-team",
      repository: "github.com/devopscorner/tenant-service",
      description: "Multi-tenant organization, workspace, and region management",
      instances: 2,
      tags: ["iam", "tenancy", "production"],
      metrics: { requestRate: 420, errorRate: 0.02, p50Latency: 10.5, p75Latency: 19.4, p90Latency: 27.2, p95Latency: 32.8, p99Latency: 72.4, avgLatency: 15.2, successRate: 99.98, throughput: 420, saturation: 18, availability: 99.99 },
      createdAt: now - 260 * 24 * 60 * 60 * 1000, updatedAt: now - 6 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-billing-service",
      name: "billing-service",
      displayName: "Billing Service",
      type: "api",
      status: "healthy",
      version: "1.5.2",
      namespace: "subscription",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "product-team",
      repository: "github.com/devopscorner/billing-service",
      description: "Subscription plans, usage metering, and payment processing",
      instances: 2,
      tags: ["billing", "subscription", "production"],
      metrics: { requestRate: 280, errorRate: 0.05, p50Latency: 85.2, p75Latency: 139.3, p90Latency: 186.7, p95Latency: 220.5, p99Latency: 480.3, avgLatency: 110.5, successRate: 99.95, throughput: 280, saturation: 20, availability: 99.97 },
      createdAt: now - 240 * 24 * 60 * 60 * 1000, updatedAt: now - 8 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-dashboard-service",
      name: "dashboard-service",
      displayName: "Dashboard Service",
      type: "api",
      status: "healthy",
      version: "2.1.0",
      namespace: "platform",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "platform-team",
      repository: "github.com/devopscorner/dashboard-service",
      description: "Dashboard CRUD, widget management, and template library",
      instances: 2,
      tags: ["dashboard", "platform", "production"],
      metrics: { requestRate: 950, errorRate: 0.06, p50Latency: 18.5, p75Latency: 33.2, p90Latency: 46, p95Latency: 55.2, p99Latency: 120.8, avgLatency: 28.4, successRate: 99.94, throughput: 949, saturation: 32, availability: 99.97 },
      createdAt: now - 230 * 24 * 60 * 60 * 1000, updatedAt: now - 3 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-reporting-service",
      name: "reporting-service",
      displayName: "Reporting Service",
      type: "api",
      status: "healthy",
      version: "1.2.0",
      namespace: "reporting",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "platform-team",
      repository: "github.com/devopscorner/reporting-service",
      description: "Scheduled and on-demand report generation with PDF/CSV export",
      instances: 2,
      tags: ["reporting", "production"],
      metrics: { requestRate: 180, errorRate: 0.12, p50Latency: 350.5, p75Latency: 690.4, p90Latency: 987.8, p95Latency: 1200.2, p99Latency: 3500.8, avgLatency: 520.3, successRate: 99.88, throughput: 180, saturation: 45, availability: 99.92 },
      createdAt: now - 200 * 24 * 60 * 60 * 1000, updatedAt: now - 5 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-llm-service",
      name: "llm-service",
      displayName: "LLM Service",
      type: "api",
      status: "healthy",
      version: "1.0.3",
      namespace: "ai",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "ai-team",
      repository: "github.com/devopscorner/llm-service",
      description: "AI-powered telemetry insights using Claude API with encrypted key storage",
      instances: 2,
      tags: ["ai", "llm", "production"],
      metrics: { requestRate: 85, errorRate: 0.2, p50Latency: 1200.5, p75Latency: 2120.4, p90Latency: 2925.3, p95Latency: 3500.2, p99Latency: 8200.8, avgLatency: 1850.3, successRate: 99.8, throughput: 85, saturation: 55, availability: 99.85 },
      createdAt: now - 120 * 24 * 60 * 60 * 1000, updatedAt: now - 2 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-data-masking-service",
      name: "data-masking-service",
      displayName: "Data Masking Service",
      type: "api",
      status: "healthy",
      version: "1.1.0",
      namespace: "security",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "security-team",
      repository: "github.com/devopscorner/data-masking-service",
      description: "PII detection and masking policy enforcement for telemetry data",
      instances: 2,
      tags: ["security", "pii", "production"],
      metrics: { requestRate: 12000, errorRate: 0.03, p50Latency: 3.2, p75Latency: 6.9, p90Latency: 10.2, p95Latency: 12.5, p99Latency: 28.4, avgLatency: 5.8, successRate: 99.97, throughput: 11996, saturation: 40, availability: 99.98 },
      createdAt: now - 150 * 24 * 60 * 60 * 1000, updatedAt: now - 7 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-audit-service",
      name: "audit-service",
      displayName: "Audit Service",
      type: "api",
      status: "healthy",
      version: "1.0.5",
      namespace: "compliance",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "security-team",
      repository: "github.com/devopscorner/audit-service",
      description: "Immutable audit log ingestion and compliance query API",
      instances: 2,
      tags: ["audit", "compliance", "production"],
      metrics: { requestRate: 3500, errorRate: 0.01, p50Latency: 5.8, p75Latency: 12.4, p90Latency: 18.3, p95Latency: 22.4, p99Latency: 55.2, avgLatency: 10.3, successRate: 99.99, throughput: 3500, saturation: 22, availability: 99.99 },
      createdAt: now - 170 * 24 * 60 * 60 * 1000, updatedAt: now - 9 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-sso-service",
      name: "sso-service",
      displayName: "SSO Service",
      type: "api",
      status: "healthy",
      version: "1.3.2",
      namespace: "iam",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "iam-team",
      repository: "github.com/devopscorner/sso-service",
      description: "OAuth2/OIDC SSO integration with Google, GitHub, Microsoft, GitLab",
      instances: 2,
      tags: ["sso", "oauth", "iam", "production"],
      metrics: { requestRate: 650, errorRate: 0.03, p50Latency: 22.5, p75Latency: 40.8, p90Latency: 56.8, p95Latency: 68.2, p99Latency: 145.8, avgLatency: 35.2, successRate: 99.97, throughput: 648, saturation: 24, availability: 99.98 },
      createdAt: now - 190 * 24 * 60 * 60 * 1000, updatedAt: now - 11 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-status-page-service",
      name: "status-page-service",
      displayName: "Status Page Service",
      type: "api",
      status: "healthy",
      version: "1.1.0",
      namespace: "monitoring",
      environment: "production",
      language: "TypeScript",
      framework: "NestJS",
      owner: "monitoring-team",
      repository: "github.com/devopscorner/status-page-service",
      description: "Public status page with component groups and incident management",
      instances: 2,
      tags: ["status", "monitoring", "production"],
      metrics: { requestRate: 320, errorRate: 0.05, p50Latency: 12.5, p75Latency: 22.8, p90Latency: 31.8, p95Latency: 38.2, p99Latency: 85.4, avgLatency: 18.8, successRate: 99.95, throughput: 320, saturation: 15, availability: 99.97 },
      createdAt: now - 160 * 24 * 60 * 60 * 1000, updatedAt: now - 6 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-service-discovery",
      name: "service-discovery",
      displayName: "Service Discovery",
      type: "api",
      status: "healthy",
      version: "2.0.1",
      namespace: "platform",
      environment: "production",
      language: "Go",
      framework: "Consul",
      owner: "platform-team",
      repository: "",
      description: "Service registry and health check aggregator via Consul",
      instances: 3,
      tags: ["platform", "discovery", "production"],
      metrics: { requestRate: 8500, errorRate: 0.01, p50Latency: 1.8, p75Latency: 3.7, p90Latency: 5.3, p95Latency: 6.5, p99Latency: 14.2, avgLatency: 3.2, successRate: 99.99, throughput: 8499, saturation: 28, availability: 99.99 },
      createdAt: now - 400 * 24 * 60 * 60 * 1000, updatedAt: now - 25 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    // ── Workers ────────────────────────────────────────────
    {
      id: "svc-kubernetes-agent",
      name: "kubernetes-agent",
      displayName: "Kubernetes Agent",
      type: "worker",
      status: "healthy",
      version: "1.6.0",
      namespace: "monitoring",
      environment: "production",
      language: "Go",
      framework: "Custom",
      owner: "monitoring-team",
      repository: "github.com/devopscorner/kubernetes-agent",
      description: "Kubernetes cluster metrics, events, and resource state collector",
      instances: 4,
      tags: ["k8s", "monitoring", "production"],
      metrics: { requestRate: 5200, errorRate: 0.08, p50Latency: 12.5, p75Latency: 25.6, p90Latency: 37, p95Latency: 45.2, p99Latency: 110.8, avgLatency: 20.3, successRate: 99.92, throughput: 5196, saturation: 42, availability: 99.95 },
      createdAt: now - 210 * 24 * 60 * 60 * 1000, updatedAt: now - 5 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-vm-agent",
      name: "vm-agent",
      displayName: "VM Agent",
      type: "worker",
      status: "healthy",
      version: "1.4.2",
      namespace: "monitoring",
      environment: "production",
      language: "Go",
      framework: "Custom",
      owner: "monitoring-team",
      repository: "github.com/devopscorner/vm-agent",
      description: "Virtual machine CPU, memory, disk, and network metrics collector",
      instances: 8,
      tags: ["vm", "monitoring", "production"],
      metrics: { requestRate: 3800, errorRate: 0.06, p50Latency: 8.5, p75Latency: 18.1, p90Latency: 26.4, p95Latency: 32.4, p99Latency: 78.2, avgLatency: 14.8, successRate: 99.94, throughput: 3798, saturation: 35, availability: 99.96 },
      createdAt: now - 200 * 24 * 60 * 60 * 1000, updatedAt: now - 4 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-trace-processor",
      name: "trace-processor",
      displayName: "Trace Processor",
      type: "worker",
      status: "degraded",
      version: "1.1.2",
      namespace: "telemetry",
      environment: "production",
      language: "Go",
      framework: "Custom",
      owner: "observability-team",
      repository: "github.com/devopscorner/trace-processor",
      description: "Distributed trace span processing, sampling, and storage pipeline",
      instances: 3,
      tags: ["tracing", "telemetry", "production"],
      metrics: { requestRate: 28000, errorRate: 2.1, p50Latency: 5.2, p75Latency: 12.2, p90Latency: 18.4, p95Latency: 22.8, p99Latency: 68.5, avgLatency: 9.8, successRate: 97.9, throughput: 27412, saturation: 82, availability: 99.75 },
      createdAt: now - 180 * 24 * 60 * 60 * 1000, updatedAt: now - 1 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-metric-processor",
      name: "metric-processor",
      displayName: "Metric Processor",
      type: "worker",
      status: "healthy",
      version: "1.3.0",
      namespace: "telemetry",
      environment: "production",
      language: "Go",
      framework: "Custom",
      owner: "observability-team",
      repository: "github.com/devopscorner/metric-processor",
      description: "Time-series metric aggregation, rollup, and materialized view refresh",
      instances: 3,
      tags: ["metrics", "telemetry", "production"],
      metrics: { requestRate: 18500, errorRate: 0.05, p50Latency: 3.8, p75Latency: 8.4, p90Latency: 12.3, p95Latency: 15.2, p99Latency: 42.8, avgLatency: 7.2, successRate: 99.95, throughput: 18491, saturation: 68, availability: 99.98 },
      createdAt: now - 175 * 24 * 60 * 60 * 1000, updatedAt: now - 2 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-retention-manager",
      name: "retention-manager",
      displayName: "Retention Manager",
      type: "worker",
      status: "healthy",
      version: "1.0.2",
      namespace: "platform",
      environment: "production",
      language: "Go",
      framework: "Custom",
      owner: "platform-team",
      repository: "github.com/devopscorner/retention-manager",
      description: "Data lifecycle management — TTL enforcement and partition pruning",
      instances: 1,
      tags: ["retention", "platform", "production"],
      metrics: { requestRate: 12, errorRate: 0.0, p50Latency: 850.5, p75Latency: 1510.4, p90Latency: 2087.8, p95Latency: 2500.2, p99Latency: 5800.8, avgLatency: 1200.3, successRate: 100, throughput: 12, saturation: 12, availability: 99.99 },
      createdAt: now - 140 * 24 * 60 * 60 * 1000, updatedAt: now - 14 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-webhook-service",
      name: "webhook-service",
      displayName: "Webhook Service",
      type: "worker",
      status: "healthy",
      version: "1.2.1",
      namespace: "monitoring",
      environment: "production",
      language: "Go",
      framework: "Custom",
      owner: "monitoring-team",
      repository: "github.com/devopscorner/webhook-service",
      description: "Outbound webhook delivery with retry, signature, and HMAC verification",
      instances: 2,
      tags: ["webhook", "notifications", "production"],
      metrics: { requestRate: 380, errorRate: 0.4, p50Latency: 120.5, p75Latency: 224.4, p90Latency: 315.3, p95Latency: 380.2, p99Latency: 820.8, avgLatency: 165.3, successRate: 99.6, throughput: 378, saturation: 28, availability: 99.92 },
      createdAt: now - 130 * 24 * 60 * 60 * 1000, updatedAt: now - 8 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-scheduler-service",
      name: "scheduler-service",
      displayName: "Scheduler Service",
      type: "worker",
      status: "healthy",
      version: "1.0.4",
      namespace: "platform",
      environment: "production",
      language: "Go",
      framework: "Custom",
      owner: "platform-team",
      repository: "github.com/devopscorner/scheduler-service",
      description: "Distributed cron scheduler for reports, retention, and health checks",
      instances: 1,
      tags: ["scheduler", "platform", "production"],
      metrics: { requestRate: 45, errorRate: 0.0, p50Latency: 5.2, p75Latency: 10.5, p90Latency: 15.2, p95Latency: 18.5, p99Latency: 42.8, avgLatency: 8.3, successRate: 100, throughput: 45, saturation: 8, availability: 99.99 },
      createdAt: now - 120 * 24 * 60 * 60 * 1000, updatedAt: now - 10 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-network-mapper",
      name: "network-mapper",
      displayName: "Network Mapper",
      type: "worker",
      status: "healthy",
      version: "1.0.1",
      namespace: "monitoring",
      environment: "production",
      language: "Go",
      framework: "Custom",
      owner: "monitoring-team",
      repository: "github.com/devopscorner/network-mapper",
      description: "Network topology discovery and CIDR/port flow analysis",
      instances: 2,
      tags: ["network", "monitoring", "production"],
      metrics: { requestRate: 220, errorRate: 0.1, p50Latency: 45.5, p75Latency: 99.4, p90Latency: 146.5, p95Latency: 180.2, p99Latency: 420.8, avgLatency: 72.3, successRate: 99.9, throughput: 220, saturation: 18, availability: 99.96 },
      createdAt: now - 110 * 24 * 60 * 60 * 1000, updatedAt: now - 12 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-kafka-connect",
      name: "kafka-connect",
      displayName: "Kafka Connect",
      type: "worker",
      status: "healthy",
      version: "3.6.1",
      namespace: "data",
      environment: "production",
      language: "Java",
      framework: "Kafka Connect",
      owner: "data-team",
      repository: "",
      description: "Data pipeline connectors for ClickHouse, PostgreSQL, and S3 sinks",
      instances: 2,
      tags: ["kafka", "data-pipeline", "production"],
      metrics: { requestRate: 9500, errorRate: 0.08, p50Latency: 15.5, p75Latency: 31.4, p90Latency: 45.3, p95Latency: 55.2, p99Latency: 130.8, avgLatency: 25.3, successRate: 99.92, throughput: 9492, saturation: 58, availability: 99.95 },
      createdAt: now - 165 * 24 * 60 * 60 * 1000, updatedAt: now - 18 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-cert-manager",
      name: "cert-manager",
      displayName: "Cert Manager",
      type: "worker",
      status: "healthy",
      version: "1.14.2",
      namespace: "security",
      environment: "production",
      language: "Go",
      framework: "Cert-Manager",
      owner: "platform-team",
      repository: "",
      description: "Automated TLS certificate provisioning and renewal via Let's Encrypt",
      instances: 1,
      tags: ["tls", "security", "infrastructure", "production"],
      metrics: { requestRate: 8, errorRate: 0.0, p50Latency: 120.5, p75Latency: 252.4, p90Latency: 367.8, p95Latency: 450.2, p99Latency: 1200.8, avgLatency: 200.3, successRate: 100, throughput: 8, saturation: 5, availability: 99.99 },
      createdAt: now - 380 * 24 * 60 * 60 * 1000, updatedAt: now - 30 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    // ── Infrastructure ─────────────────────────────────────
    {
      id: "svc-elasticsearch",
      name: "elasticsearch",
      displayName: "Elasticsearch",
      type: "database",
      status: "healthy",
      version: "8.12.2",
      namespace: "infrastructure",
      environment: "production",
      language: "Java",
      framework: "Elasticsearch",
      owner: "observability-team",
      repository: "",
      description: "Full-text search and log indexing engine for telemetry log data",
      instances: 3,
      tags: ["infrastructure", "search", "logs", "production"],
      metrics: { requestRate: 22000, errorRate: 0.04, p50Latency: 8.2, p75Latency: 20.3, p90Latency: 30.9, p95Latency: 38.5, p99Latency: 95.2, avgLatency: 14.8, successRate: 99.96, throughput: 21991, saturation: 65, availability: 99.97 },
      createdAt: now - 320 * 24 * 60 * 60 * 1000, updatedAt: now - 22 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-mongodb",
      name: "mongodb",
      displayName: "MongoDB",
      type: "database",
      status: "healthy",
      version: "7.0.5",
      namespace: "infrastructure",
      environment: "production",
      language: "C++",
      framework: "MongoDB",
      owner: "platform-team",
      repository: "",
      description: "Document store for flexible schema data — dashboards, templates, config",
      instances: 3,
      tags: ["infrastructure", "database", "production"],
      metrics: { requestRate: 4200, errorRate: 0.02, p50Latency: 3.5, p75Latency: 8.2, p90Latency: 12.3, p95Latency: 15.2, p99Latency: 42.8, avgLatency: 6.8, successRate: 99.98, throughput: 4199, saturation: 38, availability: 99.99 },
      createdAt: now - 290 * 24 * 60 * 60 * 1000, updatedAt: now - 24 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-etcd",
      name: "etcd",
      displayName: "etcd",
      type: "database",
      status: "healthy",
      version: "3.5.12",
      namespace: "kubernetes",
      environment: "production",
      language: "Go",
      framework: "etcd",
      owner: "platform-team",
      repository: "",
      description: "Distributed key-value store for Kubernetes cluster state and config",
      instances: 3,
      tags: ["k8s", "infrastructure", "critical", "production"],
      metrics: { requestRate: 12500, errorRate: 0.005, p50Latency: 1.2, p75Latency: 2.6, p90Latency: 3.9, p95Latency: 4.8, p99Latency: 12.5, avgLatency: 2.1, successRate: 99.995, throughput: 12499, saturation: 25, availability: 99.999 },
      createdAt: now - 500 * 24 * 60 * 60 * 1000, updatedAt: now - 30 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-prometheus",
      name: "prometheus",
      displayName: "Prometheus",
      type: "database",
      status: "healthy",
      version: "2.50.1",
      namespace: "monitoring",
      environment: "production",
      language: "Go",
      framework: "Prometheus",
      owner: "observability-team",
      repository: "",
      description: "Pull-based metrics scraping and local storage for short-term retention",
      instances: 2,
      tags: ["monitoring", "metrics", "production"],
      metrics: { requestRate: 6500, errorRate: 0.01, p50Latency: 4.2, p75Latency: 9.9, p90Latency: 14.9, p95Latency: 18.5, p99Latency: 48.2, avgLatency: 8.2, successRate: 99.99, throughput: 6499, saturation: 48, availability: 99.99 },
      createdAt: now - 450 * 24 * 60 * 60 * 1000, updatedAt: now - 28 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-kafka",
      name: "kafka",
      displayName: "Apache Kafka",
      type: "queue",
      status: "healthy",
      version: "3.6.1",
      namespace: "infrastructure",
      environment: "production",
      language: "Java/Scala",
      framework: "Apache Kafka",
      owner: "data-team",
      repository: "",
      description: "High-throughput event streaming for large-scale telemetry data pipelines",
      instances: 3,
      tags: ["infrastructure", "streaming", "events", "production"],
      metrics: { requestRate: 125000, errorRate: 0.02, p50Latency: 1.8, p75Latency: 3.7, p90Latency: 5.3, p95Latency: 6.5, p99Latency: 18.2, avgLatency: 3.2, successRate: 99.98, throughput: 124975, saturation: 62, availability: 99.99 },
      createdAt: now - 360 * 24 * 60 * 60 * 1000, updatedAt: now - 20 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-rabbitmq",
      name: "rabbitmq",
      displayName: "RabbitMQ",
      type: "queue",
      status: "healthy",
      version: "3.13.1",
      namespace: "infrastructure",
      environment: "production",
      language: "Erlang",
      framework: "RabbitMQ",
      owner: "platform-team",
      repository: "",
      description: "AMQP message broker for notification and report generation queues",
      instances: 3,
      tags: ["infrastructure", "messaging", "production"],
      metrics: { requestRate: 8800, errorRate: 0.03, p50Latency: 1.2, p75Latency: 2.6, p90Latency: 3.9, p95Latency: 4.8, p99Latency: 12.5, avgLatency: 2.2, successRate: 99.97, throughput: 8797, saturation: 42, availability: 99.98 },
      createdAt: now - 340 * 24 * 60 * 60 * 1000, updatedAt: now - 22 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-minio",
      name: "minio",
      displayName: "MinIO",
      type: "storage",
      status: "healthy",
      version: "RELEASE.2024-03",
      namespace: "infrastructure",
      environment: "production",
      language: "Go",
      framework: "MinIO",
      owner: "platform-team",
      repository: "",
      description: "S3-compatible object storage for report exports, backups, and artifacts",
      instances: 4,
      tags: ["infrastructure", "storage", "s3", "production"],
      metrics: { requestRate: 1850, errorRate: 0.02, p50Latency: 25.2, p75Latency: 49.3, p90Latency: 70.4, p95Latency: 85.5, p99Latency: 220.8, avgLatency: 42.3, successRate: 99.98, throughput: 1850, saturation: 35, availability: 99.99 },
      createdAt: now - 420 * 24 * 60 * 60 * 1000, updatedAt: now - 25 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-vault",
      name: "vault",
      displayName: "HashiCorp Vault",
      type: "api",
      status: "healthy",
      version: "1.16.1",
      namespace: "security",
      environment: "production",
      language: "Go",
      framework: "Vault",
      owner: "security-team",
      repository: "",
      description: "Secrets management, dynamic credentials, and encryption-as-a-service",
      instances: 3,
      tags: ["security", "secrets", "critical", "production"],
      metrics: { requestRate: 2200, errorRate: 0.005, p50Latency: 5.5, p75Latency: 10.6, p90Latency: 15, p95Latency: 18.2, p99Latency: 42.5, avgLatency: 9.2, successRate: 99.995, throughput: 2199, saturation: 22, availability: 99.999 },
      createdAt: now - 460 * 24 * 60 * 60 * 1000, updatedAt: now - 28 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-consul",
      name: "consul",
      displayName: "HashiCorp Consul",
      type: "api",
      status: "healthy",
      version: "1.18.1",
      namespace: "infrastructure",
      environment: "production",
      language: "Go",
      framework: "Consul",
      owner: "platform-team",
      repository: "",
      description: "Service mesh, health checking, and distributed key-value configuration",
      instances: 3,
      tags: ["infrastructure", "service-mesh", "discovery", "production"],
      metrics: { requestRate: 15000, errorRate: 0.01, p50Latency: 0.9, p75Latency: 1.9, p90Latency: 2.9, p95Latency: 3.5, p99Latency: 9.2, avgLatency: 1.8, successRate: 99.99, throughput: 14999, saturation: 30, availability: 99.999 },
      createdAt: now - 450 * 24 * 60 * 60 * 1000, updatedAt: now - 26 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-grafana",
      name: "grafana",
      displayName: "Grafana",
      type: "frontend",
      status: "healthy",
      version: "10.4.2",
      namespace: "monitoring",
      environment: "production",
      language: "Go/TypeScript",
      framework: "Grafana",
      owner: "observability-team",
      repository: "",
      description: "Legacy visualization layer — dashboards for infra teams before TFO-Viz",
      instances: 2,
      tags: ["monitoring", "visualization", "production"],
      metrics: { requestRate: 580, errorRate: 0.05, p50Latency: 85.2, p75Latency: 151.3, p90Latency: 209.2, p95Latency: 250.5, p99Latency: 580.8, avgLatency: 120.3, successRate: 99.95, throughput: 580, saturation: 18, availability: 99.95 },
      createdAt: now - 480 * 24 * 60 * 60 * 1000, updatedAt: now - 32 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-nginx-ingress",
      name: "nginx-ingress",
      displayName: "NGINX Ingress",
      type: "gateway",
      status: "healthy",
      version: "1.10.1",
      namespace: "kubernetes",
      environment: "production",
      language: "C/Lua",
      framework: "NGINX",
      owner: "platform-team",
      repository: "",
      description: "Kubernetes ingress controller — L7 routing, SSL termination, rate limiting",
      instances: 3,
      tags: ["k8s", "ingress", "critical", "production"],
      metrics: { requestRate: 18500, errorRate: 0.08, p50Latency: 2.5, p75Latency: 6.5, p90Latency: 10, p95Latency: 12.5, p99Latency: 35.2, avgLatency: 5.8, successRate: 99.92, throughput: 18485, saturation: 42, availability: 99.98 },
      createdAt: now - 500 * 24 * 60 * 60 * 1000, updatedAt: now - 35 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-traefik",
      name: "traefik",
      displayName: "Traefik",
      type: "gateway",
      status: "healthy",
      version: "3.0.1",
      namespace: "kubernetes",
      environment: "staging",
      language: "Go",
      framework: "Traefik",
      owner: "platform-team",
      repository: "",
      description: "Edge router and reverse proxy for staging environment with Let's Encrypt",
      instances: 2,
      tags: ["gateway", "staging", "ingress"],
      metrics: { requestRate: 3200, errorRate: 0.06, p50Latency: 1.8, p75Latency: 4.5, p90Latency: 6.8, p95Latency: 8.5, p99Latency: 22.4, avgLatency: 3.8, successRate: 99.94, throughput: 3198, saturation: 28, availability: 99.97 },
      createdAt: now - 180 * 24 * 60 * 60 * 1000, updatedAt: now - 15 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-jaeger",
      name: "jaeger",
      displayName: "Jaeger",
      type: "api",
      status: "healthy",
      version: "1.56.0",
      namespace: "monitoring",
      environment: "production",
      language: "Go",
      framework: "Jaeger",
      owner: "observability-team",
      repository: "",
      description: "Distributed tracing backend (legacy) — traces now routed to ClickHouse",
      instances: 1,
      tags: ["tracing", "monitoring", "production"],
      metrics: { requestRate: 1200, errorRate: 0.05, p50Latency: 8.5, p75Latency: 19.2, p90Latency: 28.5, p95Latency: 35.2, p99Latency: 85.8, avgLatency: 15.2, successRate: 99.95, throughput: 1199, saturation: 22, availability: 99.92 },
      createdAt: now - 440 * 24 * 60 * 60 * 1000, updatedAt: now - 42 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-k8s-api-server",
      name: "kubernetes-api",
      displayName: "Kubernetes API Server",
      type: "api",
      status: "healthy",
      version: "1.29.3",
      namespace: "kubernetes",
      environment: "production",
      language: "Go",
      framework: "Kubernetes",
      owner: "platform-team",
      repository: "",
      description: "Kubernetes control plane API — pod scheduling, resource management",
      instances: 3,
      tags: ["k8s", "infrastructure", "critical", "production"],
      metrics: { requestRate: 28500, errorRate: 0.01, p50Latency: 3.2, p75Latency: 8.2, p90Latency: 12.7, p95Latency: 15.8, p99Latency: 42.5, avgLatency: 6.8, successRate: 99.99, throughput: 28497, saturation: 35, availability: 99.99 },
      createdAt: now - 500 * 24 * 60 * 60 * 1000, updatedAt: now - 40 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-k8s-collector",
      name: "k8s-collector",
      displayName: "K8s Collector",
      type: "api",
      status: "unhealthy",
      version: "0.8.5",
      namespace: "monitoring",
      environment: "production",
      language: "Go",
      framework: "OpenTelemetry",
      owner: "monitoring-team",
      repository: "github.com/devopscorner/k8s-collector",
      description: "Kubernetes resource state and event collector via the K8s watch API",
      instances: 2,
      tags: ["k8s", "telemetry", "production"],
      metrics: { requestRate: 0, errorRate: 100, p50Latency: 0, p75Latency: 0, p90Latency: 0, p95Latency: 0, p99Latency: 0, avgLatency: 0, successRate: 0, throughput: 0, saturation: 0, availability: 85.2 },
      createdAt: now - 155 * 24 * 60 * 60 * 1000, updatedAt: now - 1 * 24 * 60 * 60 * 1000, lastSeenAt: now - 35 * 60 * 1000,
    },
    // ── External ───────────────────────────────────────────
    {
      id: "svc-github",
      name: "github",
      displayName: "TelemetryFlow GitHub Repository",
      type: "external",
      status: "healthy",
      version: "latest",
      namespace: "uptime",
      environment: "development",
      language: "—",
      framework: "GitHub",
      owner: "devops-team",
      repository: "github.com/devopscorner/telemetryflow",
      description: "Source code repository — webhooks trigger CI/CD pipelines on push events",
      instances: 1,
      tags: ["external", "vcs", "ci-cd"],
      metrics: { requestRate: 0.5, errorRate: 0.5, p50Latency: 120, p75Latency: 212.2, p90Latency: 292.9, p95Latency: 350.5, p99Latency: 750.8, avgLatency: 200.3, successRate: 99.5, throughput: 0, saturation: 0, availability: 99.9 },
      createdAt: now - 600 * 24 * 60 * 60 * 1000, updatedAt: now - 1 * 24 * 60 * 60 * 1000, lastSeenAt: now - 5 * 60 * 1000,
    },
    {
      id: "svc-telemetryflow-demo",
      name: "telemetryflow-demo",
      displayName: "TelemetryFlow Demo Website",
      type: "external",
      status: "healthy",
      version: "latest",
      namespace: "uptime",
      environment: "development",
      language: "—",
      framework: "Vercel",
      owner: "frontend-team",
      repository: "github.com/devopscorner/telemetryflow-demo",
      description: "Public demo website monitored via uptime checker",
      instances: 1,
      tags: ["external", "uptime"],
      metrics: { requestRate: 1, errorRate: 0.5, p50Latency: 180, p75Latency: 288.2, p90Latency: 382.9, p95Latency: 450.5, p99Latency: 900.8, avgLatency: 250.3, successRate: 99.5, throughput: 0, saturation: 0, availability: 99.8 },
      createdAt: now - 400 * 24 * 60 * 60 * 1000, updatedAt: now - 2 * 24 * 60 * 60 * 1000, lastSeenAt: now - 5 * 60 * 1000,
    },
    {
      id: "svc-telemetryflow-official",
      name: "telemetryflow-official",
      displayName: "TelemetryFlow Official Website",
      type: "external",
      status: "healthy",
      version: "latest",
      namespace: "uptime",
      environment: "development",
      language: "—",
      framework: "Vercel",
      owner: "marketing-team",
      repository: "github.com/devopscorner/telemetryflow-website",
      description: "Official marketing website monitored for uptime SLA",
      instances: 1,
      tags: ["external", "uptime", "marketing"],
      metrics: { requestRate: 1, errorRate: 0.5, p50Latency: 145, p75Latency: 239.2, p90Latency: 321.6, p95Latency: 380.5, p99Latency: 780.8, avgLatency: 210.3, successRate: 99.5, throughput: 0, saturation: 0, availability: 99.85 },
      createdAt: now - 350 * 24 * 60 * 60 * 1000, updatedAt: now - 3 * 24 * 60 * 60 * 1000, lastSeenAt: now - 5 * 60 * 1000,
    },
    {
      id: "svc-telemetryflow-platform",
      name: "telemetryflow-platform",
      displayName: "TelemetryFlow Platform",
      type: "api",
      status: "healthy",
      version: "1.0.0",
      namespace: "platform",
      environment: "development",
      language: "TypeScript",
      framework: "NestJS",
      owner: "platform-team",
      repository: "github.com/devopscorner/telemetryflow-platform-monolith",
      description: "Core TelemetryFlow monolith — gateway, IAM, dashboards, alerts, telemetry",
      instances: 1,
      tags: ["platform", "development"],
      metrics: { requestRate: 0, errorRate: 0, p50Latency: 0, p75Latency: 0, p90Latency: 0, p95Latency: 0, p99Latency: 0, avgLatency: 0, successRate: 100, throughput: 0, saturation: 0, availability: 100 },
      createdAt: now - 500 * 24 * 60 * 60 * 1000, updatedAt: now - 1 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-postgresql-dev",
      name: "postgresql-dev",
      displayName: "PostgreSQL (Dev)",
      type: "database",
      status: "healthy",
      version: "15.4",
      namespace: "infrastructure",
      environment: "development",
      language: "C",
      framework: "PostgreSQL",
      owner: "platform-team",
      repository: "",
      description: "Development PostgreSQL instance for local dev and CI integration tests",
      instances: 1,
      tags: ["infrastructure", "database", "development"],
      metrics: { requestRate: 85, errorRate: 0.05, p50Latency: 3.2, p75Latency: 8.2, p90Latency: 12.7, p95Latency: 15.8, p99Latency: 42.5, avgLatency: 6.8, successRate: 99.95, throughput: 85, saturation: 12, availability: 99.5 },
      createdAt: now - 300 * 24 * 60 * 60 * 1000, updatedAt: now - 14 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-redis-dev",
      name: "redis-dev",
      displayName: "Redis (Dev)",
      type: "cache",
      status: "healthy",
      version: "7.0.14",
      namespace: "infrastructure",
      environment: "development",
      language: "C",
      framework: "Redis",
      owner: "platform-team",
      repository: "",
      description: "Development Redis instance for local dev — L1/L2 cache and BullMQ",
      instances: 1,
      tags: ["infrastructure", "cache", "development"],
      metrics: { requestRate: 350, errorRate: 0.02, p50Latency: 0.8, p75Latency: 1.8, p90Latency: 2.6, p95Latency: 3.2, p99Latency: 8.5, avgLatency: 1.2, successRate: 99.98, throughput: 350, saturation: 8, availability: 99.8 },
      createdAt: now - 300 * 24 * 60 * 60 * 1000, updatedAt: now - 14 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
    {
      id: "svc-clickhouse-dev",
      name: "clickhouse-dev",
      displayName: "ClickHouse (Dev)",
      type: "database",
      status: "healthy",
      version: "24.3.6",
      namespace: "infrastructure",
      environment: "development",
      language: "C++",
      framework: "ClickHouse",
      owner: "observability-team",
      repository: "",
      description: "Development ClickHouse instance for telemetry data during local testing",
      instances: 1,
      tags: ["infrastructure", "database", "development"],
      metrics: { requestRate: 280, errorRate: 0.02, p50Latency: 4.5, p75Latency: 11.8, p90Latency: 18.2, p95Latency: 22.8, p99Latency: 65.4, avgLatency: 8.8, successRate: 99.98, throughput: 280, saturation: 15, availability: 99.5 },
      createdAt: now - 300 * 24 * 60 * 60 * 1000, updatedAt: now - 14 * 24 * 60 * 60 * 1000, lastSeenAt: now - 10 * 1000,
    },
  ];
}

function generateMockDependencies(): ServiceDependency[] {
  const now = Date.now();

  return [
    // Frontend -> API Gateway
    {
      id: "dep-001",
      sourceServiceId: "svc-dashboard-frontend",
      targetServiceId: "svc-api-gateway",
      type: "sync",
      protocol: "HTTPS",
      requestRate: 2800,
      errorRate: 0.08,
      avgLatency: 45.2,
      p99Latency: 280.3,
      isHealthy: true,
      isCriticalPath: true,
      metadata: {},
      discoveredAt: now - 280 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // API Gateway -> Auth Service
    {
      id: "dep-002",
      sourceServiceId: "svc-api-gateway",
      targetServiceId: "svc-auth-service",
      type: "sync",
      protocol: "gRPC",
      requestRate: 3200,
      errorRate: 0.05,
      avgLatency: 12.5,
      p99Latency: 78.3,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { purpose: "token validation" },
      discoveredAt: now - 300 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // API Gateway -> Telemetry Collector
    {
      id: "dep-003",
      sourceServiceId: "svc-api-gateway",
      targetServiceId: "svc-telemetry-collector",
      type: "sync",
      protocol: "OTLP/gRPC",
      requestRate: 45000,
      errorRate: 1.8,
      avgLatency: 4.5,
      p99Latency: 22.1,
      isHealthy: false,
      isCriticalPath: true,
      metadata: { purpose: "telemetry ingestion" },
      discoveredAt: now - 250 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Auth Service -> PostgreSQL
    {
      id: "dep-004",
      sourceServiceId: "svc-auth-service",
      targetServiceId: "svc-postgresql",
      type: "database",
      protocol: "PostgreSQL",
      requestRate: 1800,
      errorRate: 0.02,
      avgLatency: 3.5,
      p99Latency: 18.2,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { database: "iam_db", poolSize: 20 },
      discoveredAt: now - 300 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Auth Service -> Redis Cache
    {
      id: "dep-005",
      sourceServiceId: "svc-auth-service",
      targetServiceId: "svc-redis-cache",
      type: "cache",
      protocol: "Redis",
      requestRate: 5000,
      errorRate: 0.01,
      avgLatency: 0.8,
      p99Latency: 3.5,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { purpose: "session cache" },
      discoveredAt: now - 300 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Telemetry Collector -> Metrics Store
    {
      id: "dep-006",
      sourceServiceId: "svc-telemetry-collector",
      targetServiceId: "svc-metrics-store",
      type: "sync",
      protocol: "Remote Write",
      requestRate: 15000,
      errorRate: 0.5,
      avgLatency: 8.2,
      p99Latency: 45.5,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { batchSize: 1000 },
      discoveredAt: now - 250 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Telemetry Collector -> Log Aggregator
    {
      id: "dep-007",
      sourceServiceId: "svc-telemetry-collector",
      targetServiceId: "svc-log-aggregator",
      type: "async",
      protocol: "HTTP/Bulk",
      requestRate: 22000,
      errorRate: 0.08,
      avgLatency: 15.6,
      p99Latency: 120.3,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { indexPrefix: "telemetryflow-" },
      discoveredAt: now - 250 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Telemetry Collector -> Message Queue
    {
      id: "dep-008",
      sourceServiceId: "svc-telemetry-collector",
      targetServiceId: "svc-message-queue",
      type: "queue",
      protocol: "AMQP",
      requestRate: 18000,
      errorRate: 0.05,
      avgLatency: 2.3,
      p99Latency: 12.8,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { exchange: "telemetry.events" },
      discoveredAt: now - 250 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Alert Engine -> Metrics Store (reads)
    {
      id: "dep-009",
      sourceServiceId: "svc-alert-engine",
      targetServiceId: "svc-metrics-store",
      type: "sync",
      protocol: "PromQL",
      requestRate: 500,
      errorRate: 0.1,
      avgLatency: 25.3,
      p99Latency: 120.5,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { purpose: "rule evaluation" },
      discoveredAt: now - 200 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Alert Engine -> Message Queue (publishes)
    {
      id: "dep-010",
      sourceServiceId: "svc-alert-engine",
      targetServiceId: "svc-message-queue",
      type: "queue",
      protocol: "AMQP",
      requestRate: 200,
      errorRate: 0.05,
      avgLatency: 1.8,
      p99Latency: 8.5,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { exchange: "alerts.notifications" },
      discoveredAt: now - 200 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Notification Service -> Message Queue (consumes)
    {
      id: "dep-011",
      sourceServiceId: "svc-notification-service",
      targetServiceId: "svc-message-queue",
      type: "queue",
      protocol: "AMQP",
      requestRate: 200,
      errorRate: 0.1,
      avgLatency: 1.5,
      p99Latency: 6.2,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { queue: "alerts.notifications.queue" },
      discoveredAt: now - 180 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Notification Service -> PostgreSQL
    {
      id: "dep-012",
      sourceServiceId: "svc-notification-service",
      targetServiceId: "svc-postgresql",
      type: "database",
      protocol: "PostgreSQL",
      requestRate: 300,
      errorRate: 0.02,
      avgLatency: 4.1,
      p99Latency: 22.5,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { database: "notifications_db" },
      discoveredAt: now - 180 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Uptime Checker -> PostgreSQL
    {
      id: "dep-013",
      sourceServiceId: "svc-uptime-checker",
      targetServiceId: "svc-postgresql",
      type: "database",
      protocol: "PostgreSQL",
      requestRate: 850,
      errorRate: 0.03,
      avgLatency: 5.2,
      p99Latency: 25.8,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { database: "uptime_db" },
      discoveredAt: now - 220 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Uptime Checker -> Message Queue
    {
      id: "dep-014",
      sourceServiceId: "svc-uptime-checker",
      targetServiceId: "svc-message-queue",
      type: "queue",
      protocol: "AMQP",
      requestRate: 100,
      errorRate: 0.02,
      avgLatency: 1.8,
      p99Latency: 8.2,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { exchange: "uptime.results" },
      discoveredAt: now - 220 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Dashboard Frontend -> Redis Cache
    {
      id: "dep-015",
      sourceServiceId: "svc-api-gateway",
      targetServiceId: "svc-redis-cache",
      type: "cache",
      protocol: "Redis",
      requestRate: 8000,
      errorRate: 0.01,
      avgLatency: 0.6,
      p99Latency: 2.8,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { purpose: "response caching" },
      discoveredAt: now - 280 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Telemetry Collector -> ClickHouse (metrics, traces, logs)
    {
      id: "dep-016",
      sourceServiceId: "svc-telemetry-collector",
      targetServiceId: "svc-clickhouse",
      type: "database",
      protocol: "HTTP / ClickHouse Native",
      requestRate: 28000,
      errorRate: 0.01,
      avgLatency: 7.1,
      p99Latency: 52.4,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { database: "telemetryflow_db", tables: "metrics,traces,logs" },
      discoveredAt: now - 250 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Alert Engine -> ClickHouse (reads for rule evaluation)
    {
      id: "dep-017",
      sourceServiceId: "svc-alert-engine",
      targetServiceId: "svc-clickhouse",
      type: "database",
      protocol: "HTTP / ClickHouseSQL",
      requestRate: 800,
      errorRate: 0.02,
      avgLatency: 18.5,
      p99Latency: 95.2,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { purpose: "alert rule evaluation" },
      discoveredAt: now - 200 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Alert Engine -> Redis BullMQ (job dispatch)
    {
      id: "dep-018",
      sourceServiceId: "svc-alert-engine",
      targetServiceId: "svc-redis-bullmq",
      type: "queue",
      protocol: "BullMQ",
      requestRate: 200,
      errorRate: 0.02,
      avgLatency: 0.8,
      p99Latency: 4.2,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { queue: "alerts" },
      discoveredAt: now - 200 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Telemetry Collector -> Redis BullMQ (ingestion queue)
    {
      id: "dep-019",
      sourceServiceId: "svc-telemetry-collector",
      targetServiceId: "svc-redis-bullmq",
      type: "queue",
      protocol: "BullMQ",
      requestRate: 4500,
      errorRate: 0.02,
      avgLatency: 0.6,
      p99Latency: 3.8,
      isHealthy: true,
      isCriticalPath: true,
      metadata: { queue: "otlp-ingestion" },
      discoveredAt: now - 250 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Notification Service -> Redis BullMQ (notification queue)
    {
      id: "dep-020",
      sourceServiceId: "svc-notification-service",
      targetServiceId: "svc-redis-bullmq",
      type: "queue",
      protocol: "BullMQ",
      requestRate: 200,
      errorRate: 0.05,
      avgLatency: 1.2,
      p99Latency: 5.5,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { queue: "notifications" },
      discoveredAt: now - 180 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // API Gateway -> NATS (domain events)
    {
      id: "dep-021",
      sourceServiceId: "svc-api-gateway",
      targetServiceId: "svc-message-queue",
      type: "async",
      protocol: "NATS",
      requestRate: 1200,
      errorRate: 0.01,
      avgLatency: 0.4,
      p99Latency: 2.1,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { subject: "platform.events" },
      discoveredAt: now - 300 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
    // Auth Service -> NATS (IAM events)
    {
      id: "dep-022",
      sourceServiceId: "svc-auth-service",
      targetServiceId: "svc-message-queue",
      type: "async",
      protocol: "NATS",
      requestRate: 450,
      errorRate: 0.01,
      avgLatency: 0.5,
      p99Latency: 2.5,
      isHealthy: true,
      isCriticalPath: false,
      metadata: { subject: "iam.events" },
      discoveredAt: now - 300 * 24 * 60 * 60 * 1000,
      lastSeenAt: now - 10 * 1000,
    },
  ];
}

function generateMockTopology(): ServiceTopology {
  const services = generateMockServices();
  const dependencies = generateMockDependencies();
  const now = Date.now();

  const healthyCount = services.filter((s) => s.status === "healthy").length;
  const degradedCount = services.filter((s) => s.status === "degraded").length;
  const unhealthyCount = services.filter(
    (s) => s.status === "unhealthy",
  ).length;
  const criticalDeps = dependencies.filter((d) => d.isCriticalPath).length;
  const avgRequestRate =
    services.reduce((sum, s) => sum + s.metrics.requestRate, 0) /
    services.length;
  const avgErrorRate =
    services.reduce((sum, s) => sum + s.metrics.errorRate, 0) / services.length;
  const avgLatency =
    services.reduce((sum, s) => sum + s.metrics.avgLatency, 0) /
    services.length;

  return {
    services,
    dependencies,
    summary: {
      totalServices: services.length,
      healthyServices: healthyCount,
      degradedServices: degradedCount,
      unhealthyServices: unhealthyCount,
      totalDependencies: dependencies.length,
      criticalPathDependencies: criticalDeps,
      avgRequestRate: Math.round(avgRequestRate),
      avgErrorRate: Math.round(avgErrorRate * 100) / 100,
      avgLatency: Math.round(avgLatency * 10) / 10,
    },
    generatedAt: now,
  };
}

function generateMockServiceMetrics(serviceId: string): ServiceDetailedMetrics {
  const now = Date.now();
  const services = generateMockServices();
  const service = services.find((s) => s.id === serviceId) || services[0];

  // Generate 24 hours of time-series (1 per 15 minutes = 96 points)
  const latency: [number, number][] = [];
  const requestRate: [number, number][] = [];
  const errorRate: [number, number][] = [];

  for (let i = 0; i < 96; i++) {
    const timestamp = now - (95 - i) * 15 * 60 * 1000;
    const hourOfDay = new Date(timestamp).getHours();
    const trafficMultiplier =
      hourOfDay >= 10 && hourOfDay <= 16 ? 1.3
        : hourOfDay >= 2 && hourOfDay <= 6 ? 0.4
          : 1.0;
    const jitter = 0.9 + Math.random() * 0.2;

    latency.push([timestamp, Math.round(service.metrics.avgLatency * (0.8 + Math.random() * 0.4) * 10) / 10]);
    requestRate.push([timestamp, Math.round(service.metrics.requestRate * trafficMultiplier * jitter)]);
    errorRate.push([timestamp, Math.round(service.metrics.errorRate * (0.5 + Math.random()) * 100) / 100]);
  }

  return {
    serviceName: service.name,
    topEndpoints: [
      { path: "/api/v2/telemetry/metrics", method: "POST", requestRate: 8500, errorRate: 0.2, avgLatency: 5.2, p50Latency: 3.8, p95Latency: 22.5, p99Latency: 35.8 },
      { path: "/api/v2/telemetry/logs", method: "POST", requestRate: 6200, errorRate: 0.15, avgLatency: 8.3, p50Latency: 5.1, p95Latency: 28.4, p99Latency: 42.1 },
      { path: "/api/v2/telemetry/traces", method: "POST", requestRate: 4800, errorRate: 0.3, avgLatency: 12.5, p50Latency: 8.2, p95Latency: 42.8, p99Latency: 65.3 },
      { path: "/api/v2/auth/validate", method: "POST", requestRate: 3200, errorRate: 0.05, avgLatency: 3.8, p50Latency: 2.5, p95Latency: 12.2, p99Latency: 18.5 },
      { path: "/api/v2/health", method: "GET", requestRate: 1200, errorRate: 0, avgLatency: 1.2, p50Latency: 0.8, p95Latency: 3.5, p99Latency: 5.2 },
    ],
    timeSeries: { latency, requestRate, errorRate },
    resourceUtilization: {
      cpuUsage: service.metrics.saturation,
      memoryUsage: service.metrics.saturation + 15,
      diskUsage: 42,
      networkBandwidth: 65,
    },
  };
}

// ==================== API CLIENT ====================

export const serviceMapApi = {
  /**
   * List all services in the service map
   * Returns services with their current status, version, and metric summaries
   */
  async getServices(): Promise<ServiceNode[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return generateMockServices();
    }

    const response = await collectorClient.get<ServiceNode[]>(
      SERVICE_MAP_ENDPOINTS.SERVICES,
    );
    return response.data;
  },

  /**
   * Get all service dependencies (edges in the service graph)
   * Includes request rates, error rates, and latency per dependency
   */
  async getDependencies(): Promise<ServiceDependency[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return generateMockDependencies();
    }

    const response = await collectorClient.get<ServiceDependency[]>(
      SERVICE_MAP_ENDPOINTS.DEPENDENCIES,
    );
    return response.data;
  },

  /**
   * Get the full service topology including services, dependencies, and summary
   * This is the primary endpoint for rendering the service map visualization
   */
  async getTopology(): Promise<ServiceTopology> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return generateMockTopology();
    }

    const response = await collectorClient.get<ServiceTopology>(
      SERVICE_MAP_ENDPOINTS.TOPOLOGY,
    );
    // Backend may return raw data or ApiResponse-wrapped; handle both
    return ((response as any).data ?? response) as ServiceTopology;
  },

  /**
   * Get detailed metrics for a specific service
   * Returns time-series data, latency distribution, error breakdown, and top endpoints
   */
  async getServiceMetrics(serviceId: string): Promise<ServiceDetailedMetrics> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return generateMockServiceMetrics(serviceId);
    }

    const response = await collectorClient.get<ServiceDetailedMetrics>(
      SERVICE_MAP_ENDPOINTS.SERVICE_METRICS(serviceId),
    );
    return response.data;
  },

  /**
   * List applications with per-application resource usage rollups.
   * NO fabrication: in mock mode returns an empty, well-formed response;
   * live mode calls the real backend endpoint.
   */
  async getApplications(): Promise<ApplicationsResponse> {
    const emptyResponse: ApplicationsResponse = {
      applications: [],
      summary: { total: 0, sloViolation: 0, warning: 0, errorsInLogs: 0, ok: 0 },
      generatedAt: new Date().toISOString(),
    };

    if (config.useMock) {
      return emptyResponse;
    }

    const response = await collectorClient.get<ApplicationsResponse>(
      SERVICE_MAP_ENDPOINTS.APPLICATIONS,
    );
    // Backend may return raw data or ApiResponse-wrapped; handle both.
    return (((response as any).data ?? response) as ApplicationsResponse) ?? emptyResponse;
  },

  /**
   * Get per-application resource trend time-series (CPU / memory / disk / network)
   * over a time range. NO fabrication: mock mode returns empty arrays so charts
   * render an empty plot rather than synthetic data.
   */
  async getApplicationTrends(
    name: string,
    namespace: string,
    from: string,
    to: string,
  ): Promise<ApplicationTrends> {
    const emptyTrends: ApplicationTrends = {
      cpu: [],
      memory: [],
      disk: [],
      network: [],
    };

    if (config.useMock) {
      return emptyTrends;
    }

    const response = await collectorClient.get<ApplicationTrends>(
      SERVICE_MAP_ENDPOINTS.APPLICATION_TRENDS,
      { params: { name, namespace, from, to } },
    );
    // Backend may return raw data or ApiResponse-wrapped; handle both.
    return (((response as any).data ?? response) as ApplicationTrends) ?? emptyTrends;
  },
};

export default serviceMapApi;
