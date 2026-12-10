// =============================================================================
// Navigation Manifest — 8-domain capability IA.
// Routes use TFO-v2.x paths. Unimplemented features point to /coming-soon/<slug>.
// =============================================================================

export type NavDomainId =
  | "ai"
  | "visualization"
  | "signals"
  | "network"
  | "data"
  | "synthetic"
  | "operations"
  | "platform";

export interface NavChildItem {
  label: string;
  icon: string;
  to: string;
  colored?: boolean;
  badge?: string;
  /** Subscription feature code required to see this item (e.g. "incident_response"). */
  entitlement?: string;
}

export interface NavChildDivider {
  divider: true;
}

export type NavChild = NavChildItem | NavChildDivider;

export interface NavProduct {
  id: string;
  label: string;
  icon: string;
  to: string;
  badge?: "new" | "beta";
  colored?: boolean;
  children?: NavChild[];
  /** Subscription feature code required to see this product (e.g. "incident_response"). */
  entitlement?: string;
}

export interface NavDomain {
  id: NavDomainId;
  label: string;
  icon: string;
  products: NavProduct[];
}

export const NAV: NavDomain[] = [
  // ── 1. AI ──────────────────────────────────────────────────────────────────
  {
    id: "ai",
    label: "AI",
    icon: "carbon:machine-learning-model",
    products: [
      {
        id: "ask-tfo",
        label: "Ask TFO-Assistant",
        icon: "carbon:chat",
        to: "/ai/ai-assistant",
      },
      {
        id: "ai-agents",
        label: "AI Agents",
        icon: "carbon:bot",
        to: "/ai/ai-agents",
      },
      {
        id: "ai-observability",
        label: "AI Observ",
        icon: "carbon:machine-learning-model",
        to: "/signals/ai-obs/traces",
        badge: "new",
        children: [
          {
            label: "Traces",
            icon: "carbon:flow",
            to: "/signals/ai-obs/traces",
          },
          {
            label: "Metrics",
            icon: "carbon:chart-multitype",
            to: "/signals/ai-obs/metrics",
          },
          {
            // Single surface: Flame Graph + Stack Profiler + Related Logs + Traces.
            label: "Flame Graph",
            icon: "carbon:chart-stacked",
            to: "/signals/ai-obs/traces/flame",
          },
          { divider: true },
          {
            label: "Playground",
            icon: "carbon:compare",
            to: "/signals/ai-obs/playground",
          },
          {
            label: "Datasets",
            icon: "carbon:data-table",
            to: "/signals/ai-obs/datasets",
          },
          {
            label: "Evaluations",
            icon: "carbon:rule-test",
            to: "/signals/ai-obs/evaluations",
          },
          { divider: true },
          {
            label: "AI Monitors",
            icon: "carbon:warning-hex",
            to: "/signals/ai-obs/monitors",
          },
          {
            label: "Agent Registry",
            icon: "carbon:bot",
            to: "/signals/ai-obs/agents",
          },
        ],
      },
      // {
      //   id: 'watchdog',
      //   label: 'Watchdog',
      //   icon: 'carbon:warning-alt',
      //   to: '/ai/ai-watchdog/anomaly-detection',
      //   children: [
      //     { label: 'Anomaly Detection',     icon: 'carbon:warning-alt',             to: '/ai/ai-watchdog/anomaly-detection' },
      //     { label: 'Signals',                icon: 'carbon:warning-alt',            to: '/coming-soon/watchdog-signals' },
      //     { label: 'Corrective AI',          icon: 'carbon:bot',                    to: '/ai/ai-watchdog/corrective' },
      //     { label: 'Predictive Maintenance', icon: 'carbon:machine-learning-model', to: '/ai/ai-watchdog/predictive' },
      //     { label: 'Cost Anomaly',           icon: 'carbon:finance',                to: '/operations/cloud-cost' },
      //   ],
      // },
    ],
  },

  // ── 2. Visualization ───────────────────────────────────────────────────────
  {
    id: "visualization",
    label: "Visualization",
    icon: "carbon:grid",
    products: [
      {
        id: "dashboards",
        label: "Dashboards",
        icon: "carbon:dashboard",
        to: "/visualize/dashboard",
        children: [
          {
            label: "Dashboard Overview",
            icon: "carbon:grid",
            to: "/visualize/dashboard",
          },
          // { label: 'Customize',          icon: 'carbon:edit',    to: '/coming-soon/dashboard-customize' },
          // { label: 'Screenboard',        icon: 'carbon:grid',    to: '/coming-soon/screenboard' },
          // { label: 'Variables',          icon: 'carbon:filter',  to: '/coming-soon/dashboard-variables' },
        ],
      },
      // {
      //   id: 'monitors',
      //   label: 'Monitors',
      //   icon: 'carbon:alarm-add',
      //   to: '/coming-soon/monitors',
      //   children: [
      //     { label: 'Monitor Lists', icon: 'carbon:alarm-add', to: '/coming-soon/monitor-lists' },
      //     { label: 'SLOs',          icon: 'carbon:target',    to: '/coming-soon/slos' },
      //     { label: 'Downtime',      icon: 'carbon:time',      to: '/coming-soon/downtime' },
      //   ],
      // },
      // {
      //   id: 'notebook',
      //   label: 'Notebook',
      //   icon: 'carbon:document',
      //   to: '/coming-soon/notebook',
      // },
    ],
  },

  // ── 3. Signals ─────────────────────────────────────────────────────────────
  {
    id: "signals",
    label: "Signals",
    icon: "carbon:analytics",
    products: [
      // 3.0 Cardinality Explorer
      {
        id: "cardinality",
        label: "Cardinality",
        icon: "carbon:chart-histogram",
        to: "/signals/cardinality",
        badge: "new",
      },
      // 3.1 APM
      {
        id: "apm",
        label: "APM",
        icon: "carbon:application",
        to: "/signals/apm/traces",
        children: [
          { label: "Traces", icon: "carbon:rule", to: "/signals/apm/traces" },
          {
            label: "Waterfall Graph",
            icon: "carbon:waterfall",
            to: "/signals/apm/traces/waterfall",
          },
          {
            label: "Flame Graph",
            icon: "carbon:chart-line",
            to: "/signals/apm/traces/flame",
          },
          {
            label: "Related Logs",
            icon: "carbon:document",
            to: "/signals/apm/traces/logs",
          },
          {
            label: "RED Monitor",
            icon: "carbon:target",
            to: "/signals/apm/traces/monitor",
          },
          { divider: true },
          {
            label: "Traces Alerts",
            icon: "carbon:notification",
            to: "/signals/apm/traces/alerts",
          },
          { divider: true },
          {
            label: "Exemplars",
            icon: "carbon:dot-mark",
            to: "/signals/apm/exemplars",
          },
          {
            label: "Correlations",
            icon: "carbon:link",
            to: "/signals/apm/correlations",
          },
          { divider: true },
          // { label: 'Service Catalog',  icon: 'carbon:catalog',    to: '/coming-soon/service-catalog' },
          {
            label: "Service Map",
            icon: "carbon:flow-connection",
            to: "/signals/apm/service-map",
          },
          {
            label: "Service Intelligence",
            icon: "carbon:intent-request-active",
            to: "/signals/apm/service-intelligence",
            badge: "new",
          },
          {
            label: "Dependency Graph",
            icon: "carbon:network-3",
            to: "/signals/apm/service-map/dependency-graph",
          },
        ],
      },

      // 3.2 Logs
      {
        id: "logs",
        label: "Logs",
        icon: "carbon:document",
        to: "/signals/logs",
        children: [
          {
            label: "Logs Discover",
            icon: "carbon:search",
            to: "/signals/logs?tab=discover",
          },
          {
            label: "Logs Pattern",
            icon: "carbon:analytics",
            to: "/signals/logs?tab=patterns",
          },
          { divider: true },
          {
            label: "Logs Stream",
            icon: "carbon:list",
            to: "/signals/logs?tab=stream",
          },
          {
            label: "Logs Analytics",
            icon: "carbon:chart-bar",
            to: "/signals/logs?tab=analytics",
          },
          { divider: true },
          {
            label: "Logs Alerts",
            icon: "carbon:notification",
            to: "/signals/logs?tab=alerts",
          },
          // { divider: true },
          // { label: 'Saved Views',         icon: 'carbon:grid',          to: '/coming-soon/logs-saved-views' },
          // { label: 'Generated Metrics',   icon: 'carbon:dot-mark',      to: '/coming-soon/logs-generated-metrics' },
        ],
      },

      // 3.3 Metrics
      {
        id: "metrics",
        label: "Metrics",
        icon: "carbon:analytics",
        to: "/signals/metrics",
        children: [
          {
            label: "Metric Explorer",
            icon: "carbon:query",
            to: "/signals/metrics",
          },
          // { label: 'Events',          icon: 'carbon:list',  to: '/coming-soon/metric-events' },
        ],
      },

      // 3.4 Infrastructure
      {
        id: "infrastructure",
        label: "Infrastructure",
        icon: "carbon:cloud-services",
        to: "/signals/infra/overview",
        children: [
          {
            label: "Infra Overview",
            icon: "carbon:cloud-services",
            to: "/signals/infra/overview",
          },
          {
            label: "Host Map",
            icon: "carbon:hexagon-outline",
            to: "/signals/infra/host-map",
            badge: "new",
          },
          // { label: 'Process',     icon: 'carbon:cpu',           to: '/coming-soon/process' },
          { divider: true },
          { label: "VM CPU", icon: "carbon:cpu", to: "/signals/infra/cpu" },
          {
            label: "VM Memory",
            icon: "carbon:memory-server",
            to: "/signals/infra/ram",
          },
          {
            label: "VM Storage",
            icon: "carbon:layer",
            to: "/signals/infra/storage",
          },
          {
            label: "VM Network",
            icon: "carbon:network-3",
            to: "/signals/infra/network",
          },
        ],
      },

      // 3.5 Agent
      {
        id: "agent",
        label: "Agent",
        icon: "carbon:connector",
        to: "/signals/agent",
        children: [
          {
            label: "Agent Monitoring",
            icon: "carbon:connector",
            to: "/signals/agent",
          },
          // { label: 'Agent Synchronize',  icon: 'carbon:rotate-clockwise', to: '/coming-soon/agent-synchronize' },
        ],
      },

      // 3.6 Kubernetes
      {
        id: "kubernetes",
        label: "Kubernetes",
        icon: "carbon:cloud-services",
        to: "/signals/kubernetes/clusters",
        children: [
          {
            label: "Cluster Inventory",
            icon: "carbon:cloud-services",
            to: "/signals/kubernetes/clusters",
          },
          { divider: true },
          {
            label: "Kubernetes Overview",
            icon: "carbon:logo-kubernetes",
            to: "/signals/kubernetes/overview",
          },
          {
            label: "Namespace",
            icon: "carbon:cube",
            to: "/signals/kubernetes/namespace",
          },
          {
            label: "Nodes",
            icon: "carbon:node",
            to: "/signals/kubernetes/nodes",
          },
          {
            label: "Pods",
            icon: "carbon:cube-view",
            to: "/signals/kubernetes/pods",
          },
          {
            label: "HPA / VPA",
            icon: "carbon:meter",
            to: "/signals/kubernetes/hpa-vpa",
          },
          {
            label: "Deployments",
            icon: "carbon:layer",
            to: "/signals/kubernetes/deployment",
          },
          {
            label: "PV / PVC",
            icon: "carbon:data-base",
            to: "/signals/kubernetes/pv",
          },
          {
            label: "Events",
            icon: "carbon:list",
            to: "/signals/kubernetes/cluster-events",
          },
          {
            label: "Services",
            icon: "carbon:plug",
            to: "/signals/kubernetes/services",
          },
          {
            label: "Endpoints",
            icon: "carbon:node",
            to: "/signals/kubernetes/endpoints",
          },
          {
            label: "Ingress",
            icon: "carbon:connector",
            to: "/signals/kubernetes/ingress",
          },
          { divider: true },
          {
            label: "API Server",
            icon: "carbon:api",
            to: "/signals/kubernetes/api-server",
          },
          {
            label: "Core DNS",
            icon: "carbon:earth",
            to: "/signals/kubernetes/coredns",
          },
          { divider: true },
          {
            label: "Topology Explorer",
            icon: "carbon:network-4",
            to: "/signals/kubernetes/topology",
          },
          {
            label: "Resource Topology",
            icon: "carbon:node",
            to: "/signals/kubernetes/resource-topology",
          },
          { divider: true },
          {
            label: "Service Traffic Map",
            icon: "carbon:network-3",
            to: "/signals/kubernetes/service-traffic-map",
          },
          {
            label: "Traffic Analysis",
            icon: "carbon:flow",
            to: "/signals/kubernetes/traffic",
          },
          { divider: true },
          {
            label: "Network Policy",
            icon: "carbon:locked",
            to: "/signals/kubernetes/network-policy",
          },
          {
            label: "Helm Releases",
            icon: "carbon:cube",
            to: "/signals/kubernetes/helm-releases",
          },
        ],
      },

      // 3.7 UX Monitoring
      // {
      //   id: 'ux-monitoring',
      //   label: 'UX Monitoring',
      //   icon: 'carbon:screen',
      //   to: '/coming-soon/ux-monitoring',
      //   badge: 'new',
      // },

      // 3.8 Cache
      {
        id: "cache",
        label: "Cache",
        icon: "carbon:cache",
        to: "/signals/cache/inventory",
        colored: true,
        children: [
          {
            label: "Cache Inventory",
            icon: "carbon:cache",
            to: "/signals/cache/inventory",
            colored: true,
          },
          { divider: true },
          {
            label: "Redis",
            icon: "carbon:cache",
            to: "/signals/cache/redis",
            colored: true,
          },
          {
            label: "Valkey",
            icon: "carbon:cache",
            to: "/signals/cache/valkey",
            colored: true,
          },
          // { label: 'Memcache', icon: 'carbon:cache', to: '/signals/cache/memcache', colored: true },
        ],
      },

      // 3.9 Queue
      {
        id: "queue",
        label: "Queue",
        icon: "carbon:queue",
        to: "/signals/queue/inventory",
        colored: true,
        children: [
          {
            label: "Queue Inventory",
            icon: "carbon:queue",
            to: "/signals/queue/inventory",
            colored: true,
          },
          { divider: true },
          // { label: 'Kafka',            icon: 'carbon:queue', to: '/signals/queue/kafka',           colored: true },
          // { label: 'Confluent Kafka',  icon: 'carbon:queue', to: '/signals/queue/confluent-kafka', colored: true },
          // { label: 'RabbitMQ',         icon: 'carbon:queue', to: '/signals/queue/rabbitmq',        colored: true },
          // { label: 'MQTT',             icon: 'carbon:queue', to: '/signals/queue/mqtt',            colored: true },
          {
            label: "NATS Core",
            icon: "carbon:queue",
            to: "/signals/queue/nats-core",
            colored: true,
          },
          {
            label: "NATS JetStream",
            icon: "carbon:queue",
            to: "/signals/queue/nats-jetstream",
            colored: true,
          },
          // { label: 'Pub / Sub',        icon: 'carbon:queue', to: '/signals/queue/pub-sub',         colored: true },
        ],
      },
    ],
  },

  // ── 4. Network ─────────────────────────────────────────────────────────────
  {
    id: "network",
    label: "Network",
    icon: "carbon:network-3",
    products: [
      {
        id: "network-overview",
        label: "Network Overview",
        icon: "carbon:network-3",
        to: "/network/overview",
      },
      {
        id: "network-inventory",
        label: "Network Inventory",
        icon: "carbon:inventory-management",
        to: "/network/inventory",
        children: [
          {
            label: "All Devices",
            icon: "carbon:list",
            to: "/network/inventory",
          },
          {
            label: "Fleet Overview",
            icon: "carbon:dashboard",
            to: "/network/inventory/fleet",
          },
          { divider: true },
          {
            label: "Register Device",
            icon: "carbon:add-alt",
            to: "/network/inventory/add",
          },
        ],
      },
      {
        id: "network-infrastructure",
        label: "Network Infrastructure",
        icon: "carbon:network-4",
        to: "/network/infrastructure",
      },
      {
        id: "network-topology",
        label: "Network Topology",
        icon: "carbon:node",
        to: "/network/topology",
        children: [
          // { label: 'All Topologies',        icon: 'carbon:node',           to: '/network/topology' },
          // { divider: true },
          {
            label: "VM Network Map",
            icon: "carbon:virtual-machine",
            to: "/signals/infra/network",
            badge: "Live",
          },
          {
            label: "Kubernetes Network",
            icon: "carbon:logo-kubernetes",
            to: "/monitoring/network-map",
            badge: "Live",
          },
          {
            label: "Device Network (SNMP)",
            icon: "carbon:network-3",
            to: "/monitoring/network-map",
            badge: "Live",
          },
          // { divider: true },
          // { label: 'Cloud VPC Network',     icon: 'carbon:cloud',             to: '/coming-soon/cloud-vpc-map',    badge: 'Soon' },
          // { label: 'SD-WAN Topology',       icon: 'carbon:road',              to: '/coming-soon/sdwan-topology',   badge: 'Soon' },
          // { label: 'Service Mesh',          icon: 'carbon:connection-signal', to: '/signals/apm/service-map',      badge: 'Live' },
        ],
      },
      {
        id: "network-devices",
        label: "Devices & Discovery",
        icon: "carbon:computer",
        to: "/network/devices",
        children: [
          { label: "Devices", icon: "carbon:computer", to: "/network/devices" },
          {
            label: "Discovery",
            icon: "carbon:search-locate",
            to: "/network/discovery",
          },
          { label: "SLA Report", icon: "carbon:meter", to: "/network/sla" },
          { label: "SNMP Traps", icon: "carbon:list", to: "/network/traps" },
        ],
      },
      {
        id: "network-firewall",
        label: "Network Firewall",
        icon: "carbon:locked",
        to: "/network/firewall",
        children: [
          {
            label: "Firewall Overview",
            icon: "carbon:locked",
            to: "/network/firewall",
          },
          {
            label: "Threat Feed",
            icon: "carbon:warning",
            to: "/network/firewall/threats",
          },
          {
            label: "Rule Analytics",
            icon: "carbon:analytics",
            to: "/network/firewall/rules",
          },
        ],
      },
      // {
      //   id: 'network-vpn',
      //   label: 'VPN Tunnels',
      //   icon: 'carbon:locked',
      //   to: '/network/vpn',
      // },
      // {
      //   id: 'network-dns',
      //   label: 'DNS',
      //   icon: 'carbon:earth',
      //   to: '/network/dns',
      // },
      {
        id: "network-traffic",
        label: "Traffic Analysis",
        icon: "carbon:analytics",
        to: "/network/traffic",
      },
      {
        id: "ot-industrial",
        label: "OT Industrial",
        icon: "carbon:iot-platform",
        to: "/network/ot",
        children: [
          {
            label: "Industrial Overview",
            icon: "carbon:iot-platform",
            to: "/network/ot",
          },
          { divider: true },
          { label: "Devices", icon: "carbon:chip", to: "/network/ot/devices" },
          {
            label: "Assets Inventory",
            icon: "carbon:asset",
            to: "/network/ot/assets",
          },
          { label: "Tag Browser", icon: "carbon:tag", to: "/network/ot/tags" },
          {
            label: "Alarm Console",
            icon: "carbon:alarm",
            to: "/network/ot/alarms",
          },
          {
            label: "Purdue Map",
            icon: "carbon:network-3",
            to: "/network/ot/purdue",
          },
        ],
      },
    ],
  },

  // ── 5. Data Platform ───────────────────────────────────────────────────────
  {
    id: "data",
    label: "Data Platform",
    icon: "carbon:data-base",
    products: [
      {
        id: "database",
        label: "Database",
        icon: "carbon:database",
        to: "/data-platform/database/inventory",
        colored: true,
        children: [
          {
            label: "Database Inventory",
            icon: "carbon:database",
            to: "/data-platform/database/inventory",
            colored: true,
          },
          { divider: true },
          {
            label: "MySQL",
            icon: "carbon:database",
            to: "/data-platform/database/mysql",
            colored: true,
          },
          {
            label: "MariaDB",
            icon: "carbon:database",
            to: "/data-platform/database/mariadb",
            colored: true,
          },
          {
            label: "Percona",
            icon: "carbon:database",
            to: "/data-platform/database/percona",
            colored: true,
          },
          { divider: true },
          {
            label: "PostgreSQL",
            icon: "carbon:database",
            to: "/data-platform/database/postgresql",
            colored: true,
          },
          // { label: 'TimescaleDB',        icon: 'carbon:database', to: '/data-platform/database/timescaledb',         colored: true },
          // { label: 'CockroachDB',        icon: 'carbon:database', to: '/data-platform/database/cockroachdb',         colored: true },
          { divider: true },
          {
            label: "ClickHouse",
            icon: "carbon:database",
            to: "/data-platform/database/clickhouse",
            colored: true,
          },
          // { divider: true },
          // { label: 'MS SQL Server',      icon: 'carbon:database', to: '/data-platform/database/mssql',               colored: true },
          { divider: true },
          {
            label: "SQLite3",
            icon: "carbon:database",
            to: "/data-platform/database/sqlite3",
            colored: true,
          },
          // { divider: true },
          // { label: 'MongoDB Atlas',      icon: 'carbon:database', to: '/data-platform/database/mongodb-atlas',       colored: true },
          // { label: 'MongoDB Community',  icon: 'carbon:database', to: '/data-platform/database/mongodb-community',   colored: true },
          // { divider: true },
          // { label: 'AWS DynamoDB',       icon: 'carbon:database', to: '/data-platform/database/aws-dynamodb',        colored: true },
          // { label: 'AWS RDS Aurora',     icon: 'carbon:database', to: '/data-platform/database/aws-rds-aurora',      colored: true },
          // { label: 'AWS RDS MySQL',      icon: 'carbon:database', to: '/data-platform/database/aws-rds-mysql',       colored: true },
          // { label: 'AWS RDS PostgreSQL', icon: 'carbon:database', to: '/data-platform/database/aws-rds-postgresql',  colored: true },
        ],
      },
      {
        id: "qan",
        label: "QAN",
        icon: "carbon:query",
        to: "/data-platform/qan",
        badge: "new",
      },
      {
        id: "retention",
        label: "Retention",
        icon: "carbon:time",
        to: "/data-platform/retention",
      },
      {
        id: "pii-masking",
        label: "PII Masking",
        icon: "carbon:locked",
        to: "/data-platform/pii-masking",
      },
    ],
  },

  // ── 6. Synthetic ───────────────────────────────────────────────────────────
  {
    id: "synthetic",
    label: "Synthetic",
    icon: "carbon:earth",
    products: [
      // {
      //   id: 'synthetics',
      //   label: 'Synthetics',
      //   icon: 'carbon:alarm-add',
      //   to: '/coming-soon/synthetics',
      // },
      {
        id: "uptime",
        label: "Uptime",
        icon: "carbon:target",
        to: "/synthetic/uptime",
      },
      {
        id: "status-page",
        label: "Status Page",
        icon: "carbon:list",
        to: "/synthetic/status-page",
      },
      {
        id: "rum",
        label: "RUM",
        icon: "carbon:screen",
        to: "/signals/rum",
        badge: "new",
        children: [
          {
            label: "Overview",
            icon: "carbon:user-activity",
            to: "/signals/rum",
          },
          { divider: true },
          {
            label: "Sessions",
            icon: "carbon:user-multiple",
            to: "/signals/rum/sessions",
          },
          {
            label: "Performance",
            icon: "carbon:meter",
            to: "/signals/rum/performance",
          },
          {
            label: "Errors",
            icon: "carbon:warning-alt",
            to: "/signals/rum/errors",
          },
          {
            label: "Resources",
            icon: "carbon:data-table",
            to: "/signals/rum/resources",
          },
        ],
      },
    ],
  },

  // ── 7. Operations ──────────────────────────────────────────────────────────
  {
    id: "operations",
    label: "Operations",
    icon: "carbon:event-incidents",
    products: [
      {
        id: "alerts",
        label: "Alerts",
        icon: "carbon:alarm-add",
        to: "/operations/alerts",
        children: [
          {
            label: "Alert",
            icon: "carbon:alarm-add",
            to: "/operations/alerts",
          },
          {
            label: "Alert Rules",
            icon: "carbon:rule",
            to: "/operations/alerts/rules",
          },
          {
            label: "Rule Templates",
            icon: "carbon:template",
            to: "/operations/alerts/rule-templates",
          },
        ],
      },
      {
        id: "deployments",
        label: "Deployments",
        icon: "carbon:rocket",
        to: "/operations/deployments",
        badge: "new",
        children: [
          {
            label: "Deployments",
            icon: "carbon:rocket",
            to: "/operations/deployments",
          },
          {
            label: "Environments",
            icon: "carbon:cloud",
            to: "/operations/deployments/environments",
          },
          {
            label: "Timeline",
            icon: "carbon:time",
            to: "/operations/deployments/timeline",
          },
        ],
      },
      {
        id: "error-tracking",
        label: "Error Tracking",
        icon: "carbon:warning-alt",
        to: "/operations/error-tracking",
        badge: "new",
        children: [
          {
            label: "Issues",
            icon: "carbon:warning-alt",
            to: "/operations/error-tracking",
          },
          {
            label: "Releases",
            icon: "carbon:tag",
            to: "/operations/error-tracking/releases",
          },
          {
            label: "Performance",
            icon: "carbon:meter",
            to: "/operations/error-tracking/performance",
          },
        ],
      },
      {
        id: "incidents",
        label: "Incidents",
        icon: "carbon:warning",
        to: "/operations/incidents",
        // Enterprise IRM (correlated incidents, RCA, postmortem, ITSM) enriches
        // THIS single Incidents surface, gated at the backend — no separate menu.
      },
      {
        id: "flares",
        label: "Flares",
        icon: "carbon:data-vis-1",
        to: "/operations/flares",
        // Agent diagnostic bundles. Read API is gated on `incident_response`
        // (FeatureGuard) at the backend, so mirror that entitlement here.
        entitlement: "incident_response",
      },
      {
        id: "events",
        label: "Events",
        icon: "carbon:list",
        to: "/operations/events",
        // badge: 'new',
      },
      {
        id: "rcas",
        label: "RCA Reports",
        icon: "carbon:ai-status",
        to: "/operations/rcas",
      },
      {
        id: "postmortems",
        label: "Postmortems",
        icon: "carbon:document",
        to: "/operations/postmortems",
      },
      {
        // Notification delivery surfaces, split out of the Alerts tab rail
        // (which had grown too crowded). Routes still live under
        // /platform/settings/notification-* — only the menu grouping moved.
        id: "notification",
        label: "Notification",
        icon: "carbon:notification",
        to: "/platform/settings/notification-channels",
        children: [
          {
            label: "Channels",
            icon: "carbon:plug",
            to: "/platform/settings/notification-channels",
          },
          {
            label: "Deliveries",
            icon: "carbon:send-alt",
            to: "/platform/settings/notification-deliveries",
          },
          {
            label: "Templates",
            icon: "carbon:template",
            to: "/platform/settings/notification-templates",
          },
          {
            label: "Notification Settings",
            icon: "carbon:settings",
            to: "/platform/settings/notifications",
          },
        ],
      },
      {
        id: "reports",
        label: "Reports",
        icon: "carbon:report",
        to: "/operations/report",
        children: [
          {
            label: "Reports Lists",
            icon: "carbon:report",
            to: "/operations/report",
          },
          {
            label: "Reports Schedule",
            icon: "carbon:time",
            to: "/operations/report/schedules",
          },
        ],
      },
      // {
      //   id: 'cloud-cost',
      //   label: 'Cloud Cost',
      //   icon: 'carbon:finance',
      //   to: '/operations/cloud-cost',
      // },
    ],
  },

  // ── 8. Platform ────────────────────────────────────────────────────────────
  {
    id: "platform",
    label: "Platform",
    icon: "carbon:settings",
    products: [
      {
        id: "iam",
        label: "IAM",
        icon: "carbon:user-profile",
        to: "/platform/iam/overview",
        children: [
          {
            label: "IAM Overview",
            icon: "carbon:user-profile",
            to: "/platform/iam/overview",
          },
          { divider: true },
          {
            label: "Users",
            icon: "carbon:user-profile",
            to: "/platform/iam/users",
          },
          {
            label: "Roles",
            icon: "carbon:user-role",
            to: "/platform/iam/roles",
          },
          {
            label: "Permissions",
            icon: "carbon:checkmark",
            to: "/platform/iam/permissions",
          },
          { label: "Matrix", icon: "carbon:grid", to: "/platform/iam/matrix" },
          {
            label: "Assignments",
            icon: "carbon:user",
            to: "/platform/iam/assignments",
          },
        ],
      },
      {
        id: "tenancy",
        label: "Tenancy",
        icon: "carbon:enterprise",
        to: "/platform/tenancy",
        children: [
          {
            label: "Region",
            icon: "carbon:earth",
            to: "/platform/tenancy/regions",
          },
          {
            label: "Organization",
            icon: "carbon:enterprise",
            to: "/platform/tenancy/organizations",
          },
          {
            label: "Workspace",
            icon: "carbon:cloud-services",
            to: "/platform/tenancy/workspaces",
          },
          {
            label: "Tenant",
            icon: "carbon:cloud-services",
            to: "/platform/tenancy/tenants",
          },
        ],
      },
      {
        id: "audit",
        label: "Audit Logs",
        icon: "carbon:document-attachment",
        to: "/platform/audit-logs",
      },
      {
        id: "settings",
        label: "Settings",
        icon: "carbon:settings-adjust",
        to: "/platform/settings",
        children: [
          { label: "Setup", icon: "carbon:settings", to: "/platform/settings" },
          {
            label: "API Keys",
            icon: "carbon:api",
            to: "/platform/settings/api-keys",
          },
          // { label: 'Integration',  icon: 'carbon:plug',     to: '/coming-soon/integration' },
          // {
          //   label: "License",
          //   icon: "carbon:document",
          //   to: "/coming-soon/license",
          // },
          {
            label: "Subscription",
            icon: "carbon:finance",
            to: "/platform/settings/subscription",
          },
        ],
      },
      {
        id: "account",
        label: "Account",
        icon: "carbon:user-avatar",
        to: "/platform/account/profile",
        children: [
          {
            label: "My Profile",
            icon: "carbon:user-avatar",
            to: "/platform/account/profile",
          },
          {
            label: "Security",
            icon: "carbon:locked",
            to: "/platform/account/security",
          },
          {
            label: "Sessions",
            icon: "carbon:time",
            to: "/platform/account/sessions",
          },
          {
            label: "Notification",
            icon: "carbon:alarm-add",
            to: "/platform/account/notifications",
          },
          {
            label: "Preferences",
            icon: "carbon:settings-adjust",
            to: "/platform/account/preferences",
          },
        ],
      },
    ],
  },
];

// Flat nav: every product flattened with its domain reference
export const FLAT_NAV = NAV.flatMap((d) =>
  d.products.map((p) => ({ ...p, domain: d.id, domainLabel: d.label })),
);

// Map every child route → its parent product (for breadcrumbs)
export const CHILD_TO_PARENT = new Map<
  string,
  { product: string; domain: string }
>();
for (const domain of NAV) {
  for (const product of domain.products) {
    CHILD_TO_PARENT.set(product.id, {
      product: product.label,
      domain: domain.label,
    });
    if (product.children) {
      for (const child of product.children) {
        if ("label" in child) {
          CHILD_TO_PARENT.set(child.label, {
            product: product.label,
            domain: domain.label,
          });
        }
      }
    }
  }
}
