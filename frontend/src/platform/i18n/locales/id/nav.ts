// =============================================================================
// i18n Locale — Indonesian (ID) — Navigation (sidebar + topbar title + breadcrumbs)
// =============================================================================
// Keys are slugs derived from the English label via navKey() in
// `platform/navigation/nav-i18n.ts`. Identical labels share one key (DRY).
// Mirrors the EN source-of-truth set — same keys, same order; values translated.

export default {
  // ── Domains ────────────────────────────────────────────────────────────────
  'nav.ai': 'AI',
  'nav.visualization': 'Visualisasi',
  'nav.signals': 'Sinyal',
  'nav.network': 'Jaringan',
  'nav.data-platform': 'Platform Data',
  'nav.synthetic': 'Sintetis',
  'nav.operations': 'Operasi',
  'nav.platform': 'Platform',

  // ── AI ───────────────────────────────────────────────────────────────────
  'nav.ask-tfo-assistant': 'Tanya TFO-Assistant',
  'nav.ai-agents': 'Agen AI',
  'nav.ai-observ': 'AI Observ',
  'nav.playground': 'Playground',
  'nav.datasets': 'Dataset',
  'nav.evaluations': 'Evaluasi',
  'nav.ai-monitors': 'Monitor AI',
  'nav.agent-registry': 'Registri Agen',

  // ── Visualization ──────────────────────────────────────────────────────────
  'nav.dashboards': 'Dasbor',
  'nav.dashboard-overview': 'Ringkasan Dasbor',

  // ── Signals: shared ──────────────────────────────────────────────────────
  'nav.traces': 'Trace',
  'nav.metrics': 'Metrik',
  'nav.flame-graph': 'Flame Graph',
  'nav.overview': 'Ringkasan',
  'nav.events': 'Peristiwa',

  // ── Signals: Cardinality / APM ───────────────────────────────────────────
  'nav.cardinality': 'Cardinality',
  'nav.apm': 'APM',
  'nav.waterfall-graph': 'Grafik Waterfall',
  'nav.related-logs': 'Log Terkait',
  'nav.red-monitor': 'Monitor RED',
  'nav.traces-alerts': 'Alert Trace',
  'nav.exemplars': 'Exemplars',
  'nav.correlations': 'Correlations',
  'nav.service-map': 'Peta Layanan',
  'nav.service-intelligence': 'Intelijen Layanan',
  'nav.dependency-graph': 'Grafik Dependensi',

  // ── Signals: Logs ──────────────────────────────────────────────────────────
  'nav.logs': 'Log',
  'nav.logs-discover': 'Jelajah Log',
  'nav.logs-pattern': 'Pola Log',
  'nav.logs-pipeline': 'Pipeline Log',
  'nav.logs-stream': 'Stream Log',
  'nav.logs-analytics': 'Analitik Log',
  'nav.logs-alerts': 'Alert Log',

  // ── Signals: Metrics / Infrastructure ──────────────────────────────────────
  'nav.metric-explorer': 'Penjelajah Metrik',
  'nav.infrastructure': 'Infrastruktur',
  'nav.infra-overview': 'Ringkasan Infra',
  'nav.host-map': 'Peta Host',
  'nav.vm-cpu': 'VM CPU',
  'nav.vm-memory': 'VM Memory',
  'nav.vm-storage': 'VM Storage',
  'nav.vm-network': 'VM Network',

  // ── Signals: Agent ─────────────────────────────────────────────────────────
  'nav.agent': 'Agent',
  'nav.agent-monitoring': 'Pemantauan Agent',

  // ── Signals: Kubernetes ────────────────────────────────────────────────────
  'nav.kubernetes': 'Kubernetes',
  'nav.cluster-inventory': 'Inventaris Cluster',
  'nav.kubernetes-overview': 'Ringkasan Kubernetes',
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
  'nav.topology-explorer': 'Penjelajah Topologi',
  'nav.resource-topology': 'Topologi Sumber Daya',
  'nav.service-traffic-map': 'Peta Trafik Layanan',
  'nav.traffic-analysis': 'Analisis Trafik',
  'nav.network-policy': 'Kebijakan Jaringan',
  'nav.helm-releases': 'Helm Releases',

  // ── Signals: Cache ─────────────────────────────────────────────────────────
  'nav.cache': 'Cache',
  'nav.cache-inventory': 'Inventaris Cache',
  'nav.redis': 'Redis',
  'nav.valkey': 'Valkey',

  // ── Signals: Queue ─────────────────────────────────────────────────────────
  'nav.queue': 'Antrean',
  'nav.queue-inventory': 'Inventaris Antrean',
  'nav.nats-core': 'NATS Core',
  'nav.nats-jetstream': 'NATS JetStream',

  // ── Network ────────────────────────────────────────────────────────────────
  'nav.network-overview': 'Ringkasan Jaringan',
  'nav.network-inventory': 'Inventaris Jaringan',
  'nav.all-devices': 'Semua Perangkat',
  'nav.fleet-overview': 'Ringkasan Armada',
  'nav.register-device': 'Daftarkan Perangkat',
  'nav.network-infrastructure': 'Infrastruktur Jaringan',
  'nav.network-topology': 'Topologi Jaringan',
  'nav.vm-network-map': 'Peta Jaringan VM',
  'nav.kubernetes-network': 'Jaringan Kubernetes',
  'nav.device-network-snmp': 'Jaringan Perangkat (SNMP)',
  'nav.devices-discovery': 'Perangkat & Penemuan',
  'nav.devices': 'Perangkat',
  'nav.discovery': 'Penemuan',
  'nav.sla-report': 'Laporan SLA',
  'nav.snmp-traps': 'SNMP Traps',
  'nav.network-firewall': 'Firewall Jaringan',
  'nav.firewall-overview': 'Ringkasan Firewall',
  'nav.threat-feed': 'Umpan Ancaman',
  'nav.rule-analytics': 'Analitik Aturan',
  'nav.ot-industrial': 'OT Industrial',
  'nav.industrial-overview': 'Ringkasan Industri',
  'nav.assets-inventory': 'Inventaris Aset',
  'nav.tag-browser': 'Penjelajah Tag',
  'nav.alarm-console': 'Konsol Alarm',
  'nav.purdue-map': 'Purdue Map',

  // ── Data Platform ──────────────────────────────────────────────────────────
  'nav.database': 'Basis Data',
  'nav.database-inventory': 'Inventaris Basis Data',
  'nav.mysql': 'MySQL',
  'nav.mariadb': 'MariaDB',
  'nav.percona': 'Percona',
  'nav.postgresql': 'PostgreSQL',
  'nav.clickhouse': 'ClickHouse',
  'nav.sqlite3': 'SQLite3',
  'nav.qan': 'QAN',
  'nav.retention': 'Retensi',
  'nav.pii-masking': 'Masking PII',

  // ── Synthetic ──────────────────────────────────────────────────────────────
  'nav.uptime': 'Uptime',
  'nav.status-page': 'Halaman Status',
  'nav.rum': 'RUM',
  'nav.sessions': 'Sesi',
  'nav.performance': 'Performa',
  'nav.errors': 'Error',
  'nav.resources': 'Sumber Daya',

  // ── Operations ─────────────────────────────────────────────────────────────
  'nav.alerts': 'Alert',
  'nav.alert': 'Alert',
  'nav.alert-rules': 'Aturan Alert',
  'nav.rule-templates': 'Templat Aturan',
  'nav.channels': 'Saluran',
  'nav.deliveries': 'Pengiriman',
  'nav.notification-templates': 'Template',
  'nav.notification-settings': 'Pengaturan Notifikasi',
  'nav.incidents': 'Insiden',
  'nav.rca-reports': 'Laporan RCA',
  'nav.postmortems': 'Postmortem',
  'nav.reports': 'Laporan',
  'nav.reports-lists': 'Daftar Laporan',
  'nav.reports-schedule': 'Jadwal Laporan',

  // ── Platform ───────────────────────────────────────────────────────────────
  'nav.iam': 'IAM',
  'nav.iam-overview': 'Ringkasan IAM',
  'nav.users': 'Pengguna',
  'nav.roles': 'Peran',
  'nav.permissions': 'Izin',
  'nav.matrix': 'Matriks',
  'nav.assignments': 'Penugasan',
  'nav.tenancy': 'Tenancy',
  'nav.region': 'Wilayah',
  'nav.organization': 'Organisasi',
  'nav.workspace': 'Ruang Kerja',
  'nav.tenant': 'Tenant',
  'nav.audit-logs': 'Log Audit',
  'nav.settings': 'Pengaturan',
  'nav.setup': 'Penyiapan',
  'nav.api-keys': 'API Keys',
  'nav.subscription': 'Langganan',
  'nav.account': 'Akun',
  'nav.my-profile': 'Profil Saya',
  'nav.security': 'Keamanan',
  'nav.notification': 'Notifikasi',
  'nav.preferences': 'Preferensi',

  // ── Sidebar chrome (not manifest items) ──────────────────────────────────
  'nav.hide-panel': 'Sembunyikan Panel',
  'nav.unhide-panel': 'Tampilkan panel',
  'nav.flares': 'Flare',
}
