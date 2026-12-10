// =============================================================================
// i18n Locale — Simplified Chinese (ZH) — Navigation (sidebar + topbar title + breadcrumbs)
// =============================================================================
// Keys are slugs derived from the English label via navKey() in
// `platform/navigation/nav-i18n.ts`. Identical labels share one key (DRY).
// Mirrors the EN source-of-truth keys exactly; only values are translated.

export default {
  // ── Domains ────────────────────────────────────────────────────────────────
  'nav.ai': 'AI',
  'nav.visualization': '可视化',
  'nav.signals': '信号',
  'nav.network': '网络',
  'nav.data-platform': '数据平台',
  'nav.synthetic': '合成监测',
  'nav.operations': '运维',
  'nav.platform': '平台',

  // ── AI ───────────────────────────────────────────────────────────────────
  'nav.ask-tfo-assistant': '咨询 TFO-Assistant',
  'nav.ai-agents': 'AI 智能体',
  'nav.ai-observ': 'AI 可观测',
  'nav.playground': '实验台',
  'nav.datasets': '数据集',
  'nav.evaluations': '评估',
  'nav.ai-monitors': 'AI 监控器',
  'nav.agent-registry': '智能体注册表',

  // ── Visualization ──────────────────────────────────────────────────────────
  'nav.dashboards': '仪表板',
  'nav.dashboard-overview': '仪表板概览',

  // ── Signals: shared ──────────────────────────────────────────────────────
  'nav.traces': '链路追踪',
  'nav.metrics': '指标',
  'nav.flame-graph': 'Flame Graph',
  'nav.overview': '概览',
  'nav.events': '事件',

  // ── Signals: Cardinality / APM ───────────────────────────────────────────
  'nav.cardinality': 'Cardinality',
  'nav.apm': 'APM',
  'nav.waterfall-graph': '瀑布图',
  'nav.related-logs': '关联日志',
  'nav.red-monitor': 'RED 监控器',
  'nav.traces-alerts': '追踪告警',
  'nav.exemplars': 'Exemplars',
  'nav.correlations': 'Correlations',
  'nav.service-map': '服务地图',
  'nav.service-intelligence': '服务智能分析',
  'nav.dependency-graph': '依赖关系图',

  // ── Signals: Logs ──────────────────────────────────────────────────────────
  'nav.logs': '日志',
  'nav.logs-discover': '日志探索',
  'nav.logs-pattern': '日志模式',
  'nav.logs-pipeline': '日志管道',
  'nav.logs-stream': '日志流',
  'nav.logs-analytics': '日志分析',
  'nav.logs-alerts': '日志告警',

  // ── Signals: Metrics / Infrastructure ──────────────────────────────────────
  'nav.metric-explorer': '指标浏览器',
  'nav.infrastructure': '基础设施',
  'nav.infra-overview': '基础设施概览',
  'nav.host-map': '主机地图',
  'nav.vm-cpu': 'VM CPU',
  'nav.vm-memory': 'VM 内存',
  'nav.vm-storage': 'VM 存储',
  'nav.vm-network': 'VM 网络',

  // ── Signals: Agent ─────────────────────────────────────────────────────────
  'nav.agent': 'Agent',
  'nav.agent-monitoring': 'Agent 监控',

  // ── Signals: Kubernetes ────────────────────────────────────────────────────
  'nav.kubernetes': 'Kubernetes',
  'nav.cluster-inventory': '集群清单',
  'nav.kubernetes-overview': 'Kubernetes 概览',
  'nav.namespace': 'Namespace',
  'nav.nodes': 'Nodes',
  'nav.pods': 'Pods',
  'nav.hpa-vpa': 'HPA / VPA',
  'nav.deployments': 'Deployments',
  'nav.pv-pvc': 'PV / PVC',
  'nav.services': 'Services',
  'nav.endpoints': 'Endpoints',
  'nav.ingress': 'Ingress',
  'nav.api-server': 'API 服务器',
  'nav.core-dns': 'Core DNS',
  'nav.topology-explorer': '拓扑浏览器',
  'nav.resource-topology': '资源拓扑',
  'nav.service-traffic-map': '服务流量地图',
  'nav.traffic-analysis': '流量分析',
  'nav.network-policy': '网络策略',
  'nav.helm-releases': 'Helm 发布',

  // ── Signals: Cache ─────────────────────────────────────────────────────────
  'nav.cache': '缓存',
  'nav.cache-inventory': '缓存清单',
  'nav.redis': 'Redis',
  'nav.valkey': 'Valkey',

  // ── Signals: Queue ─────────────────────────────────────────────────────────
  'nav.queue': '队列',
  'nav.queue-inventory': '队列清单',
  'nav.nats-core': 'NATS Core',
  'nav.nats-jetstream': 'NATS JetStream',

  // ── Network ────────────────────────────────────────────────────────────────
  'nav.network-overview': '网络概览',
  'nav.network-inventory': '网络清单',
  'nav.all-devices': '所有设备',
  'nav.fleet-overview': '设备集群概览',
  'nav.register-device': '注册设备',
  'nav.network-infrastructure': '网络基础设施',
  'nav.network-topology': '网络拓扑',
  'nav.vm-network-map': 'VM 网络地图',
  'nav.kubernetes-network': 'Kubernetes 网络',
  'nav.device-network-snmp': '设备网络 (SNMP)',
  'nav.devices-discovery': '设备与发现',
  'nav.devices': '设备',
  'nav.discovery': '发现',
  'nav.sla-report': 'SLA 报告',
  'nav.snmp-traps': 'SNMP Traps',
  'nav.network-firewall': '网络防火墙',
  'nav.firewall-overview': '防火墙概览',
  'nav.threat-feed': '威胁情报源',
  'nav.rule-analytics': '规则分析',
  'nav.ot-industrial': 'OT 工业',
  'nav.industrial-overview': '工业概览',
  'nav.assets-inventory': '资产清单',
  'nav.tag-browser': '标签浏览器',
  'nav.alarm-console': '报警控制台',
  'nav.purdue-map': 'Purdue 地图',

  // ── Data Platform ──────────────────────────────────────────────────────────
  'nav.database': '数据库',
  'nav.database-inventory': '数据库清单',
  'nav.mysql': 'MySQL',
  'nav.mariadb': 'MariaDB',
  'nav.percona': 'Percona',
  'nav.postgresql': 'PostgreSQL',
  'nav.clickhouse': 'ClickHouse',
  'nav.sqlite3': 'SQLite3',
  'nav.qan': 'QAN',
  'nav.retention': '保留',
  'nav.pii-masking': 'PII 脱敏',

  // ── Synthetic ──────────────────────────────────────────────────────────────
  'nav.uptime': '可用性监测',
  'nav.status-page': '状态页',
  'nav.rum': 'RUM',
  'nav.sessions': '会话',
  'nav.performance': '性能',
  'nav.errors': '错误',
  'nav.resources': '资源',

  // ── Operations ─────────────────────────────────────────────────────────────
  'nav.alerts': '告警',
  'nav.alert': '告警',
  'nav.alert-rules': '告警规则',
  'nav.rule-templates': '规则模板',
  'nav.channels': '通道',
  'nav.deliveries': '发送记录',
  'nav.notification-templates': '模板',
  'nav.notification-settings': '通知设置',
  'nav.incidents': '事故',
  'nav.rca-reports': 'RCA 报告',
  'nav.postmortems': '事后复盘',
  'nav.reports': '报告',
  'nav.reports-lists': '报告列表',
  'nav.reports-schedule': '报告计划',

  // ── Platform ───────────────────────────────────────────────────────────────
  'nav.iam': 'IAM',
  'nav.iam-overview': 'IAM 概览',
  'nav.users': '用户',
  'nav.roles': '角色',
  'nav.permissions': '权限',
  'nav.matrix': '矩阵',
  'nav.assignments': '分配',
  'nav.tenancy': '租户管理',
  'nav.region': '区域',
  'nav.organization': '组织',
  'nav.workspace': '工作区',
  'nav.tenant': '租户',
  'nav.audit-logs': '审计日志',
  'nav.settings': '设置',
  'nav.setup': '初始配置',
  'nav.api-keys': 'API 密钥',
  'nav.subscription': '订阅',
  'nav.account': '账户',
  'nav.my-profile': '我的资料',
  'nav.security': '安全',
  'nav.notification': '通知',
  'nav.preferences': '偏好设置',

  // ── Sidebar chrome (not manifest items) ──────────────────────────────────
  'nav.hide-panel': '隐藏面板',
  'nav.unhide-panel': '显示面板',
  'nav.flares': '诊断包',
}
