// =============================================================================
// i18n 로케일 — 한국어 (KO) — 내비게이션 (사이드바 + 상단바 제목 + 브레드크럼)
// =============================================================================
// 키는 `platform/navigation/nav-i18n.ts`의 navKey()를 통해 영문 라벨에서
// 파생된 슬러그입니다. 동일한 라벨은 하나의 키를 공유합니다 (DRY).
// 이 파일이 원본(SOURCE-OF-TRUTH) 집합이며, 다른 모든 로케일은 이 키를 그대로 미러링합니다.

export default {
  // ── Domains ────────────────────────────────────────────────────────────────
  'nav.ai': 'AI',
  'nav.visualization': '시각화',
  'nav.signals': '시그널',
  'nav.network': '네트워크',
  'nav.data-platform': '데이터 플랫폼',
  'nav.synthetic': '신세틱',
  'nav.operations': '운영',
  'nav.platform': '플랫폼',

  // ── AI ───────────────────────────────────────────────────────────────────
  'nav.ask-tfo-assistant': 'TFO 어시스턴트에게 질문',
  'nav.ai-agents': 'AI 에이전트',
  'nav.ai-observ': 'AI 옵저버빌리티',
  'nav.playground': '플레이그라운드',
  'nav.datasets': '데이터셋',
  'nav.evaluations': '평가',
  'nav.ai-monitors': 'AI 모니터',
  'nav.agent-registry': '에이전트 레지스트리',

  // ── Visualization ──────────────────────────────────────────────────────────
  'nav.dashboards': '대시보드',
  'nav.dashboard-overview': '대시보드 개요',

  // ── Signals: shared ──────────────────────────────────────────────────────
  'nav.traces': '트레이스',
  'nav.metrics': '메트릭',
  'nav.flame-graph': 'Flame Graph',
  'nav.overview': '개요',
  'nav.events': '이벤트',

  // ── Signals: Cardinality / APM ───────────────────────────────────────────
  'nav.cardinality': 'Cardinality',
  'nav.apm': 'APM',
  'nav.waterfall-graph': '워터폴 그래프',
  'nav.related-logs': '관련 로그',
  'nav.red-monitor': 'RED 모니터',
  'nav.traces-alerts': '트레이스 알림',
  'nav.exemplars': 'Exemplars',
  'nav.correlations': 'Correlations',
  'nav.service-map': '서비스 맵',
  'nav.service-intelligence': '서비스 인텔리전스',
  'nav.dependency-graph': '의존성 그래프',

  // ── Signals: Logs ──────────────────────────────────────────────────────────
  'nav.logs': '로그',
  'nav.logs-discover': '로그 탐색',
  'nav.logs-pattern': '로그 패턴',
  'nav.logs-pipeline': '로그 파이프라인',
  'nav.logs-stream': '로그 스트림',
  'nav.logs-analytics': '로그 분석',
  'nav.logs-alerts': '로그 알림',

  // ── Signals: Metrics / Infrastructure ──────────────────────────────────────
  'nav.metric-explorer': '메트릭 탐색기',
  'nav.infrastructure': '인프라',
  'nav.infra-overview': '인프라 개요',
  'nav.host-map': '호스트 맵',
  'nav.vm-cpu': 'VM CPU',
  'nav.vm-memory': 'VM 메모리',
  'nav.vm-storage': 'VM 스토리지',
  'nav.vm-network': 'VM 네트워크',

  // ── Signals: Agent ─────────────────────────────────────────────────────────
  'nav.agent': 'Agent',
  'nav.agent-monitoring': 'Agent 모니터링',

  // ── Signals: Kubernetes ────────────────────────────────────────────────────
  'nav.kubernetes': 'Kubernetes',
  'nav.cluster-inventory': '클러스터 인벤토리',
  'nav.kubernetes-overview': 'Kubernetes 개요',
  'nav.namespace': 'Namespace',
  'nav.nodes': 'Nodes',
  'nav.pods': 'Pods',
  'nav.hpa-vpa': 'HPA / VPA',
  'nav.deployments': 'Deployments',
  'nav.pv-pvc': 'PV / PVC',
  'nav.services': 'Services',
  'nav.endpoints': 'Endpoints',
  'nav.ingress': 'Ingress',
  'nav.api-server': 'API 서버',
  'nav.core-dns': 'Core DNS',
  'nav.topology-explorer': '토폴로지 탐색기',
  'nav.resource-topology': '리소스 토폴로지',
  'nav.service-traffic-map': '서비스 트래픽 맵',
  'nav.traffic-analysis': '트래픽 분석',
  'nav.network-policy': '네트워크 정책',
  'nav.helm-releases': 'Helm 릴리스',

  // ── Signals: Cache ─────────────────────────────────────────────────────────
  'nav.cache': '캐시',
  'nav.cache-inventory': '캐시 인벤토리',
  'nav.redis': 'Redis',
  'nav.valkey': 'Valkey',

  // ── Signals: Queue ─────────────────────────────────────────────────────────
  'nav.queue': '큐',
  'nav.queue-inventory': '큐 인벤토리',
  'nav.nats-core': 'NATS Core',
  'nav.nats-jetstream': 'NATS JetStream',

  // ── Network ────────────────────────────────────────────────────────────────
  'nav.network-overview': '네트워크 개요',
  'nav.network-inventory': '네트워크 인벤토리',
  'nav.all-devices': '전체 장치',
  'nav.fleet-overview': '플릿 개요',
  'nav.register-device': '장치 등록',
  'nav.network-infrastructure': '네트워크 인프라',
  'nav.network-topology': '네트워크 토폴로지',
  'nav.vm-network-map': 'VM 네트워크 맵',
  'nav.kubernetes-network': 'Kubernetes 네트워크',
  'nav.device-network-snmp': '장치 네트워크 (SNMP)',
  'nav.devices-discovery': '장치 및 검색',
  'nav.devices': '장치',
  'nav.discovery': '검색',
  'nav.sla-report': 'SLA 보고서',
  'nav.snmp-traps': 'SNMP 트랩',
  'nav.network-firewall': '네트워크 방화벽',
  'nav.firewall-overview': '방화벽 개요',
  'nav.threat-feed': '위협 피드',
  'nav.rule-analytics': '규칙 분석',
  'nav.ot-industrial': 'OT 산업',
  'nav.industrial-overview': '산업 개요',
  'nav.assets-inventory': '자산 인벤토리',
  'nav.tag-browser': '태그 브라우저',
  'nav.alarm-console': '알람 콘솔',
  'nav.purdue-map': 'Purdue 맵',

  // ── Data Platform ──────────────────────────────────────────────────────────
  'nav.database': '데이터베이스',
  'nav.database-inventory': '데이터베이스 인벤토리',
  'nav.mysql': 'MySQL',
  'nav.mariadb': 'MariaDB',
  'nav.percona': 'Percona',
  'nav.postgresql': 'PostgreSQL',
  'nav.clickhouse': 'ClickHouse',
  'nav.sqlite3': 'SQLite3',
  'nav.qan': 'QAN',
  'nav.retention': '보존',
  'nav.pii-masking': 'PII 마스킹',

  // ── Synthetic ──────────────────────────────────────────────────────────────
  'nav.uptime': '업타임',
  'nav.status-page': '상태 페이지',
  'nav.rum': 'RUM',
  'nav.sessions': '세션',
  'nav.performance': '성능',
  'nav.errors': '오류',
  'nav.resources': '리소스',

  // ── Operations ─────────────────────────────────────────────────────────────
  'nav.alerts': '알림',
  'nav.alert': '알림',
  'nav.alert-rules': '알림 규칙',
  'nav.rule-templates': '규칙 템플릿',
  'nav.channels': '채널',
  'nav.deliveries': '전송 내역',
  'nav.notification-templates': '템플릿',
  'nav.notification-settings': '알림 설정',
  'nav.incidents': '인시던트',
  'nav.rca-reports': 'RCA 보고서',
  'nav.postmortems': '포스트모템',
  'nav.reports': '보고서',
  'nav.reports-lists': '보고서 목록',
  'nav.reports-schedule': '보고서 일정',

  // ── Platform ───────────────────────────────────────────────────────────────
  'nav.iam': 'IAM',
  'nav.iam-overview': 'IAM 개요',
  'nav.users': '사용자',
  'nav.roles': '역할',
  'nav.permissions': '권한',
  'nav.matrix': '매트릭스',
  'nav.assignments': '할당',
  'nav.tenancy': '테넌시',
  'nav.region': '리전',
  'nav.organization': '조직',
  'nav.workspace': '워크스페이스',
  'nav.tenant': '테넌트',
  'nav.audit-logs': '감사 로그',
  'nav.settings': '설정',
  'nav.setup': '셋업',
  'nav.api-keys': 'API 키',
  'nav.subscription': '구독',
  'nav.account': '계정',
  'nav.my-profile': '내 프로필',
  'nav.security': '보안',
  'nav.notification': '알림',
  'nav.preferences': '기본 설정',

  // ── Sidebar chrome (not manifest items) ──────────────────────────────────
  'nav.hide-panel': '패널 숨기기',
  'nav.unhide-panel': '패널 표시',
  'nav.flares': '플레어',
}
