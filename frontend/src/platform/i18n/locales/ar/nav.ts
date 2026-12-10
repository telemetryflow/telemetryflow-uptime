// =============================================================================
// i18n Locale — العربية (AR) — التنقّل (الشريط الجانبي + عنوان الشريط العلوي + مسار التنقّل)
// =============================================================================
// المفاتيح عبارة عن slugs مشتقّة من التسمية الإنجليزية عبر navKey() في
// `platform/navigation/nav-i18n.ts`. التسميات المتطابقة تتشارك مفتاحًا واحدًا (DRY).
// هذه هي المجموعة المرجعية (مصدر الحقيقة)؛ كل لغة أخرى تطابق هذه المفاتيح تمامًا.

export default {
  // ── النطاقات ────────────────────────────────────────────────────────────────
  'nav.ai': 'AI',
  'nav.visualization': 'التصور المرئي',
  'nav.signals': 'الإشارات',
  'nav.network': 'الشبكة',
  'nav.data-platform': 'منصة البيانات',
  'nav.synthetic': 'الاصطناعي',
  'nav.operations': 'العمليات',
  'nav.platform': 'المنصة',

  // ── AI ───────────────────────────────────────────────────────────────────
  'nav.ask-tfo-assistant': 'اسأل مساعد TFO',
  'nav.ai-agents': 'وكلاء AI',
  'nav.ai-observ': 'مراقبة AI',
  'nav.playground': 'ساحة التجربة',
  'nav.datasets': 'مجموعات البيانات',
  'nav.evaluations': 'التقييمات',
  'nav.ai-monitors': 'مراقبات AI',
  'nav.agent-registry': 'سجل الوكلاء',

  // ── التصور المرئي ──────────────────────────────────────────────────────────
  'nav.dashboards': 'لوحات المعلومات',
  'nav.dashboard-overview': 'نظرة عامة على لوحة المعلومات',

  // ── الإشارات: مشترك ──────────────────────────────────────────────────────
  'nav.traces': 'التتبعات',
  'nav.metrics': 'المقاييس',
  'nav.flame-graph': 'Flame Graph',
  'nav.overview': 'نظرة عامة',
  'nav.events': 'الأحداث',

  // ── الإشارات: Cardinality / APM ───────────────────────────────────────────
  'nav.cardinality': 'Cardinality',
  'nav.apm': 'APM',
  'nav.waterfall-graph': 'مخطط الشلال',
  'nav.related-logs': 'السجلات ذات الصلة',
  'nav.red-monitor': 'مراقب RED',
  'nav.traces-alerts': 'تنبيهات التتبعات',
  'nav.exemplars': 'Exemplars',
  'nav.correlations': 'Correlations',
  'nav.service-map': 'خريطة الخدمات',
  'nav.service-intelligence': 'ذكاء الخدمات',
  'nav.dependency-graph': 'مخطط التبعيات',

  // ── الإشارات: السجلات ──────────────────────────────────────────────────────
  'nav.logs': 'السجلات',
  'nav.logs-discover': 'استكشاف السجلات',
  'nav.logs-pattern': 'أنماط السجلات',
  'nav.logs-pipeline': 'خط معالجة السجلات',
  'nav.logs-stream': 'تدفق السجلات',
  'nav.logs-analytics': 'تحليلات السجلات',
  'nav.logs-alerts': 'تنبيهات السجلات',

  // ── الإشارات: المقاييس / البنية التحتية ──────────────────────────────────────
  'nav.metric-explorer': 'مستكشف المقاييس',
  'nav.infrastructure': 'البنية التحتية',
  'nav.infra-overview': 'نظرة عامة على البنية التحتية',
  'nav.host-map': 'خريطة المضيفين',
  'nav.vm-cpu': 'معالج VM',
  'nav.vm-memory': 'ذاكرة VM',
  'nav.vm-storage': 'تخزين VM',
  'nav.vm-network': 'شبكة VM',

  // ── الإشارات: Agent ─────────────────────────────────────────────────────────
  'nav.agent': 'Agent',
  'nav.agent-monitoring': 'مراقبة Agent',

  // ── الإشارات: Kubernetes ────────────────────────────────────────────────────
  'nav.kubernetes': 'Kubernetes',
  'nav.cluster-inventory': 'جرد العناقيد',
  'nav.kubernetes-overview': 'نظرة عامة على Kubernetes',
  'nav.namespace': 'Namespace',
  'nav.nodes': 'Nodes',
  'nav.pods': 'Pods',
  'nav.hpa-vpa': 'HPA / VPA',
  'nav.deployments': 'Deployments',
  'nav.pv-pvc': 'PV / PVC',
  'nav.services': 'Services',
  'nav.endpoints': 'Endpoints',
  'nav.ingress': 'Ingress',
  'nav.api-server': 'خادم API',
  'nav.core-dns': 'Core DNS',
  'nav.topology-explorer': 'مستكشف الطوبولوجيا',
  'nav.resource-topology': 'طوبولوجيا الموارد',
  'nav.service-traffic-map': 'خريطة حركة الخدمات',
  'nav.traffic-analysis': 'تحليل حركة المرور',
  'nav.network-policy': 'سياسة الشبكة',
  'nav.helm-releases': 'إصدارات Helm',

  // ── الإشارات: Cache ─────────────────────────────────────────────────────────
  'nav.cache': 'التخزين المؤقت',
  'nav.cache-inventory': 'جرد التخزين المؤقت',
  'nav.redis': 'Redis',
  'nav.valkey': 'Valkey',

  // ── الإشارات: Queue ─────────────────────────────────────────────────────────
  'nav.queue': 'قائمة الانتظار',
  'nav.queue-inventory': 'جرد قوائم الانتظار',
  'nav.nats-core': 'NATS Core',
  'nav.nats-jetstream': 'NATS JetStream',

  // ── الشبكة ────────────────────────────────────────────────────────────────
  'nav.network-overview': 'نظرة عامة على الشبكة',
  'nav.network-inventory': 'جرد الشبكة',
  'nav.all-devices': 'كل الأجهزة',
  'nav.fleet-overview': 'نظرة عامة على الأسطول',
  'nav.register-device': 'تسجيل جهاز',
  'nav.network-infrastructure': 'البنية التحتية للشبكة',
  'nav.network-topology': 'طوبولوجيا الشبكة',
  'nav.vm-network-map': 'خريطة شبكة VM',
  'nav.kubernetes-network': 'شبكة Kubernetes',
  'nav.device-network-snmp': 'شبكة الأجهزة (SNMP)',
  'nav.devices-discovery': 'الأجهزة والاكتشاف',
  'nav.devices': 'الأجهزة',
  'nav.discovery': 'الاكتشاف',
  'nav.sla-report': 'تقرير SLA',
  'nav.snmp-traps': 'مصائد SNMP',
  'nav.network-firewall': 'جدار حماية الشبكة',
  'nav.firewall-overview': 'نظرة عامة على جدار الحماية',
  'nav.threat-feed': 'موجز التهديدات',
  'nav.rule-analytics': 'تحليلات القواعد',
  'nav.ot-industrial': 'OT الصناعي',
  'nav.industrial-overview': 'نظرة عامة صناعية',
  'nav.assets-inventory': 'جرد الأصول',
  'nav.tag-browser': 'متصفح الوسوم',
  'nav.alarm-console': 'وحدة تحكم الإنذارات',
  'nav.purdue-map': 'خريطة Purdue',

  // ── منصة البيانات ──────────────────────────────────────────────────────────
  'nav.database': 'قاعدة البيانات',
  'nav.database-inventory': 'جرد قواعد البيانات',
  'nav.mysql': 'MySQL',
  'nav.mariadb': 'MariaDB',
  'nav.percona': 'Percona',
  'nav.postgresql': 'PostgreSQL',
  'nav.clickhouse': 'ClickHouse',
  'nav.sqlite3': 'SQLite3',
  'nav.qan': 'QAN',
  'nav.retention': 'الاحتفاظ',
  'nav.pii-masking': 'إخفاء PII',

  // ── الاصطناعي ──────────────────────────────────────────────────────────────
  'nav.uptime': 'وقت التشغيل',
  'nav.status-page': 'صفحة الحالة',
  'nav.rum': 'RUM',
  'nav.sessions': 'الجلسات',
  'nav.performance': 'الأداء',
  'nav.errors': 'الأخطاء',
  'nav.resources': 'الموارد',

  // ── العمليات ─────────────────────────────────────────────────────────────
  'nav.alerts': 'التنبيهات',
  'nav.alert': 'تنبيه',
  'nav.alert-rules': 'قواعد التنبيه',
  'nav.rule-templates': 'قوالب القواعد',
  'nav.channels': 'القنوات',
  'nav.deliveries': 'عمليات الإرسال',
  'nav.notification-templates': 'القوالب',
  'nav.notification-settings': 'إعدادات الإشعارات',
  'nav.incidents': 'الحوادث',
  'nav.rca-reports': 'تقارير RCA',
  'nav.postmortems': 'تقارير ما بعد الحادث',
  'nav.reports': 'التقارير',
  'nav.reports-lists': 'قوائم التقارير',
  'nav.reports-schedule': 'جدولة التقارير',

  // ── المنصة ───────────────────────────────────────────────────────────────
  'nav.iam': 'IAM',
  'nav.iam-overview': 'نظرة عامة على IAM',
  'nav.users': 'المستخدمون',
  'nav.roles': 'الأدوار',
  'nav.permissions': 'الأذونات',
  'nav.matrix': 'المصفوفة',
  'nav.assignments': 'التعيينات',
  'nav.tenancy': 'الاستئجار',
  'nav.region': 'المنطقة',
  'nav.organization': 'المؤسسة',
  'nav.workspace': 'مساحة العمل',
  'nav.tenant': 'المستأجر',
  'nav.audit-logs': 'سجلات التدقيق',
  'nav.settings': 'الإعدادات',
  'nav.setup': 'الإعداد',
  'nav.api-keys': 'مفاتيح API',
  'nav.subscription': 'الاشتراك',
  'nav.account': 'الحساب',
  'nav.my-profile': 'ملفي الشخصي',
  'nav.security': 'الأمان',
  'nav.notification': 'الإشعارات',
  'nav.preferences': 'التفضيلات',

  // ── عناصر الشريط الجانبي (ليست عناصر من الـ manifest) ──────────────────────────────
  'nav.hide-panel': 'إخفاء اللوحة',
  'nav.unhide-panel': 'إظهار اللوحة',
  'nav.flares': 'الحُزَم التشخيصية',
}
