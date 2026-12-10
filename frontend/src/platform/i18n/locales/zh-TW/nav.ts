// =============================================================================
// i18n Locale — 繁體中文（ZH-TW）— 導覽（側邊欄 + 頂列標題 + 麵包屑）
// =============================================================================
// 鍵（key）為英文標籤經由 `platform/navigation/nav-i18n.ts` 的 navKey() 推導出的 slug。
// 相同標籤共用同一個鍵（DRY）。
// 此為真實來源（SOURCE-OF-TRUTH）集合；其他所有語系皆鏡射這組完全相同的鍵。

export default {
  // ── Domains ────────────────────────────────────────────────────────────────
  'nav.ai': 'AI',
  'nav.visualization': '視覺化',
  'nav.signals': '訊號',
  'nav.network': '網路',
  'nav.data-platform': '資料平台',
  'nav.synthetic': '合成監控',
  'nav.operations': '維運',
  'nav.platform': '平台',

  // ── AI ───────────────────────────────────────────────────────────────────
  'nav.ask-tfo-assistant': '詢問 TFO-Assistant',
  'nav.ai-agents': 'AI 代理',
  'nav.ai-observ': 'AI 可觀測性',
  'nav.playground': '實驗區',
  'nav.datasets': '資料集',
  'nav.evaluations': '評估',
  'nav.ai-monitors': 'AI 監控器',
  'nav.agent-registry': '代理註冊表',

  // ── Visualization ──────────────────────────────────────────────────────────
  'nav.dashboards': '儀表板',
  'nav.dashboard-overview': '儀表板總覽',

  // ── Signals: shared ──────────────────────────────────────────────────────
  'nav.traces': '追蹤',
  'nav.metrics': '指標',
  'nav.flame-graph': 'Flame Graph',
  'nav.overview': '總覽',
  'nav.events': '事件',

  // ── Signals: Cardinality / APM ───────────────────────────────────────────
  'nav.cardinality': 'Cardinality',
  'nav.apm': 'APM',
  'nav.waterfall-graph': '瀑布圖',
  'nav.related-logs': '相關日誌',
  'nav.red-monitor': 'RED 監控器',
  'nav.traces-alerts': '追蹤警示',
  'nav.exemplars': 'Exemplars',
  'nav.correlations': 'Correlations',
  'nav.service-map': '服務地圖',
  'nav.service-intelligence': '服務智慧分析',
  'nav.dependency-graph': '相依關係圖',

  // ── Signals: Logs ──────────────────────────────────────────────────────────
  'nav.logs': '日誌',
  'nav.logs-discover': '日誌探索',
  'nav.logs-pattern': '日誌模式',
  'nav.logs-pipeline': '日誌管線',
  'nav.logs-stream': '日誌串流',
  'nav.logs-analytics': '日誌分析',
  'nav.logs-alerts': '日誌警示',

  // ── Signals: Metrics / Infrastructure ──────────────────────────────────────
  'nav.metric-explorer': '指標瀏覽器',
  'nav.infrastructure': '基礎架構',
  'nav.infra-overview': '基礎架構總覽',
  'nav.host-map': '主機地圖',
  'nav.vm-cpu': 'VM CPU',
  'nav.vm-memory': 'VM 記憶體',
  'nav.vm-storage': 'VM 儲存',
  'nav.vm-network': 'VM 網路',

  // ── Signals: Agent ─────────────────────────────────────────────────────────
  'nav.agent': 'Agent',
  'nav.agent-monitoring': 'Agent 監控',

  // ── Signals: Kubernetes ────────────────────────────────────────────────────
  'nav.kubernetes': 'Kubernetes',
  'nav.cluster-inventory': '叢集清單',
  'nav.kubernetes-overview': 'Kubernetes 總覽',
  'nav.namespace': 'Namespace',
  'nav.nodes': 'Nodes',
  'nav.pods': 'Pods',
  'nav.hpa-vpa': 'HPA / VPA',
  'nav.deployments': 'Deployments',
  'nav.pv-pvc': 'PV / PVC',
  'nav.services': 'Services',
  'nav.endpoints': 'Endpoints',
  'nav.ingress': 'Ingress',
  'nav.api-server': 'API 伺服器',
  'nav.core-dns': 'Core DNS',
  'nav.topology-explorer': '拓撲瀏覽器',
  'nav.resource-topology': '資源拓撲',
  'nav.service-traffic-map': '服務流量地圖',
  'nav.traffic-analysis': '流量分析',
  'nav.network-policy': '網路原則',
  'nav.helm-releases': 'Helm 發行版本',

  // ── Signals: Cache ─────────────────────────────────────────────────────────
  'nav.cache': '快取',
  'nav.cache-inventory': '快取清單',
  'nav.redis': 'Redis',
  'nav.valkey': 'Valkey',

  // ── Signals: Queue ─────────────────────────────────────────────────────────
  'nav.queue': '佇列',
  'nav.queue-inventory': '佇列清單',
  'nav.nats-core': 'NATS Core',
  'nav.nats-jetstream': 'NATS JetStream',

  // ── Network ────────────────────────────────────────────────────────────────
  'nav.network-overview': '網路總覽',
  'nav.network-inventory': '網路清單',
  'nav.all-devices': '所有裝置',
  'nav.fleet-overview': '機群總覽',
  'nav.register-device': '註冊裝置',
  'nav.network-infrastructure': '網路基礎架構',
  'nav.network-topology': '網路拓撲',
  'nav.vm-network-map': 'VM 網路地圖',
  'nav.kubernetes-network': 'Kubernetes 網路',
  'nav.device-network-snmp': '裝置網路（SNMP）',
  'nav.devices-discovery': '裝置與探索',
  'nav.devices': '裝置',
  'nav.discovery': '探索',
  'nav.sla-report': 'SLA 報表',
  'nav.snmp-traps': 'SNMP Traps',
  'nav.network-firewall': '網路防火牆',
  'nav.firewall-overview': '防火牆總覽',
  'nav.threat-feed': '威脅情資',
  'nav.rule-analytics': '規則分析',
  'nav.ot-industrial': 'OT 工業',
  'nav.industrial-overview': '工業總覽',
  'nav.assets-inventory': '資產清單',
  'nav.tag-browser': '標籤瀏覽器',
  'nav.alarm-console': '警報主控台',
  'nav.purdue-map': 'Purdue 地圖',

  // ── Data Platform ──────────────────────────────────────────────────────────
  'nav.database': '資料庫',
  'nav.database-inventory': '資料庫清單',
  'nav.mysql': 'MySQL',
  'nav.mariadb': 'MariaDB',
  'nav.percona': 'Percona',
  'nav.postgresql': 'PostgreSQL',
  'nav.clickhouse': 'ClickHouse',
  'nav.sqlite3': 'SQLite3',
  'nav.qan': 'QAN',
  'nav.retention': '保留',
  'nav.pii-masking': 'PII 遮罩',

  // ── Synthetic ──────────────────────────────────────────────────────────────
  'nav.uptime': '正常運行時間',
  'nav.status-page': '狀態頁面',
  'nav.rum': 'RUM',
  'nav.sessions': '工作階段',
  'nav.performance': '效能',
  'nav.errors': '錯誤',
  'nav.resources': '資源',

  // ── Operations ─────────────────────────────────────────────────────────────
  'nav.alerts': '警示',
  'nav.alert': '警示',
  'nav.alert-rules': '警示規則',
  'nav.rule-templates': '規則範本',
  'nav.channels': '通道',
  'nav.deliveries': '發送記錄',
  'nav.notification-templates': '範本',
  'nav.notification-settings': '通知設定',
  'nav.incidents': '事故',
  'nav.rca-reports': 'RCA 報告',
  'nav.postmortems': '事後檢討',
  'nav.reports': '報表',
  'nav.reports-lists': '報表清單',
  'nav.reports-schedule': '報表排程',

  // ── Platform ───────────────────────────────────────────────────────────────
  'nav.iam': 'IAM',
  'nav.iam-overview': 'IAM 總覽',
  'nav.users': '使用者',
  'nav.roles': '角色',
  'nav.permissions': '權限',
  'nav.matrix': '矩陣',
  'nav.assignments': '指派',
  'nav.tenancy': '租戶管理',
  'nav.region': '區域',
  'nav.organization': '組織',
  'nav.workspace': '工作區',
  'nav.tenant': '租戶',
  'nav.audit-logs': '稽核日誌',
  'nav.settings': '設定',
  'nav.setup': '設定安裝',
  'nav.api-keys': 'API 金鑰',
  'nav.subscription': '訂閱',
  'nav.account': '帳戶',
  'nav.my-profile': '我的個人檔案',
  'nav.security': '安全性',
  'nav.notification': '通知',
  'nav.preferences': '偏好設定',

  // ── Sidebar chrome (not manifest items) ──────────────────────────────────
  'nav.hide-panel': '隱藏面板',
  'nav.unhide-panel': '顯示面板',
  'nav.flares': '診斷包',
}
