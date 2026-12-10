// =============================================================================
// i18n Locale — Deutsch (DE) — Navigation (Sidebar + Topbar-Titel + Breadcrumbs)
// =============================================================================
// Schlüssel sind Slugs, abgeleitet aus dem englischen Label via navKey() in
// `platform/navigation/nav-i18n.ts`. Identische Labels teilen sich einen Schlüssel (DRY).
// Dies spiegelt die SOURCE-OF-TRUTH-Schlüssel aus `en/nav.ts`; nur Werte sind übersetzt.

export default {
  // ── Domains ────────────────────────────────────────────────────────────────
  'nav.ai': 'AI',
  'nav.visualization': 'Visualisierung',
  'nav.signals': 'Signale',
  'nav.network': 'Netzwerk',
  'nav.data-platform': 'Datenplattform',
  'nav.synthetic': 'Synthetisch',
  'nav.operations': 'Betrieb',
  'nav.platform': 'Plattform',

  // ── AI ───────────────────────────────────────────────────────────────────
  'nav.ask-tfo-assistant': 'TFO-Assistant fragen',
  'nav.ai-agents': 'AI-Agenten',
  'nav.ai-observ': 'AI Observ',
  'nav.playground': 'Playground',
  'nav.datasets': 'Datensätze',
  'nav.evaluations': 'Auswertungen',
  'nav.ai-monitors': 'AI-Monitore',
  'nav.agent-registry': 'Agenten-Registry',

  // ── Visualization ──────────────────────────────────────────────────────────
  'nav.dashboards': 'Dashboards',
  'nav.dashboard-overview': 'Dashboard-Übersicht',

  // ── Signals: shared ──────────────────────────────────────────────────────
  'nav.traces': 'Traces',
  'nav.metrics': 'Metriken',
  'nav.flame-graph': 'Flame Graph',
  'nav.overview': 'Übersicht',
  'nav.events': 'Ereignisse',

  // ── Signals: Cardinality / APM ───────────────────────────────────────────
  'nav.cardinality': 'Cardinality',
  'nav.apm': 'APM',
  'nav.waterfall-graph': 'Wasserfall-Diagramm',
  'nav.related-logs': 'Zugehörige Logs',
  'nav.red-monitor': 'RED-Monitor',
  'nav.traces-alerts': 'Trace-Warnungen',
  'nav.exemplars': 'Exemplars',
  'nav.correlations': 'Correlations',
  'nav.service-map': 'Service-Map',
  'nav.service-intelligence': 'Service-Intelligenz',
  'nav.dependency-graph': 'Abhängigkeitsdiagramm',

  // ── Signals: Logs ──────────────────────────────────────────────────────────
  'nav.logs': 'Logs',
  'nav.logs-discover': 'Logs erkunden',
  'nav.logs-pattern': 'Log-Muster',
  'nav.logs-pipeline': 'Log-Pipeline',
  'nav.logs-stream': 'Log-Stream',
  'nav.logs-analytics': 'Log-Analyse',
  'nav.logs-alerts': 'Log-Warnungen',

  // ── Signals: Metrics / Infrastructure ──────────────────────────────────────
  'nav.metric-explorer': 'Metrik-Explorer',
  'nav.infrastructure': 'Infrastruktur',
  'nav.infra-overview': 'Infrastruktur-Übersicht',
  'nav.host-map': 'Host-Map',
  'nav.vm-cpu': 'VM-CPU',
  'nav.vm-memory': 'VM-Arbeitsspeicher',
  'nav.vm-storage': 'VM-Speicher',
  'nav.vm-network': 'VM-Netzwerk',

  // ── Signals: Agent ─────────────────────────────────────────────────────────
  'nav.agent': 'Agent',
  'nav.agent-monitoring': 'Agent-Überwachung',

  // ── Signals: Kubernetes ────────────────────────────────────────────────────
  'nav.kubernetes': 'Kubernetes',
  'nav.cluster-inventory': 'Cluster-Inventar',
  'nav.kubernetes-overview': 'Kubernetes-Übersicht',
  'nav.namespace': 'Namespace',
  'nav.nodes': 'Nodes',
  'nav.pods': 'Pods',
  'nav.hpa-vpa': 'HPA / VPA',
  'nav.deployments': 'Deployments',
  'nav.pv-pvc': 'PV / PVC',
  'nav.services': 'Services',
  'nav.endpoints': 'Endpoints',
  'nav.ingress': 'Ingress',
  'nav.api-server': 'API-Server',
  'nav.core-dns': 'Core DNS',
  'nav.topology-explorer': 'Topologie-Explorer',
  'nav.resource-topology': 'Ressourcen-Topologie',
  'nav.service-traffic-map': 'Service-Traffic-Map',
  'nav.traffic-analysis': 'Traffic-Analyse',
  'nav.network-policy': 'Netzwerkrichtlinie',
  'nav.helm-releases': 'Helm-Releases',

  // ── Signals: Cache ─────────────────────────────────────────────────────────
  'nav.cache': 'Cache',
  'nav.cache-inventory': 'Cache-Inventar',
  'nav.redis': 'Redis',
  'nav.valkey': 'Valkey',

  // ── Signals: Queue ─────────────────────────────────────────────────────────
  'nav.queue': 'Warteschlange',
  'nav.queue-inventory': 'Warteschlangen-Inventar',
  'nav.nats-core': 'NATS Core',
  'nav.nats-jetstream': 'NATS JetStream',

  // ── Network ────────────────────────────────────────────────────────────────
  'nav.network-overview': 'Netzwerkübersicht',
  'nav.network-inventory': 'Netzwerk-Inventar',
  'nav.all-devices': 'Alle Geräte',
  'nav.fleet-overview': 'Flotten-Übersicht',
  'nav.register-device': 'Gerät registrieren',
  'nav.network-infrastructure': 'Netzwerkinfrastruktur',
  'nav.network-topology': 'Netzwerktopologie',
  'nav.vm-network-map': 'VM-Netzwerk-Map',
  'nav.kubernetes-network': 'Kubernetes-Netzwerk',
  'nav.device-network-snmp': 'Gerätenetzwerk (SNMP)',
  'nav.devices-discovery': 'Geräte & Erkennung',
  'nav.devices': 'Geräte',
  'nav.discovery': 'Erkennung',
  'nav.sla-report': 'SLA-Bericht',
  'nav.snmp-traps': 'SNMP-Traps',
  'nav.network-firewall': 'Netzwerk-Firewall',
  'nav.firewall-overview': 'Firewall-Übersicht',
  'nav.threat-feed': 'Bedrohungs-Feed',
  'nav.rule-analytics': 'Regel-Analyse',
  'nav.ot-industrial': 'OT Industrial',
  'nav.industrial-overview': 'Industrie-Übersicht',
  'nav.assets-inventory': 'Anlagen-Inventar',
  'nav.tag-browser': 'Tag-Browser',
  'nav.alarm-console': 'Alarm-Konsole',
  'nav.purdue-map': 'Purdue-Map',

  // ── Data Platform ──────────────────────────────────────────────────────────
  'nav.database': 'Datenbank',
  'nav.database-inventory': 'Datenbank-Inventar',
  'nav.mysql': 'MySQL',
  'nav.mariadb': 'MariaDB',
  'nav.percona': 'Percona',
  'nav.postgresql': 'PostgreSQL',
  'nav.clickhouse': 'ClickHouse',
  'nav.sqlite3': 'SQLite3',
  'nav.qan': 'QAN',
  'nav.retention': 'Aufbewahrung',
  'nav.pii-masking': 'PII-Maskierung',

  // ── Synthetic ──────────────────────────────────────────────────────────────
  'nav.uptime': 'Verfügbarkeit',
  'nav.status-page': 'Statusseite',
  'nav.rum': 'RUM',
  'nav.sessions': 'Sitzungen',
  'nav.performance': 'Leistung',
  'nav.errors': 'Fehler',
  'nav.resources': 'Ressourcen',

  // ── Operations ─────────────────────────────────────────────────────────────
  'nav.alerts': 'Warnungen',
  'nav.alert': 'Warnung',
  'nav.alert-rules': 'Warnregeln',
  'nav.rule-templates': 'Regelvorlagen',
  'nav.channels': 'Kanäle',
  'nav.deliveries': 'Zustellungen',
  'nav.notification-templates': 'Vorlagen',
  'nav.notification-settings': 'Benachrichtigungseinstellungen',
  'nav.incidents': 'Vorfälle',
  'nav.rca-reports': 'RCA-Berichte',
  'nav.postmortems': 'Postmortems',
  'nav.reports': 'Berichte',
  'nav.reports-lists': 'Berichtslisten',
  'nav.reports-schedule': 'Berichtsplanung',

  // ── Platform ───────────────────────────────────────────────────────────────
  'nav.iam': 'IAM',
  'nav.iam-overview': 'IAM-Übersicht',
  'nav.users': 'Benutzer',
  'nav.roles': 'Rollen',
  'nav.permissions': 'Berechtigungen',
  'nav.matrix': 'Matrix',
  'nav.assignments': 'Zuweisungen',
  'nav.tenancy': 'Mandantenverwaltung',
  'nav.region': 'Region',
  'nav.organization': 'Organisation',
  'nav.workspace': 'Arbeitsbereich',
  'nav.tenant': 'Mandant',
  'nav.audit-logs': 'Audit-Logs',
  'nav.settings': 'Einstellungen',
  'nav.setup': 'Einrichtung',
  'nav.api-keys': 'API-Schlüssel',
  'nav.subscription': 'Abonnement',
  'nav.account': 'Konto',
  'nav.my-profile': 'Mein Profil',
  'nav.security': 'Sicherheit',
  'nav.notification': 'Benachrichtigung',
  'nav.preferences': 'Präferenzen',

  // ── Sidebar chrome (not manifest items) ──────────────────────────────────
  'nav.hide-panel': 'Panel ausblenden',
  'nav.unhide-panel': 'Panel einblenden',
  'nav.flares': 'Flares',
}
