// =============================================================================
// Локаль i18n — Русский (RU) — Навигация (боковая панель + заголовок топбара + хлебные крошки)
// =============================================================================
// Ключи — это слаги, выведенные из английской метки через navKey() в
// `platform/navigation/nav-i18n.ts`. Одинаковые метки используют один ключ (DRY).
// Это НАБОР-ИСТОЧНИК истины; каждая другая локаль повторяет эти же ключи.

export default {
  // ── Домены ────────────────────────────────────────────────────────────────
  'nav.ai': 'AI',
  'nav.visualization': 'Визуализация',
  'nav.signals': 'Сигналы',
  'nav.network': 'Сеть',
  'nav.data-platform': 'Платформа данных',
  'nav.synthetic': 'Синтетика',
  'nav.operations': 'Операции',
  'nav.platform': 'Платформа',

  // ── AI ───────────────────────────────────────────────────────────────────
  'nav.ask-tfo-assistant': 'Спросить TFO-Assistant',
  'nav.ai-agents': 'AI-агенты',
  'nav.ai-observ': 'AI-наблюдаемость',
  'nav.playground': 'Песочница',
  'nav.datasets': 'Наборы данных',
  'nav.evaluations': 'Оценки',
  'nav.ai-monitors': 'AI-мониторы',
  'nav.agent-registry': 'Реестр агентов',

  // ── Visualization ──────────────────────────────────────────────────────────
  'nav.dashboards': 'Дашборды',
  'nav.dashboard-overview': 'Обзор дашборда',

  // ── Signals: shared ──────────────────────────────────────────────────────
  'nav.traces': 'Трассировки',
  'nav.metrics': 'Метрики',
  'nav.flame-graph': 'Flame Graph',
  'nav.overview': 'Обзор',
  'nav.events': 'События',

  // ── Signals: Cardinality / APM ───────────────────────────────────────────
  'nav.cardinality': 'Cardinality',
  'nav.apm': 'APM',
  'nav.waterfall-graph': 'Каскадный график',
  'nav.related-logs': 'Связанные логи',
  'nav.red-monitor': 'RED Monitor',
  'nav.traces-alerts': 'Оповещения трассировок',
  'nav.exemplars': 'Exemplars',
  'nav.correlations': 'Correlations',
  'nav.service-map': 'Карта сервисов',
  'nav.service-intelligence': 'Аналитика сервисов',
  'nav.dependency-graph': 'Граф зависимостей',

  // ── Signals: Logs ──────────────────────────────────────────────────────────
  'nav.logs': 'Логи',
  'nav.logs-discover': 'Обзор логов',
  'nav.logs-pattern': 'Шаблоны логов',
  'nav.logs-pipeline': 'Конвейер логов',
  'nav.logs-stream': 'Поток логов',
  'nav.logs-analytics': 'Аналитика логов',
  'nav.logs-alerts': 'Оповещения логов',

  // ── Signals: Metrics / Infrastructure ──────────────────────────────────────
  'nav.metric-explorer': 'Обозреватель метрик',
  'nav.infrastructure': 'Инфраструктура',
  'nav.infra-overview': 'Обзор инфраструктуры',
  'nav.host-map': 'Карта хостов',
  'nav.vm-cpu': 'ЦП VM',
  'nav.vm-memory': 'Память VM',
  'nav.vm-storage': 'Хранилище VM',
  'nav.vm-network': 'Сеть VM',

  // ── Signals: Agent ─────────────────────────────────────────────────────────
  'nav.agent': 'Agent',
  'nav.agent-monitoring': 'Мониторинг Agent',

  // ── Signals: Kubernetes ────────────────────────────────────────────────────
  'nav.kubernetes': 'Kubernetes',
  'nav.cluster-inventory': 'Инвентарь кластеров',
  'nav.kubernetes-overview': 'Обзор Kubernetes',
  'nav.namespace': 'Namespace',
  'nav.nodes': 'Nodes',
  'nav.pods': 'Pods',
  'nav.hpa-vpa': 'HPA / VPA',
  'nav.deployments': 'Deployments',
  'nav.pv-pvc': 'PV / PVC',
  'nav.services': 'Services',
  'nav.endpoints': 'Endpoints',
  'nav.ingress': 'Ingress',
  'nav.api-server': 'API-сервер',
  'nav.core-dns': 'Core DNS',
  'nav.topology-explorer': 'Обозреватель топологии',
  'nav.resource-topology': 'Топология ресурсов',
  'nav.service-traffic-map': 'Карта трафика сервисов',
  'nav.traffic-analysis': 'Анализ трафика',
  'nav.network-policy': 'Сетевая политика',
  'nav.helm-releases': 'Релизы Helm',

  // ── Signals: Cache ─────────────────────────────────────────────────────────
  'nav.cache': 'Кэш',
  'nav.cache-inventory': 'Инвентарь кэша',
  'nav.redis': 'Redis',
  'nav.valkey': 'Valkey',

  // ── Signals: Queue ─────────────────────────────────────────────────────────
  'nav.queue': 'Очередь',
  'nav.queue-inventory': 'Инвентарь очередей',
  'nav.nats-core': 'NATS Core',
  'nav.nats-jetstream': 'NATS JetStream',

  // ── Network ────────────────────────────────────────────────────────────────
  'nav.network-overview': 'Обзор сети',
  'nav.network-inventory': 'Инвентарь сети',
  'nav.all-devices': 'Все устройства',
  'nav.fleet-overview': 'Обзор парка',
  'nav.register-device': 'Регистрация устройства',
  'nav.network-infrastructure': 'Сетевая инфраструктура',
  'nav.network-topology': 'Топология сети',
  'nav.vm-network-map': 'Карта сети VM',
  'nav.kubernetes-network': 'Сеть Kubernetes',
  'nav.device-network-snmp': 'Сеть устройств (SNMP)',
  'nav.devices-discovery': 'Устройства и обнаружение',
  'nav.devices': 'Устройства',
  'nav.discovery': 'Обнаружение',
  'nav.sla-report': 'Отчёт SLA',
  'nav.snmp-traps': 'SNMP-ловушки',
  'nav.network-firewall': 'Сетевой межсетевой экран',
  'nav.firewall-overview': 'Обзор межсетевого экрана',
  'nav.threat-feed': 'Лента угроз',
  'nav.rule-analytics': 'Аналитика правил',
  'nav.ot-industrial': 'OT-промышленность',
  'nav.industrial-overview': 'Обзор промышленности',
  'nav.assets-inventory': 'Инвентарь активов',
  'nav.tag-browser': 'Обозреватель тегов',
  'nav.alarm-console': 'Консоль аварий',
  'nav.purdue-map': 'Карта Purdue',

  // ── Data Platform ──────────────────────────────────────────────────────────
  'nav.database': 'База данных',
  'nav.database-inventory': 'Инвентарь баз данных',
  'nav.mysql': 'MySQL',
  'nav.mariadb': 'MariaDB',
  'nav.percona': 'Percona',
  'nav.postgresql': 'PostgreSQL',
  'nav.clickhouse': 'ClickHouse',
  'nav.sqlite3': 'SQLite3',
  'nav.qan': 'QAN',
  'nav.retention': 'Хранение',
  'nav.pii-masking': 'Маскирование PII',

  // ── Synthetic ──────────────────────────────────────────────────────────────
  'nav.uptime': 'Доступность',
  'nav.status-page': 'Страница статуса',
  'nav.rum': 'RUM',
  'nav.sessions': 'Сессии',
  'nav.performance': 'Производительность',
  'nav.errors': 'Ошибки',
  'nav.resources': 'Ресурсы',

  // ── Operations ─────────────────────────────────────────────────────────────
  'nav.alerts': 'Оповещения',
  'nav.alert': 'Оповещение',
  'nav.alert-rules': 'Правила оповещений',
  'nav.rule-templates': 'Шаблоны правил',
  'nav.channels': 'Каналы',
  'nav.deliveries': 'Доставки',
  'nav.notification-templates': 'Шаблоны',
  'nav.notification-settings': 'Настройки уведомлений',
  'nav.incidents': 'Инциденты',
  'nav.rca-reports': 'Отчёты RCA',
  'nav.postmortems': 'Постмортемы',
  'nav.reports': 'Отчёты',
  'nav.reports-lists': 'Списки отчётов',
  'nav.reports-schedule': 'Расписание отчётов',

  // ── Platform ───────────────────────────────────────────────────────────────
  'nav.iam': 'IAM',
  'nav.iam-overview': 'Обзор IAM',
  'nav.users': 'Пользователи',
  'nav.roles': 'Роли',
  'nav.permissions': 'Разрешения',
  'nav.matrix': 'Матрица',
  'nav.assignments': 'Назначения',
  'nav.tenancy': 'Аренда',
  'nav.region': 'Регион',
  'nav.organization': 'Организация',
  'nav.workspace': 'Рабочая область',
  'nav.tenant': 'Арендатор',
  'nav.audit-logs': 'Журналы аудита',
  'nav.settings': 'Настройки',
  'nav.setup': 'Настройка',
  'nav.api-keys': 'API-ключи',
  'nav.subscription': 'Подписка',
  'nav.account': 'Аккаунт',
  'nav.my-profile': 'Мой профиль',
  'nav.security': 'Безопасность',
  'nav.notification': 'Уведомление',
  'nav.preferences': 'Параметры',

  // ── Sidebar chrome (not manifest items) ──────────────────────────────────
  'nav.hide-panel': 'Скрыть панель',
  'nav.unhide-panel': 'Показать панель',
  'nav.flares': 'Флейры',
}
