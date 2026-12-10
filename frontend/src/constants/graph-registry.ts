/**
 * TelemetryFlow Graph Registry
 *
 * Central inventory of ALL graphs, charts, and visualizations across the platform.
 * Each graph has a unique graphId (3-letter module code + 5-digit number = 8 chars).
 *
 * This registry is the single source of truth for:
 * - Graph identification (graphId)
 * - Default queries (TFQL / PromQL)
 * - Chart type configuration
 * - Data source mapping
 * - Signal type classification (metrics, logs, traces, correlations, etc.)
 *
 * Graph definitions are split into per-module files under ./graphs/ for maintainability.
 * This file re-aggregates them into the single GRAPH_REGISTRY array.
 *
 * Usage:
 *   import { GRAPH_REGISTRY, getGraphById, getGraphsByModule } from '@/constants/graph-registry';
 */

// ─── Types (re-exported from graphs/types.ts) ──────────────────────────────────

export type {
  ModuleCode,
  ChartType,
  SignalType,
  QueryDialect,
  GraphDefaultQuery,
  GraphDefinition,
} from "./graphs/types";

import type { ModuleCode, ChartType, SignalType, GraphDefinition } from "./graphs/types";

// ─── Module Metadata ────────────────────────────────────────────────────────────

export const MODULE_METADATA: Record<
  ModuleCode,
  { name: string; description: string; basePath: string }
> = {
  HOM: {
    name: "Home",
    description: "Home dashboard overview",
    basePath: "views/home",
  },
  DSH: {
    name: "Dashboards",
    description: "Custom dashboard builder & viewer",
    basePath: "views/dashboards",
  },
  MET: {
    name: "Metrics",
    description: "Metrics explorer & detail",
    basePath: "views/telemetry/metrics",
  },
  TRC: {
    name: "Traces",
    description: "Distributed tracing",
    basePath: "views/telemetry/traces",
  },
  LOG: {
    name: "Logs",
    description: "Log management",
    basePath: "views/telemetry/logs",
  },
  COR: {
    name: "Correlations",
    description: "Cross-signal correlations",
    basePath: "views/telemetry/correlations",
  },
  EXP: {
    name: "Exemplars",
    description: "Exemplar distribution & linking",
    basePath: "views/telemetry/exemplars",
  },
  ALR: {
    name: "Alerts",
    description: "Alert management & rules",
    basePath: "views/alerts",
  },
  RPT: {
    name: "Reports",
    description: "Report generation & analytics",
    basePath: "views/reports",
  },
  UPT: {
    name: "Uptime",
    description: "Uptime monitoring",
    basePath: "views/monitoring/uptime",
  },
  STP: {
    name: "Status Page",
    description: "Public/private status pages",
    basePath: "views/monitoring/status-page",
  },
  SVM: {
    name: "Service Map",
    description: "Service topology & dependencies",
    basePath: "views/monitoring/service-map",
  },
  NWM: {
    name: "Network Map",
    description: "Infrastructure network topology",
    basePath: "views/monitoring/network-map",
  },
  K8S: {
    name: "Kubernetes",
    description: "Kubernetes cluster monitoring",
    basePath: "views/monitoring/kubernetes",
  },
  INF: {
    name: "Infrastructure",
    description: "VM/host monitoring",
    basePath: "views/monitoring/infra",
  },
  AGT: {
    name: "Agent",
    description: "Telemetry agent fleet",
    basePath: "views/monitoring/agent",
  },
  RET: {
    name: "Retention",
    description: "Data retention policies",
    basePath: "views/settings/retention",
  },
  SUB: {
    name: "Subscription",
    description: "Subscription & billing",
    basePath: "views/settings/subscription",
  },
  IAM: {
    name: "IAM",
    description: "Identity & access management",
    basePath: "views/iam",
  },
  TEN: {
    name: "Tenancy",
    description: "Multi-tenant workspace management",
    basePath: "views/settings/tenancy",
  },
  AUD: {
    name: "Audit",
    description: "Audit logs & compliance",
    basePath: "views/audit",
  },
  APK: {
    name: "API Keys",
    description: "API key management",
    basePath: "views/settings/api-keys",
  },
  NOT: {
    name: "Notifications",
    description: "Notification channels & rules",
    basePath: "views/settings/notifications",
  },
  LLM: {
    name: "LLM",
    description: "LLM observability & tracing",
    basePath: "views/monitoring/llm",
  },
  AID: {
    name: "AI Intelligence",
    description: "Anomaly detection & AI insights",
    basePath: "views/ai-intelligence/anomaly-detection",
  },
  CRM: {
    name: "Corrective Maintenance",
    description: "Remediation plans & automated corrective actions",
    basePath: "views/ai-intelligence/corrective-maintenance",
  },
  PRM: {
    name: "Predictive Maintenance",
    description: "Failure probability prediction & resource health scoring",
    basePath: "views/ai-intelligence/predictive-maintenance",
  },
  CST: {
    name: "Cost Optimization",
    description: "Multi-cloud cost analysis, budgets & AI recommendations",
    basePath: "views/ai-intelligence/cost-optimization",
  },
  INV: {
    name: "DB Inventory",
    description: "Database monitoring inventory & fleet management",
    basePath: "views/db-monitoring/inventory",
  },
  DBM: {
    name: "Database Monitoring",
    description: "Database monitoring & analytics across all engines",
    basePath: "views/db-monitoring",
  },
  QRY: {
    name: "Query Analytics",
    description: "Shared query analytics (QAN) across all database engines",
    basePath: "views/db-monitoring/query-analytics",
  },
  QAN: {
    name: "Query Analytics Charts",
    description: "Query-analytics performance-trend charts & detail-drawer minis",
    basePath: "views/monitoring/database/query-analytics",
  },
  CAH: {
    name: "Cache Monitoring",
    description: "Cache monitoring: Redis, Memcache, Valkey",
    basePath: "views/monitoring/cache",
  },
  KFQ: {
    name: "Kafka",
    description: "Apache Kafka queue, topic, and consumer group monitoring",
    basePath: "views/monitoring/queue/kafka",
  },
  CFQ: {
    name: "Confluent Kafka",
    description: "Confluent Kafka cloud & on-prem monitoring",
    basePath: "views/monitoring/queue/confluent-kafka",
  },
  RBT: {
    name: "RabbitMQ",
    description: "RabbitMQ queue, exchange, and vhost monitoring",
    basePath: "views/monitoring/queue/rabbitmq",
  },
  MQT: {
    name: "MQTT",
    description: "MQTT broker, topic, and subscriber monitoring",
    basePath: "views/monitoring/queue/mqtt",
  },
  PBS: {
    name: "Google Pub/Sub",
    description: "Pub/Sub topic, subscription, and dead-letter monitoring",
    basePath: "views/monitoring/queue/pub-sub",
  },
  NTC: {
    name: "NATS Core",
    description: "NATS Core (pub/sub) server and subscription monitoring",
    basePath: "views/monitoring/queue/nats-core",
  },
  NTJ: {
    name: "NATS JetStream",
    description: "NATS JetStream persistent messaging monitoring",
    basePath: "views/monitoring/queue/nats-jetstream",
  },
  NIC: {
    name: "Network Infrastructure Console",
    description: "PRTG-style network device health, probes, and sensors",
    basePath: "views/network/infrastructure",
  },
  FWM: {
    name: "Firewall Monitoring",
    description: "Firewall security operations, threat feed, and rule analytics",
    basePath: "views/network/firewall",
  },
  OTM: {
    name: "OT / Industrial Monitoring",
    description: "OT asset visibility, tag health, Purdue zoning, and alarm operations",
    basePath: "views/network/ot",
  },
  SIN: {
    name: "Service Intelligence",
    description: "Service discovery, health, and dependency intelligence",
    basePath: "views/monitoring/service-intelligence",
  },
  CRD: {
    name: "Cardinality",
    description: "Unified cardinality observability & dynamic filter/index tiering",
    basePath: "views/cardinality",
  },
  RUM: {
    name: "Real User Monitoring",
    description: "Browser sessions, page views, Core Web Vitals and JS errors",
    basePath: "views/rum",
  },
  DEP: {
    name: "Deployment Tracking",
    description: "Software deployments across pipelines, status and DORA signals",
    basePath: "views/operations/deployments",
  },
  ERR: {
    name: "Error Tracking",
    description: "Grouped exceptions (Issues), levels, states and affected services",
    basePath: "views/monitoring/error-tracking",
  },
};

// ─── Per-Module Graph Imports ────────────────────────────────────────────────────

import { HOM_GRAPHS } from "./graphs/graph-registry-home";
import { DSH_GRAPHS } from "./graphs/graph-registry-dashboards";
import { MET_GRAPHS } from "./graphs/graph-registry-metrics";
import { TRC_GRAPHS } from "./graphs/graph-registry-traces";
import { LOG_GRAPHS } from "./graphs/graph-registry-logs";
import { COR_GRAPHS } from "./graphs/graph-registry-correlations";
import { EXP_GRAPHS } from "./graphs/graph-registry-exemplars";
import { ALR_GRAPHS } from "./graphs/graph-registry-alerts";
import { RPT_GRAPHS } from "./graphs/graph-registry-reports";
import { UPT_GRAPHS } from "./graphs/graph-registry-uptime";
import { STP_GRAPHS } from "./graphs/graph-registry-status-page";
import { SVM_GRAPHS } from "./graphs/graph-registry-service-map";
import { NWM_GRAPHS } from "./graphs/graph-registry-network-map";
import { K8S_GRAPHS } from "./graphs/graph-registry-k8s";
import { INF_GRAPHS } from "./graphs/graph-registry-infra";
import { AGT_GRAPHS } from "./graphs/graph-registry-agent";
import { RET_GRAPHS } from "./graphs/graph-registry-retention";
import { SUB_GRAPHS } from "./graphs/graph-registry-subscription";
import { AUD_GRAPHS } from "./graphs/graph-registry-audit";
import { IAM_GRAPHS } from "./graphs/graph-registry-iam";
import { AID_GRAPHS, PRM_GRAPHS } from "./graphs/graph-registry-ai-intelligence";
import { CST_GRAPHS } from "./graphs/graph-registry-cost-optimization";
import { INV_GRAPHS } from "./graphs/graph-registry-dbm";
import { DBM_MARIADB_GRAPHS } from "./graphs/graph-registry-db-mariadb";
import { DBM_PERCONA_GRAPHS } from "./graphs/graph-registry-db-percona";
import { DBM_MYSQL_GRAPHS } from "./graphs/graph-registry-db-mysql";
import { DBM_POSTGRESQL_GRAPHS } from "./graphs/graph-registry-db-postgresql";
import { DBM_CLICKHOUSE_GRAPHS } from "./graphs/graph-registry-db-clickhouse";
import { DBM_AWS_DYNAMODB_GRAPHS } from "./graphs/graph-registry-db-aws-dynamodb";
import { DBM_AWS_RDS_AURORA_GRAPHS } from "./graphs/graph-registry-db-aws-rds-aurora";
import { DBM_AWS_RDS_MYSQL_GRAPHS } from "./graphs/graph-registry-db-aws-rds-mysql";
import { DBM_COCKROACHDB_GRAPHS } from "./graphs/graph-registry-db-cockroachdb";
import { DBM_MONGODB_ATLAS_GRAPHS } from "./graphs/graph-registry-db-mongodb-atlas";
import { DBM_MONGODB_COMMUNITY_GRAPHS } from "./graphs/graph-registry-db-mongodb-community";
import { DBM_MSSQL_GRAPHS } from "./graphs/graph-registry-db-mssql";
import { DBM_SQLITE3_GRAPHS } from "./graphs/graph-registry-db-sqlite3";
import { DBM_TIMESCALEDB_GRAPHS } from "./graphs/graph-registry-db-timescaledb";
import { QRY_GRAPHS, QAN_GRAPHS } from "./graphs/graph-registry-qan";
import { CAH_GRAPHS } from "./graphs/graph-registry-cah";
import { KFQ_GRAPHS } from "./graphs/graph-registry-kfq";
import { CFQ_GRAPHS } from "./graphs/graph-registry-cfq";
import { RBT_GRAPHS } from "./graphs/graph-registry-rbt";
import { MQT_GRAPHS } from "./graphs/graph-registry-mqt";
import { PBS_GRAPHS } from "./graphs/graph-registry-pbs";
import { NTC_GRAPHS } from "./graphs/graph-registry-ntc";
import { NTJ_GRAPHS } from "./graphs/graph-registry-ntj";
import { SIN_GRAPHS } from "./graphs/graph-registry-service-intelligence";
import { CRD_GRAPHS } from "./graphs/graph-registry-crd";
import { RUM_GRAPHS } from "./graphs/graph-registry-rum";
import { LLM_GRAPHS } from "./graphs/graph-registry-llm";
import { DEP_GRAPHS } from "./graphs/graph-registry-deployment";
import { ERR_GRAPHS } from "./graphs/graph-registry-error-tracking";

// Re-export per-module arrays for direct access
export {
  AID_GRAPHS,
  PRM_GRAPHS,
  CST_GRAPHS,
  HOM_GRAPHS,
  DSH_GRAPHS,
  MET_GRAPHS,
  TRC_GRAPHS,
  LOG_GRAPHS,
  COR_GRAPHS,
  EXP_GRAPHS,
  ALR_GRAPHS,
  RPT_GRAPHS,
  UPT_GRAPHS,
  STP_GRAPHS,
  SVM_GRAPHS,
  NWM_GRAPHS,
  K8S_GRAPHS,
  INF_GRAPHS,
  AGT_GRAPHS,
  RET_GRAPHS,
  SUB_GRAPHS,
  AUD_GRAPHS,
  IAM_GRAPHS,
  INV_GRAPHS,
  DBM_MARIADB_GRAPHS,
  DBM_PERCONA_GRAPHS,
  DBM_MYSQL_GRAPHS,
  DBM_POSTGRESQL_GRAPHS,
  DBM_CLICKHOUSE_GRAPHS,
  DBM_AWS_DYNAMODB_GRAPHS,
  DBM_AWS_RDS_AURORA_GRAPHS,
  DBM_AWS_RDS_MYSQL_GRAPHS,
  DBM_COCKROACHDB_GRAPHS,
  DBM_MONGODB_ATLAS_GRAPHS,
  DBM_MONGODB_COMMUNITY_GRAPHS,
  DBM_MSSQL_GRAPHS,
  DBM_SQLITE3_GRAPHS,
  DBM_TIMESCALEDB_GRAPHS,
  QRY_GRAPHS,
  QAN_GRAPHS,
  CAH_GRAPHS,
  KFQ_GRAPHS,
  CFQ_GRAPHS,
  RBT_GRAPHS,
  MQT_GRAPHS,
  PBS_GRAPHS,
  NTC_GRAPHS,
  NTJ_GRAPHS,
  SIN_GRAPHS,
  CRD_GRAPHS,
  RUM_GRAPHS,
  LLM_GRAPHS,
};

// ─── Aggregated Graph Registry ──────────────────────────────────────────────────

export const GRAPH_REGISTRY: GraphDefinition[] = [
  ...AID_GRAPHS,
  ...PRM_GRAPHS,
  ...CST_GRAPHS,
  ...HOM_GRAPHS,
  ...DSH_GRAPHS,
  ...MET_GRAPHS,
  ...TRC_GRAPHS,
  ...LOG_GRAPHS,
  ...COR_GRAPHS,
  ...EXP_GRAPHS,
  ...ALR_GRAPHS,
  ...RPT_GRAPHS,
  ...UPT_GRAPHS,
  ...STP_GRAPHS,
  ...SVM_GRAPHS,
  ...NWM_GRAPHS,
  ...K8S_GRAPHS,
  ...INF_GRAPHS,
  ...AGT_GRAPHS,
  ...RET_GRAPHS,
  ...SUB_GRAPHS,
  ...AUD_GRAPHS,
  ...IAM_GRAPHS,
  ...INV_GRAPHS,
  ...DBM_MARIADB_GRAPHS,
  ...DBM_PERCONA_GRAPHS,
  ...DBM_MYSQL_GRAPHS,
  ...DBM_POSTGRESQL_GRAPHS,
  ...DBM_CLICKHOUSE_GRAPHS,
  ...DBM_AWS_DYNAMODB_GRAPHS,
  ...DBM_AWS_RDS_AURORA_GRAPHS,
  ...DBM_AWS_RDS_MYSQL_GRAPHS,
  ...DBM_COCKROACHDB_GRAPHS,
  ...DBM_MONGODB_ATLAS_GRAPHS,
  ...DBM_MONGODB_COMMUNITY_GRAPHS,
  ...DBM_MSSQL_GRAPHS,
  ...DBM_SQLITE3_GRAPHS,
  ...DBM_TIMESCALEDB_GRAPHS,
  ...QRY_GRAPHS,
  ...QAN_GRAPHS,
  ...CAH_GRAPHS,
  ...KFQ_GRAPHS,
  ...CFQ_GRAPHS,
  ...RBT_GRAPHS,
  ...MQT_GRAPHS,
  ...PBS_GRAPHS,
  ...NTC_GRAPHS,
  ...NTJ_GRAPHS,
  ...SIN_GRAPHS,
  ...CRD_GRAPHS,
  ...RUM_GRAPHS,
  ...DEP_GRAPHS,
  ...ERR_GRAPHS,
  ...LLM_GRAPHS,
];

// ─── Helper Functions ───────────────────────────────────────────────────────────

/**
 * Get a graph definition by its unique graphId
 */
export function getGraphById(graphId: string): GraphDefinition | undefined {
  return GRAPH_REGISTRY.find((g) => g.graphId === graphId);
}

/**
 * Get all graphs for a specific module
 */
export function getGraphsByModule(module: ModuleCode): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.module === module);
}

/**
 * Get all graphs of a specific chart type
 */
export function getGraphsByChartType(chartType: ChartType): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.chartType === chartType);
}

/**
 * Get all graphs of a specific signal type
 */
export function getGraphsBySignalType(
  signalType: SignalType,
): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.signalType === signalType);
}

/**
 * Get all stat panel graphs
 */
export function getStatPanels(): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.chartType === "stat");
}

/**
 * Get all charts (non-stat visualizations)
 */
export function getCharts(): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.chartType !== "stat");
}

/**
 * Get all toggleable graphs (line/area/bar switch)
 */
export function getToggleableGraphs(): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.toggleable);
}

/**
 * Get graphs that have default queries
 */
export function getQueryableGraphs(): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.defaultQueries.length > 0);
}

/**
 * Get module-level statistics
 */
export function getModuleStats(): Record<
  ModuleCode,
  {
    total: number;
    stats: number;
    charts: number;
    topology: number;
    custom: number;
  }
> {
  const result = {} as Record<
    ModuleCode,
    {
      total: number;
      stats: number;
      charts: number;
      topology: number;
      custom: number;
    }
  >;

  for (const code of Object.keys(MODULE_METADATA) as ModuleCode[]) {
    const graphs = getGraphsByModule(code);
    result[code] = {
      total: graphs.length,
      stats: graphs.filter((g) => g.chartType === "stat").length,
      charts: graphs.filter((g) =>
        [
          "timeseries",
          "bar",
          "gauge",
          "heatmap",
          "scatter",
          "dynamic",
        ].includes(g.chartType),
      ).length,
      topology: graphs.filter((g) => g.chartType === "topology").length,
      custom: graphs.filter((g) =>
        [
          "waterfall",
          "flamegraph",
          "sparkline",
          "progress",
          "mini-bars",
        ].includes(g.chartType),
      ).length,
    };
  }

  return result;
}

/**
 * Total graph count
 */
export const TOTAL_GRAPHS = GRAPH_REGISTRY.length;
