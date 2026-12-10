/**
 * Context Type Registry (domain layer — no framework dependencies)
 *
 * Single source of truth for every AI-chat context the platform understands.
 * The `ContextType` union, the ContextCollector dispatch map, the PromptBuilder
 * system-prompt map, and the presentation-layer `@IsEnum` whitelists all derive
 * from this array so they cannot drift out of sync.
 *
 * To add / remove a context, edit THIS array — the union and the DTO whitelists
 * update automatically, and tsc's exhaustive `Record<ContextType, …>` checks in
 * ContextCollector / PromptBuilder will flag any missing collector or prompt.
 */
export const CONTEXT_TYPES = [
  // Core telemetry
  "metrics",
  "logs",
  "traces",
  "exemplars",
  "correlations",
  // Alerting & monitoring
  "alerts",
  "alert-rules",
  "kubernetes-overview",
  "kubernetes-clusters",
  "kubernetes-namespaces",
  "kubernetes-nodes",
  "kubernetes-pods",
  "kubernetes-deployments",
  "kubernetes-pv",
  "kubernetes-api-server",
  "kubernetes-coredns",
  "agents",
  "uptime",
  "status-page",
  // Infrastructure
  "infra-overview",
  "infra-cpu",
  "infra-memory",
  "infra-storage",
  "infra-network",
  // Topology
  "service-map",
  "service-map-applications",
  "service-map-http",
  // Service Intelligence (SIN) — cross-pillar correlation for a service
  "service-intelligence",
  "network-map",
  // Dashboard & reports
  "dashboard",
  "reports",
  // Platform management
  "iam",
  "iam-users",
  "iam-roles",
  "iam-permissions",
  "iam-matrix",
  "iam-assignments",
  "tenancy",
  "tenancy-regions",
  "tenancy-organizations",
  "tenancy-workspaces",
  "tenancy-tenants",
  "audit",
  "retention",
  "subscription",
  "api-keys",
  "notifications",
  "data-masking",
  // System settings
  "system-setup",
  "system-channels",
  "ai-assistant",
  // Account
  "account-profile",
  "account-security",
  "account-sessions",
  "account-notifications",
  "account-preferences",
  "account-organization",
  // AI Intelligence
  "anomaly-detection",
  "corrective-maintenance",
  "cost-optimization",
  "predictive-maintenance",
  // DB Monitoring
  "db-monitoring-inventory",
  // Cache Monitoring
  "cache-monitoring-inventory",
  // Queue Monitoring
  "queueing-monitoring-inventory",
  "db-monitoring-clickhouse",
  "db-monitoring-mariadb",
  "db-monitoring-mysql",
  "db-monitoring-percona",
  "db-monitoring-sqlite3",
  "db-monitoring-timescaledb",
  "db-monitoring-aurora",
  "db-monitoring-mssql",
  "db-monitoring-postgresql",
  "db-monitoring-mongodb-community",
  "db-monitoring-mongodb-atlas",
  "db-monitoring-aws-rds-mysql",
  "db-monitoring-aws-rds-aurora",
  "db-monitoring-aws-dynamodb",
  "db-monitoring-cockroachdb",
  "db-monitoring-qan",
  // Network Monitoring Inventory
  "net-inventory",
  // Kubernetes extended sub-views
  "kubernetes-hpa-vpa",
  "kubernetes-events",
  "kubernetes-services",
  "kubernetes-endpoints",
  "kubernetes-ingress",
  "kubernetes-topology",
  "kubernetes-resource-topology",
  "kubernetes-service-traffic-map",
  "kubernetes-traffic",
  "kubernetes-network-policy",
  "kubernetes-helm-releases",
  // APM extended + Infra Host Map + AI Agents
  "service-dependency-graph",
  "traces-red-monitor",
  "traces-waterfall",
  "traces-flame",
  "traces-logs",
  "traces-alerts",
  "infra-host-map",
  "ai-agents",
  // Operations / IRM
  "alert-rule-templates",
  "incidents",
  "operations-events",
  "rca-reports",
  "postmortems",
  // Network domain
  "network-overview",
  "network-infrastructure",
  "network-devices",
  "network-discovery",
  "network-sla",
  "network-snmp-traps",
  "network-firewall",
  "network-firewall-threats",
  "network-firewall-rules",
  "network-traffic",
  "network-topology",
  // OT Industrial
  "ot-industrial",
  "ot-devices",
  "ot-assets",
  "ot-tags",
  "ot-alarms",
  "ot-purdue",
  // Cache Monitoring — per-engine (reuse cache fleet inventory collector)
  "cache-monitoring-redis",
  "cache-monitoring-memcache",
  "cache-monitoring-valkey",
  // Queueing Monitoring — per-engine (reuse queue fleet inventory collector)
  "queueing-monitoring-kafka",
  "queueing-monitoring-confluent-kafka",
  "queueing-monitoring-rabbitmq",
  // NATS messaging — part of the queue fleet inventory
  "messaging-monitoring-nats-core",
  "messaging-monitoring-nats-jetstream",
  // AI Observability (LLM & agent telemetry)
  "ai-obs-traces",
  "ai-obs-metrics",
  "ai-obs-flame",
  "ai-obs-playground",
  "ai-obs-datasets",
  "ai-obs-evaluations",
  "ai-obs-monitors",
  "ai-obs-agents",
  // Cardinality observability & dynamic tiering
  "cardinality",
  // Real User Monitoring (RUM)
  "rum-overview",
  "rum-sessions",
  "rum-performance",
  "rum-errors",
  "rum-resources",
  // Operations — Deployment Tracking & Error Tracking
  "deployment-tracking",
  "error-tracking",
] as const;

export type ContextType = (typeof CONTEXT_TYPES)[number];
