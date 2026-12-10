// =============================================================================
// i18n ロケール — 日本語 (JA) — ナビゲーション (サイドバー + トップバータイトル + パンくず)
// =============================================================================
// キーは navKey()（`platform/navigation/nav-i18n.ts`）で英語ラベルから生成されたスラッグです。
// 同一ラベルは 1 つのキーを共有します (DRY)。
// これは正となるキーセット (en) をミラーします。すべてのロケールはこの完全なキーを一致させます。

export default {
  // ── Domains ────────────────────────────────────────────────────────────────
  'nav.ai': 'AI',
  'nav.visualization': '可視化',
  'nav.signals': 'シグナル',
  'nav.network': 'ネットワーク',
  'nav.data-platform': 'データプラットフォーム',
  'nav.synthetic': '合成監視',
  'nav.operations': 'オペレーション',
  'nav.platform': 'プラットフォーム',

  // ── AI ───────────────────────────────────────────────────────────────────
  'nav.ask-tfo-assistant': 'TFO-Assistant に質問',
  'nav.ai-agents': 'AI エージェント',
  'nav.ai-observ': 'AI オブザーバビリティ',
  'nav.playground': 'プレイグラウンド',
  'nav.datasets': 'データセット',
  'nav.evaluations': '評価',
  'nav.ai-monitors': 'AI モニター',
  'nav.agent-registry': 'エージェントレジストリ',

  // ── Visualization ──────────────────────────────────────────────────────────
  'nav.dashboards': 'ダッシュボード',
  'nav.dashboard-overview': 'ダッシュボード概要',

  // ── Signals: shared ──────────────────────────────────────────────────────
  'nav.traces': 'トレース',
  'nav.metrics': 'メトリクス',
  'nav.flame-graph': 'Flame Graph',
  'nav.overview': '概要',
  'nav.events': 'イベント',

  // ── Signals: Cardinality / APM ───────────────────────────────────────────
  'nav.cardinality': 'Cardinality',
  'nav.apm': 'APM',
  'nav.waterfall-graph': 'ウォーターフォールグラフ',
  'nav.related-logs': '関連ログ',
  'nav.red-monitor': 'RED モニター',
  'nav.traces-alerts': 'トレースアラート',
  'nav.exemplars': 'Exemplars',
  'nav.correlations': 'Correlations',
  'nav.service-map': 'サービスマップ',
  'nav.service-intelligence': 'サービスインテリジェンス',
  'nav.dependency-graph': '依存関係グラフ',

  // ── Signals: Logs ──────────────────────────────────────────────────────────
  'nav.logs': 'ログ',
  'nav.logs-discover': 'ログ探索',
  'nav.logs-pattern': 'ログパターン',
  'nav.logs-pipeline': 'ログパイプライン',
  'nav.logs-stream': 'ログストリーム',
  'nav.logs-analytics': 'ログ分析',
  'nav.logs-alerts': 'ログアラート',

  // ── Signals: Metrics / Infrastructure ──────────────────────────────────────
  'nav.metric-explorer': 'メトリクスエクスプローラー',
  'nav.infrastructure': 'インフラストラクチャ',
  'nav.infra-overview': 'インフラ概要',
  'nav.host-map': 'ホストマップ',
  'nav.vm-cpu': 'VM CPU',
  'nav.vm-memory': 'VM メモリ',
  'nav.vm-storage': 'VM ストレージ',
  'nav.vm-network': 'VM ネットワーク',

  // ── Signals: Agent ─────────────────────────────────────────────────────────
  'nav.agent': 'Agent',
  'nav.agent-monitoring': 'Agent モニタリング',

  // ── Signals: Kubernetes ────────────────────────────────────────────────────
  'nav.kubernetes': 'Kubernetes',
  'nav.cluster-inventory': 'クラスターインベントリ',
  'nav.kubernetes-overview': 'Kubernetes 概要',
  'nav.namespace': 'Namespace',
  'nav.nodes': 'Nodes',
  'nav.pods': 'Pods',
  'nav.hpa-vpa': 'HPA / VPA',
  'nav.deployments': 'Deployments',
  'nav.pv-pvc': 'PV / PVC',
  'nav.services': 'Services',
  'nav.endpoints': 'Endpoints',
  'nav.ingress': 'Ingress',
  'nav.api-server': 'API サーバー',
  'nav.core-dns': 'Core DNS',
  'nav.topology-explorer': 'トポロジーエクスプローラー',
  'nav.resource-topology': 'リソーストポロジー',
  'nav.service-traffic-map': 'サービストラフィックマップ',
  'nav.traffic-analysis': 'トラフィック分析',
  'nav.network-policy': 'ネットワークポリシー',
  'nav.helm-releases': 'Helm リリース',

  // ── Signals: Cache ─────────────────────────────────────────────────────────
  'nav.cache': 'キャッシュ',
  'nav.cache-inventory': 'キャッシュインベントリ',
  'nav.redis': 'Redis',
  'nav.valkey': 'Valkey',

  // ── Signals: Queue ─────────────────────────────────────────────────────────
  'nav.queue': 'キュー',
  'nav.queue-inventory': 'キューインベントリ',
  'nav.nats-core': 'NATS Core',
  'nav.nats-jetstream': 'NATS JetStream',

  // ── Network ────────────────────────────────────────────────────────────────
  'nav.network-overview': 'ネットワーク概要',
  'nav.network-inventory': 'ネットワークインベントリ',
  'nav.all-devices': 'すべてのデバイス',
  'nav.fleet-overview': 'フリート概要',
  'nav.register-device': 'デバイス登録',
  'nav.network-infrastructure': 'ネットワークインフラストラクチャ',
  'nav.network-topology': 'ネットワークトポロジー',
  'nav.vm-network-map': 'VM ネットワークマップ',
  'nav.kubernetes-network': 'Kubernetes ネットワーク',
  'nav.device-network-snmp': 'デバイスネットワーク (SNMP)',
  'nav.devices-discovery': 'デバイスと探索',
  'nav.devices': 'デバイス',
  'nav.discovery': '探索',
  'nav.sla-report': 'SLA レポート',
  'nav.snmp-traps': 'SNMP トラップ',
  'nav.network-firewall': 'ネットワークファイアウォール',
  'nav.firewall-overview': 'ファイアウォール概要',
  'nav.threat-feed': '脅威フィード',
  'nav.rule-analytics': 'ルール分析',
  'nav.ot-industrial': 'OT 産業',
  'nav.industrial-overview': '産業概要',
  'nav.assets-inventory': '資産インベントリ',
  'nav.tag-browser': 'タグブラウザー',
  'nav.alarm-console': 'アラームコンソール',
  'nav.purdue-map': 'Purdue マップ',

  // ── Data Platform ──────────────────────────────────────────────────────────
  'nav.database': 'データベース',
  'nav.database-inventory': 'データベースインベントリ',
  'nav.mysql': 'MySQL',
  'nav.mariadb': 'MariaDB',
  'nav.percona': 'Percona',
  'nav.postgresql': 'PostgreSQL',
  'nav.clickhouse': 'ClickHouse',
  'nav.sqlite3': 'SQLite3',
  'nav.qan': 'QAN',
  'nav.retention': '保持',
  'nav.pii-masking': 'PII マスキング',

  // ── Synthetic ──────────────────────────────────────────────────────────────
  'nav.uptime': '稼働時間',
  'nav.status-page': 'ステータスページ',
  'nav.rum': 'RUM',
  'nav.sessions': 'セッション',
  'nav.performance': 'パフォーマンス',
  'nav.errors': 'エラー',
  'nav.resources': 'リソース',

  // ── Operations ─────────────────────────────────────────────────────────────
  'nav.alerts': 'アラート',
  'nav.alert': 'アラート',
  'nav.alert-rules': 'アラートルール',
  'nav.rule-templates': 'ルールテンプレート',
  'nav.channels': 'チャンネル',
  'nav.deliveries': '配信',
  'nav.notification-templates': 'テンプレート',
  'nav.notification-settings': '通知設定',
  'nav.incidents': 'インシデント',
  'nav.rca-reports': 'RCA レポート',
  'nav.postmortems': 'ポストモーテム',
  'nav.reports': 'レポート',
  'nav.reports-lists': 'レポート一覧',
  'nav.reports-schedule': 'レポートスケジュール',

  // ── Platform ───────────────────────────────────────────────────────────────
  'nav.iam': 'IAM',
  'nav.iam-overview': 'IAM 概要',
  'nav.users': 'ユーザー',
  'nav.roles': 'ロール',
  'nav.permissions': '権限',
  'nav.matrix': 'マトリクス',
  'nav.assignments': '割り当て',
  'nav.tenancy': 'テナンシー',
  'nav.region': 'リージョン',
  'nav.organization': '組織',
  'nav.workspace': 'ワークスペース',
  'nav.tenant': 'テナント',
  'nav.audit-logs': '監査ログ',
  'nav.settings': '設定',
  'nav.setup': 'セットアップ',
  'nav.api-keys': 'API キー',
  'nav.subscription': 'サブスクリプション',
  'nav.account': 'アカウント',
  'nav.my-profile': 'マイプロフィール',
  'nav.security': 'セキュリティ',
  'nav.notification': '通知',
  'nav.preferences': '環境設定',

  // ── Sidebar chrome (not manifest items) ──────────────────────────────────
  'nav.hide-panel': 'パネルを隠す',
  'nav.unhide-panel': 'パネルを表示',
  'nav.flares': 'フレア',
}
