// =============================================================================
// i18n Locale — British English (EN-GB) — Navigation (sidebar + topbar title + breadcrumbs)
// =============================================================================
// Keys are slugs derived from the English label via navKey() in
// `platform/navigation/nav-i18n.ts`. Identical labels share one key (DRY).
// This is the SOURCE-OF-TRUTH set; every other locale mirrors these exact keys.

export default {
  // ── Domains ────────────────────────────────────────────────────────────────
  'nav.ai': 'AI',
  'nav.visualization': 'Visualisation',
  'nav.signals': 'Signals',
  'nav.network': 'Network',
  'nav.data-platform': 'Data Platform',
  'nav.synthetic': 'Synthetic',
  'nav.operations': 'Operations',
  'nav.platform': 'Platform',

  // ── AI ───────────────────────────────────────────────────────────────────
  'nav.ask-tfo-assistant': 'Ask TFO-Assistant',
  'nav.ai-agents': 'AI Agents',
  'nav.ai-observ': 'AI Observ',
  'nav.playground': 'Playground',
  'nav.datasets': 'Datasets',
  'nav.evaluations': 'Evaluations',
  'nav.ai-monitors': 'AI Monitors',
  'nav.agent-registry': 'Agent Registry',

  // ── Visualization ──────────────────────────────────────────────────────────
  'nav.dashboards': 'Dashboards',
  'nav.dashboard-overview': 'Dashboard Overview',

  // ── Signals: shared ──────────────────────────────────────────────────────
  'nav.traces': 'Traces',
  'nav.metrics': 'Metrics',
  'nav.flame-graph': 'Flame Graph',
  'nav.overview': 'Overview',
  'nav.events': 'Events',

  // ── Signals: Cardinality / APM ───────────────────────────────────────────
  'nav.cardinality': 'Cardinality',
  'nav.apm': 'APM',
  'nav.waterfall-graph': 'Waterfall Graph',
  'nav.related-logs': 'Related Logs',
  'nav.red-monitor': 'RED Monitor',
  'nav.traces-alerts': 'Traces Alerts',
  'nav.exemplars': 'Exemplars',
  'nav.correlations': 'Correlations',
  'nav.service-map': 'Service Map',
  'nav.service-intelligence': 'Service Intelligence',
  'nav.dependency-graph': 'Dependency Graph',

  // ── Signals: Logs ──────────────────────────────────────────────────────────
  'nav.logs': 'Logs',
  'nav.logs-discover': 'Logs Discover',
  'nav.logs-pattern': 'Logs Pattern',
  'nav.logs-pipeline': 'Logs Pipeline',
  'nav.logs-stream': 'Logs Stream',
  'nav.logs-analytics': 'Logs Analytics',
  'nav.logs-alerts': 'Logs Alerts',

  // ── Signals: Metrics / Infrastructure ──────────────────────────────────────
  'nav.metric-explorer': 'Metric Explorer',
  'nav.infrastructure': 'Infrastructure',
  'nav.infra-overview': 'Infra Overview',
  'nav.host-map': 'Host Map',
  'nav.vm-cpu': 'VM CPU',
  'nav.vm-memory': 'VM Memory',
  'nav.vm-storage': 'VM Storage',
  'nav.vm-network': 'VM Network',

  // ── Signals: Agent ─────────────────────────────────────────────────────────
  'nav.agent': 'Agent',
  'nav.agent-monitoring': 'Agent Monitoring',

  // ── Signals: Kubernetes ────────────────────────────────────────────────────
  'nav.kubernetes': 'Kubernetes',
  'nav.cluster-inventory': 'Cluster Inventory',
  'nav.kubernetes-overview': 'Kubernetes Overview',
  'nav.namespace': 'Namespace',
  'nav.nodes': 'Nodes',
  'nav.pods': 'Pods',
  'nav.hpa-vpa': 'HPA / VPA',
  'nav.deployments': 'Deployments',
  'nav.pv-pvc': 'PV / PVC',
  'nav.services': 'Services',
  'nav.endpoints': 'Endpoints',
  'nav.ingress': 'Ingress',
  'nav.api-server': 'API Server',
  'nav.core-dns': 'Core DNS',
  'nav.topology-explorer': 'Topology Explorer',
  'nav.resource-topology': 'Resource Topology',
  'nav.service-traffic-map': 'Service Traffic Map',
  'nav.traffic-analysis': 'Traffic Analysis',
  'nav.network-policy': 'Network Policy',
  'nav.helm-releases': 'Helm Releases',

  // ── Signals: Cache ─────────────────────────────────────────────────────────
  'nav.cache': 'Cache',
  'nav.cache-inventory': 'Cache Inventory',
  'nav.redis': 'Redis',
  'nav.valkey': 'Valkey',

  // ── Signals: Queue ─────────────────────────────────────────────────────────
  'nav.queue': 'Queue',
  'nav.queue-inventory': 'Queue Inventory',
  'nav.nats-core': 'NATS Core',
  'nav.nats-jetstream': 'NATS JetStream',

  // ── Network ────────────────────────────────────────────────────────────────
  'nav.network-overview': 'Network Overview',
  'nav.network-inventory': 'Network Inventory',
  'nav.all-devices': 'All Devices',
  'nav.fleet-overview': 'Fleet Overview',
  'nav.register-device': 'Register Device',
  'nav.network-infrastructure': 'Network Infrastructure',
  'nav.network-topology': 'Network Topology',
  'nav.vm-network-map': 'VM Network Map',
  'nav.kubernetes-network': 'Kubernetes Network',
  'nav.device-network-snmp': 'Device Network (SNMP)',
  'nav.devices-discovery': 'Devices & Discovery',
  'nav.devices': 'Devices',
  'nav.discovery': 'Discovery',
  'nav.sla-report': 'SLA Report',
  'nav.snmp-traps': 'SNMP Traps',
  'nav.network-firewall': 'Network Firewall',
  'nav.firewall-overview': 'Firewall Overview',
  'nav.threat-feed': 'Threat Feed',
  'nav.rule-analytics': 'Rule Analytics',
  'nav.ot-industrial': 'OT Industrial',
  'nav.industrial-overview': 'Industrial Overview',
  'nav.assets-inventory': 'Assets Inventory',
  'nav.tag-browser': 'Tag Browser',
  'nav.alarm-console': 'Alarm Console',
  'nav.purdue-map': 'Purdue Map',

  // ── Data Platform ──────────────────────────────────────────────────────────
  'nav.database': 'Database',
  'nav.database-inventory': 'Database Inventory',
  'nav.mysql': 'MySQL',
  'nav.mariadb': 'MariaDB',
  'nav.percona': 'Percona',
  'nav.postgresql': 'PostgreSQL',
  'nav.clickhouse': 'ClickHouse',
  'nav.sqlite3': 'SQLite3',
  'nav.qan': 'QAN',
  'nav.retention': 'Retention',
  'nav.pii-masking': 'PII Masking',

  // ── Synthetic ──────────────────────────────────────────────────────────────
  'nav.uptime': 'Uptime',
  'nav.status-page': 'Status Page',
  'nav.rum': 'RUM',
  'nav.sessions': 'Sessions',
  'nav.performance': 'Performance',
  'nav.errors': 'Errors',
  'nav.resources': 'Resources',

  // ── Operations ─────────────────────────────────────────────────────────────
  'nav.alerts': 'Alerts',
  'nav.alert': 'Alert',
  'nav.alert-rules': 'Alert Rules',
  'nav.rule-templates': 'Rule Templates',
  'nav.channels': 'Channels',
  'nav.deliveries': 'Deliveries',
  'nav.notification-templates': 'Templates',
  'nav.notification-settings': 'Notification Settings',
  'nav.incidents': 'Incidents',
  'nav.rca-reports': 'RCA Reports',
  'nav.postmortems': 'Postmortems',
  'nav.reports': 'Reports',
  'nav.reports-lists': 'Reports Lists',
  'nav.reports-schedule': 'Reports Schedule',

  // ── Platform ───────────────────────────────────────────────────────────────
  'nav.iam': 'IAM',
  'nav.iam-overview': 'IAM Overview',
  'nav.users': 'Users',
  'nav.roles': 'Roles',
  'nav.permissions': 'Permissions',
  'nav.matrix': 'Matrix',
  'nav.assignments': 'Assignments',
  'nav.tenancy': 'Tenancy',
  'nav.region': 'Region',
  'nav.organization': 'Organisation',
  'nav.workspace': 'Workspace',
  'nav.tenant': 'Tenant',
  'nav.audit-logs': 'Audit Logs',
  'nav.settings': 'Settings',
  'nav.setup': 'Setup',
  'nav.api-keys': 'API Keys',
  'nav.subscription': 'Subscription',
  'nav.account': 'Account',
  'nav.my-profile': 'My Profile',
  'nav.security': 'Security',
  'nav.notification': 'Notification',
  'nav.preferences': 'Preferences',

  // ── Sidebar chrome (not manifest items) ──────────────────────────────────
  'nav.hide-panel': 'Hide Panel',
  'nav.unhide-panel': 'Unhide panel',
  'nav.flares': 'Flares',
}
