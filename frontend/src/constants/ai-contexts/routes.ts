/**
 * Route path → ContextType mapping.
 *
 * ORDER-SENSITIVE: exact matches win, then the FIRST prefix match wins, so more
 * specific paths MUST come before their general prefixes. Moved verbatim from
 * the old `useLLMContext.ts` — do not reorder without preserving prefix rules.
 */
import type { ContextType } from "./index";

export const ROUTE_CONTEXT_MAP: Record<string, ContextType> = {
  // ── Signals › AI Observability (specific BEFORE the /signals/ai-obs/traces prefix) ──
  "/signals/ai-obs/traces/flame": "ai-obs-flame",
  "/signals/ai-obs/traces": "ai-obs-traces",
  "/signals/ai-obs/metrics": "ai-obs-metrics",
  "/signals/ai-obs/playground": "ai-obs-playground",
  "/signals/ai-obs/datasets": "ai-obs-datasets",
  "/signals/ai-obs/evaluations": "ai-obs-evaluations",
  "/signals/ai-obs/monitors": "ai-obs-monitors",
  "/signals/ai-obs/agents": "ai-obs-agents",
  // ── Signals › Cardinality ──
  "/signals/cardinality": "cardinality",
  // ── Signals › RUM (specific BEFORE the /signals/rum overview prefix) ──
  "/signals/rum/sessions": "rum-sessions",
  "/signals/rum/performance": "rum-performance",
  "/signals/rum/errors": "rum-errors",
  "/signals/rum/resources": "rum-resources",
  "/signals/rum": "rum-overview",
  // ── Signals › Kubernetes extended sub-views (current /signals paths) ──
  "/signals/kubernetes/hpa-vpa": "kubernetes-hpa-vpa",
  "/signals/kubernetes/cluster-events": "kubernetes-events",
  "/signals/kubernetes/services": "kubernetes-services",
  "/signals/kubernetes/endpoints": "kubernetes-endpoints",
  "/signals/kubernetes/ingress": "kubernetes-ingress",
  "/signals/kubernetes/resource-topology": "kubernetes-resource-topology",
  "/signals/kubernetes/service-traffic-map": "kubernetes-service-traffic-map",
  "/signals/kubernetes/topology": "kubernetes-topology",
  "/signals/kubernetes/traffic": "kubernetes-traffic",
  "/signals/kubernetes/network-policy": "kubernetes-network-policy",
  "/signals/kubernetes/helm-releases": "kubernetes-helm-releases",
  // ── Signals › Kubernetes base pages (nav moved to /signals/kubernetes/*) ──
  "/signals/kubernetes/clusters": "kubernetes-clusters",
  "/signals/kubernetes/overview": "kubernetes-overview",
  "/signals/kubernetes/namespace": "kubernetes-namespaces",
  "/signals/kubernetes/nodes": "kubernetes-nodes",
  "/signals/kubernetes/pods": "kubernetes-pods",
  "/signals/kubernetes/deployment": "kubernetes-deployments",
  "/signals/kubernetes/pv": "kubernetes-pv",
  "/signals/kubernetes/api-server": "kubernetes-api-server",
  "/signals/kubernetes/coredns": "kubernetes-coredns",
  // ── Signals › Infra / APM extended ──
  "/signals/infra/host-map": "infra-host-map",
  // ── Signals › APM (current /signals/apm paths; specific BEFORE general) ──
  "/signals/apm/service-map/dependency-graph": "service-dependency-graph",
  "/signals/apm/service-map": "service-map",
  "/signals/apm/service-intelligence": "service-intelligence",
  "/signals/apm/traces/monitor": "traces-red-monitor",
  "/signals/apm/traces/waterfall": "traces-waterfall",
  "/signals/apm/traces/flame": "traces-flame",
  "/signals/apm/traces/logs": "traces-logs",
  "/signals/apm/traces/alerts": "traces-alerts",
  "/signals/apm/traces": "traces",
  "/signals/apm/exemplars": "exemplars",
  "/signals/apm/correlations": "correlations",
  // ── Service Intelligence (SIN) — planned cross-pillar correlation page ──
  "/monitoring/service-intelligence": "service-intelligence",
  "/ai/ai-agents": "ai-agents",
  // ── Operations / IRM ──
  "/operations/alerts/rule-templates": "alert-rule-templates",
  "/operations/incidents": "incidents",
  "/operations/events": "operations-events",
  "/operations/rcas": "rca-reports",
  "/operations/postmortems": "postmortems",
  "/operations/deployments": "deployment-tracking",
  "/operations/error-tracking": "error-tracking",
  // ── Network domain (specific before general) ──
  "/network/overview": "network-overview",
  "/network/inventory": "net-inventory",
  "/network/infrastructure": "network-infrastructure",
  "/network/topology": "network-topology",
  "/network/devices": "network-devices",
  "/network/discovery": "network-discovery",
  "/network/sla": "network-sla",
  "/network/traps": "network-snmp-traps",
  "/network/firewall/threats": "network-firewall-threats",
  "/network/firewall/rules": "network-firewall-rules",
  "/network/firewall": "network-firewall",
  "/network/traffic": "network-traffic",
  // ── OT Industrial (specific before general /network/ot) ──
  "/network/ot/assets": "ot-assets",
  "/network/ot/tags": "ot-tags",
  "/network/ot/alarms": "ot-alarms",
  "/network/ot/purdue": "ot-purdue",
  "/network/ot/devices": "ot-devices",
  "/network/ot": "ot-industrial",

  // Telemetry pages
  "/metrics": "metrics",
  "/logs": "logs",
  "/traces": "traces",
  "/exemplars": "exemplars",
  "/correlations": "correlations",

  // Monitoring pages
  "/alerts/rules": "alert-rules",
  "/alerts": "alerts",
  "/monitoring/agent": "agents",
  "/monitoring/overview": "infra-overview",
  "/monitoring/infra/cpu": "infra-cpu",
  "/monitoring/infra/ram": "infra-memory",
  "/monitoring/infra/storage": "infra-storage",
  "/monitoring/infra/network": "infra-network",
  "/monitoring/infra": "infra-cpu",
  "/monitoring/service-map": "service-map",
  "/monitoring/network-map": "network-map",
  "/monitoring/uptime": "uptime",
  "/monitoring/status-page": "status-page",

  // Kubernetes pages
  "/kubernetes/overview": "kubernetes-overview",
  "/kubernetes/clusters": "kubernetes-clusters",
  "/kubernetes/namespace": "kubernetes-namespaces",
  "/kubernetes/nodes": "kubernetes-nodes",
  "/kubernetes/pods": "kubernetes-pods",
  "/kubernetes/deployment": "kubernetes-deployments",
  "/kubernetes/pv": "kubernetes-pv",
  "/kubernetes/api-server": "kubernetes-api-server",
  "/kubernetes/coredns": "kubernetes-coredns",
  "/kubernetes": "kubernetes-overview",

  // Dashboard / Home
  "/dashboards": "dashboard",
  "/home": "dashboard",

  // Reports pages
  "/reports": "reports",

  // IAM sub-feature pages (specific BEFORE general prefix)
  "/iam/users": "iam-users",
  "/iam/roles": "iam-roles",
  "/iam/permissions": "iam-permissions",
  "/iam/matrix": "iam-matrix",
  "/iam/assignments": "iam-assignments",
  "/iam/overview": "iam",
  "/iam": "iam",

  // Tenancy sub-feature pages (specific BEFORE general prefix)
  "/tenancy/regions": "tenancy-regions",
  "/tenancy/organizations": "tenancy-organizations",
  "/tenancy/workspaces": "tenancy-workspaces",
  "/tenancy/tenants": "tenancy-tenants",
  "/tenancy": "tenancy",

  // Audit Logs
  "/audit": "audit",

  // System pages (specific BEFORE general /settings prefix)
  "/settings/retention": "retention",
  "/settings/subscription": "subscription",
  "/settings/api-keys": "api-keys",
  "/settings/notifications": "notifications",
  "/settings/notification-channels": "system-channels",
  "/ai/ai-assistant": "ai-assistant",
  "/settings/data-masking": "data-masking",
  "/settings/iam/users": "iam-users",
  "/settings": "system-setup",

  // Account sub-feature pages (specific BEFORE general prefix)
  "/account/profile": "account-profile",
  "/account/security": "account-security",
  "/account/sessions": "account-sessions",
  "/account/active-sessions": "account-sessions",
  "/account/devices": "account-sessions",
  "/account/notifications": "account-notifications",
  "/account/preferences": "account-preferences",
  "/account/organization": "account-organization",
  "/account": "account-profile",

  // AI pages (under /ai/)
  "/ai/corrective": "corrective-maintenance",
  "/ai/anomaly-detection": "anomaly-detection",
  "/ai/predictive": "predictive-maintenance",
  "/ai/predictive/models": "predictive-maintenance",
  "/ai/cost-optimization": "cost-optimization",
  "/ai": "anomaly-detection",

  // DB Monitoring Inventory pages
  "/db-monitoring/inventory/add": "db-monitoring-inventory",
  "/db-monitoring/inventory/fleet": "db-monitoring-inventory",
  "/db-monitoring/inventory": "db-monitoring-inventory",
  "/db-monitoring/clickhouse": "db-monitoring-clickhouse",
  "/db-monitoring/clickhouse/instances": "db-monitoring-clickhouse",
  "/db-monitoring/mariadb": "db-monitoring-mariadb",
  "/db-monitoring/mariadb/instances": "db-monitoring-mariadb",
  // DB Monitoring MySQL pages
  "/db-monitoring/mysql/instances": "db-monitoring-mysql",
  "/db-monitoring/mysql": "db-monitoring-mysql",
  "/db-monitoring/percona": "db-monitoring-percona",
  "/db-monitoring/percona/instances": "db-monitoring-percona",
  "/db-monitoring/sqlite3": "db-monitoring-sqlite3",
  "/db-monitoring/sqlite3/instances": "db-monitoring-sqlite3",
  "/db-monitoring/timescaledb": "db-monitoring-timescaledb",
  "/db-monitoring/timescaledb/instances": "db-monitoring-timescaledb",
  // DB Monitoring Aurora pages
  "/db-monitoring/aws-rds-aurora": "db-monitoring-aurora",
  "/db-monitoring/aws-rds-aurora/instances": "db-monitoring-aurora",
  "/db-monitoring/mssql": "db-monitoring-mssql",
  "/db-monitoring/mssql/instances": "db-monitoring-mssql",
  "/db-monitoring/postgresql": "db-monitoring-postgresql",
  "/db-monitoring/mongodb-community": "db-monitoring-mongodb-community",
  "/db-monitoring/mongodb-community/instances": "db-monitoring-mongodb-community",
  "/db-monitoring/mongodb-atlas": "db-monitoring-mongodb-atlas",
  "/db-monitoring/mongodb-atlas/instances": "db-monitoring-mongodb-atlas",
  "/db-monitoring/aws-rds-mysql": "db-monitoring-aws-rds-mysql",
  "/db-monitoring/aws-rds-mysql/instances": "db-monitoring-aws-rds-mysql",
  // AWS RDS PostgreSQL has no dedicated context — tag it as PostgreSQL monitoring.
  "/db-monitoring/aws-rds-postgresql": "db-monitoring-postgresql",
  "/db-monitoring/aws-rds-postgresql/instances": "db-monitoring-postgresql",
  "/db-monitoring/aws-dynamodb": "db-monitoring-aws-dynamodb",
  "/db-monitoring/aws-dynamodb/instances": "db-monitoring-aws-dynamodb",
  "/db-monitoring/cockroachdb": "db-monitoring-cockroachdb",
  "/db-monitoring/cockroachdb/instances": "db-monitoring-cockroachdb",
  "/db-monitoring/query-analytics": "db-monitoring-qan",

  // Cache Monitoring pages
  "/cache-monitoring/inventory": "cache-monitoring-inventory",
  "/cache-monitoring/redis": "cache-monitoring-redis",
  "/cache-monitoring/memcache": "cache-monitoring-memcache",
  "/cache-monitoring/valkey": "cache-monitoring-valkey",

  // Queueing Monitoring pages
  "/queueing-monitoring/inventory": "queueing-monitoring-inventory",
  "/queueing-monitoring/kafka": "queueing-monitoring-kafka",
  "/queueing-monitoring/confluent-kafka": "queueing-monitoring-confluent-kafka",
  "/queueing-monitoring/rabbitmq": "queueing-monitoring-rabbitmq",
  "/queueing-monitoring/nats-core": "messaging-monitoring-nats-core",
  "/queueing-monitoring/nats-jetstream": "messaging-monitoring-nats-jetstream",
};

/**
 * Resolve a route path to its ContextType, or `undefined` when the path maps
 * to no real context. Exact matches win over prefix matches.
 */
export function resolveContextFromPath(path: string): ContextType | undefined {
  // Check exact matches first
  if (ROUTE_CONTEXT_MAP[path]) {
    return ROUTE_CONTEXT_MAP[path];
  }

  // Check prefix matches
  for (const [prefix, context] of Object.entries(ROUTE_CONTEXT_MAP)) {
    if (path.startsWith(prefix)) {
      return context;
    }
  }

  return undefined;
}
