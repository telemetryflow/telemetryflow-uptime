// =============================================================================
// Icon Constants — centralized icon name references for ALL pages.
// Import from any page:  import { ICONS } from '@/platform/icons/icon-constants'
// Then use:  <TfoIcon :icon="ICONS.DASHBOARD" />
// This prevents typos and makes icon refactoring a single-file change.
// =============================================================================

/** Every icon name used across the platform. Bare names resolve to Carbon;
 *  names in TFO_CUSTOM_NAMES resolve to the custom registry. */
export const ICONS = {
  // ── Navigation domains ──
  AI: 'machine-learning-model',
  VISUALIZATION: 'grid',
  SIGNALS: 'analytics',
  NETWORK: 'network-3',
  DATA: 'data-base',
  SYNTHETIC: 'earth',
  OPERATIONS: 'event-incidents',
  PLATFORM: 'settings',

  // ── AI products ──
  ASK_TFO: 'chat',
  AI_AGENTS: 'bot',
  AI_OBSERVABILITY: 'analytics',
  WATCHDOG: 'warning-alt',
  CORRECTIVE_AI: 'bot',
  PREDICTIVE: 'analytics',
  COST_ANOMALY: 'finance',

  // ── Visualization ──
  DASHBOARD: 'dashboard',
  CUSTOMIZE: 'edit',
  SCREENBOARD: 'grid',
  VARIABLES: 'filter',
  MONITORS: 'alarm-add',
  SLO: 'target',
  DOWNTIME: 'time',
  NOTEBOOK: 'document',

  // ── APM ──
  APM: 'application',
  SERVICE_CATALOG: 'catalog',
  SERVICE_MAP: 'node',
  TRACES: 'rule',
  WATERFALL: 'waterfall',
  FLAME: 'chart-line',
  RELATED_LOGS: 'document',
  ERROR_TRACKING: 'warning-alt',
  RED_MONITOR: 'target',
  EXEMPLARS: 'dot-mark',
  CORRELATIONS: 'link',

  // ── Logs ──
  LOGS: 'document',
  LOGS_DISCOVER: 'search',
  LOGS_PATTERN: 'analytics',
  LOGS_PIPELINE: 'connector',
  LOGS_STREAM: 'list',
  LOGS_ANALYTICS: 'chart-bar',
  SAVED_VIEWS: 'grid',
  GENERATED_METRICS: 'dot-mark',

  // ── Metrics ──
  METRICS: 'analytics',
  METRIC_EXPLORER: 'query',
  EVENTS: 'list',

  // ── Infrastructure ──
  INFRASTRUCTURE: 'cloud-services',
  HOST_MAP: 'grid',
  HOST_LIST: 'list',
  PROCESS: 'cpu',
  VM_CPU: 'cpu',
  VM_MEMORY: 'memory-server',
  VM_STORAGE: 'layer',
  VM_NETWORK: 'network-3',

  // ── Agent ──
  AGENT: 'connector',
  AGENT_MONITORING: 'connector',
  AGENT_SYNC: 'renew',

  // ── Kubernetes ──
  KUBERNETES: 'logo-kubernetes',
  CLUSTER: 'cloud-services',
  NAMESPACE: 'cube',
  NODES: 'node',
  PODS: 'cube-view',
  HPA_VPA: 'meter',
  WORKLOADS: 'layer',
  PV_PVC: 'data-base',
  SERVICES_K8S: 'plug',
  ENDPOINTS: 'node',
  CLUSTER_EVENTS: 'list',
  INGRESS: 'connector',
  API_SERVER: 'api',
  CORE_DNS: 'earth',
  RESOURCE_TOPOLOGY: 'node',
  SERVICE_TRAFFIC_MAP: 'network-3',
  NETWORK_POLICY: 'lock',
  HELM_RELEASES: 'cube',

  // ── UX Monitoring ──
  UX_MONITORING: 'screen',

  // ── Cache ──
  CACHE: 'cache',
  CACHE_INVENTORY: 'cache',
  REDIS: 'cache',
  VALKEY: 'cache',
  MEMCACHE: 'cache',

  // ── Queue ──
  QUEUE: 'queue',
  QUEUE_INVENTORY: 'queue',
  KAFKA: 'queue',
  CONFLUENT_KAFKA: 'queue',
  RABBITMQ: 'queue',
  MQTT: 'queue',
  NATS: 'queue',
  PUB_SUB: 'queue',

  // ── Network ──
  NETWORK_OVERVIEW: 'network-3',
  NETWORK_TOPOLOGY: 'node',
  NETWORK_DISCOVERY: 'node',
  NETWORK_DEVICE: 'computer',
  NETWORK_INTERFACE: 'connector',
  NETWORK_TRAPS: 'list',
  NETWORK_FIREWALL: 'lock',
  VPN: 'lock',
  DNS: 'earth',
  TRAFFIC_ANALYSIS: 'analytics',

  // ── OT Industrial ──
  OT_INDUSTRIAL: 'cpu',
  OT_ASSETS: 'list',
  OT_TAG: 'tag',
  OT_DEVICES: 'computer',
  OT_ALARMS: 'alarm-add',
  OT_PURDUE_MAP: 'network-3',

  // ── Data Platform ──
  DATABASE: 'database',
  DATABASE_INVENTORY: 'database',
  QAN: 'query',
  RETENTION: 'time',
  PII_MASKING: 'lock',

  // ── Synthetic ──
  SYNTHETICS_TEST: 'alarm-add',
  UPTIME: 'target',
  STATUS_PAGE: 'list',
  RUM: 'screen',

  // ── Operations ──
  INCIDENTS: 'warning',
  REPORTS: 'report',
  CLOUD_COST: 'finance',
  ALERTS: 'alarm-add',
  ALERT_RULES: 'rule',
  CHANNELS: 'plug',
  NOTIFICATION_SETTINGS: 'settings',

  // ── IAM ──
  IAM: 'user-profile',
  IAM_OVERVIEW: 'user-profile',
  USERS: 'user-profile',
  ROLES: 'user-role',
  PERMISSIONS: 'checkmark',
  MATRIX: 'grid',
  ASSIGNMENTS: 'user',

  // ── Tenancy ──
  TENANCY: 'enterprise',
  REGION: 'earth',
  ORGANIZATION: 'enterprise',
  WORKSPACE: 'workspace',
  TENANT: 'cloud-services',

  // ── Audit ──
  AUDIT: 'document-attachment',

  // ── Settings ──
  SETTINGS: 'settings-adjust',
  SETUP: 'settings',
  API_KEYS: 'api',
  INTEGRATION: 'plug',

  // ── Account ──
  ACCOUNT: 'user-avatar',
  PROFILE: 'user-avatar',
  SECURITY: 'lock',
  SESSIONS: 'time',
  PREFERENCES: 'settings-adjust',
  NOTIFICATION: 'alarm-add',

  // ── UI actions ──
  SEARCH: 'search',
  MENU: 'menu',
  CLOSE: 'close',
  ADD: 'add',
  EDIT: 'edit',
  DELETE: 'trash-can',
  SAVE: 'save',
  DOWNLOAD: 'download',
  FILTER: 'filter',
  REFRESH: 'renew',
  LOGIN: 'login',
  LOGOUT: 'logout',
  HOME: 'home',
  BACK: 'arrow-left',
  NEXT: 'arrow-right',
  UP: 'arrow-up',
  DOWN: 'arrow-down',
  CHECK: 'checkmark',
  CHECK_CIRCLE: 'checkmark-outline',
  WARNING: 'warning',
  WARNING_ALT: 'warning-alt',
  INFO: 'information',
  IDEA: 'idea',
  TIME: 'time',
  CALENDAR: 'calendar',
  LOCK: 'lock',
  EARTH: 'earth',
  CHEVRON_RIGHT: 'chevron-right',
  CHEVRON_DOWN: 'chevron-down',
  CHEVRON_UP: 'chevron-up',
  PANEL_OPEN: 'side-panel-open',
  PANEL_CLOSE: 'side-panel-close',
  PIN: 'pin-filled',
} as const

/** Type-safe icon name — keys of ICONS. */
export type IconName = keyof typeof ICONS
