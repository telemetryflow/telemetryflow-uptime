/**
 * Alert Rules Library Types
 * Mirrors backend types for frontend use
 */

export type AlertSeverity = "critical" | "warning" | "info";

/**
 * Alert source type enumeration
 * Defines the data source for alert rules
 */
export enum AlertSourceType {
  UPTIME = "uptime",
  STATUS_PAGE = "status-page",
  CUSTOM = "custom",
}

/**
 * Query language for alert conditions
 */
export enum QueryLanguage {
  CONDITION = "condition",
  TFQL = "tfql",
  PROMQL = "promql",
  ELASTICSEARCH = "elasticsearch",
  SQL = "sql",
}

export type ConditionOperator =
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "eq"
  | "neq"
  | "contains"
  | "not_contains"
  | "regex"
  | "is_null"
  | "is_not_null";

export type ConditionAggregation =
  | "avg"
  | "sum"
  | "min"
  | "max"
  | "count"
  | "rate"
  | "p50"
  | "p90"
  | "p95"
  | "p99"
  | "last";

/**
 * Alert rule category enumeration
 */
export enum RuleCategory {
  UPTIME = "uptime",
  SSL_TLS = "ssl-tls",
  STATUS_PAGE = "status-page",
}

/**
 * Alert condition template
 */
export interface AlertConditionTemplate {
  metric: string;
  aggregation: ConditionAggregation;
  operator: ConditionOperator;
  threshold: number;
  duration: string;
  labels?: Record<string, string>;
}

/**
 * Alert rule template definition
 */
export interface AlertRuleTemplate {
  id: string;
  name: string;
  description: string;
  category: RuleCategory;
  subcategory?: string;
  severity: AlertSeverity;
  conditions: AlertConditionTemplate[];
  evaluationInterval: string;
  forDuration: string;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  runbook?: string;
  enabled: boolean;

  // Query configuration
  sourceType?: AlertSourceType;
  queryLanguage?: QueryLanguage;
  queryTarget?: string;
  tfqlQuery?: string;

  // Prometheus query (for reference)
  promql?: string;

  // Source reference
  source?: {
    name: string;
    url?: string;
  };
}

/**
 * Category metadata
 */
export interface CategoryMetadata {
  id: RuleCategory;
  name: string;
  description: string;
  icon: string;
  exporter?: string;
  documentationUrl?: string;
  ruleCount: number;
}

/**
 * Rule group within a category
 */
export interface RuleGroup {
  id: string;
  name: string;
  description: string;
  rules: AlertRuleTemplate[];
}

/**
 * Complete category definition
 */
export interface AlertRuleCategory {
  metadata: CategoryMetadata;
  groups: RuleGroup[];
}

/**
 * Default threshold values for common metrics
 */
export const DefaultThresholds = {
  // Availability (%)
  AVAILABILITY_WARNING_PERCENT: 99.9,
  AVAILABILITY_CRITICAL_PERCENT: 99,

  // Response time (ms)
  RESPONSE_TIME_WARNING_MS: 1000,
  RESPONSE_TIME_CRITICAL_MS: 3000,

  // SSL (days until expiry)
  SSL_EXPIRY_WARNING_DAYS: 30,
  SSL_EXPIRY_CRITICAL_DAYS: 7,

  // Status page
  OPEN_INCIDENTS_WARNING: 1,
  OPEN_INCIDENTS_CRITICAL: 3,
} as const;

/**
 * Default duration values
 */
export const DefaultDurations = {
  INSTANT: "0s",
  SHORT: "1m",
  MEDIUM: "5m",
  LONG: "15m",
  EXTENDED: "30m",
  HOUR: "1h",
} as const;

/**
 * Default evaluation intervals
 */
export const DefaultIntervals = {
  FAST: "15s",
  NORMAL: "1m",
  SLOW: "5m",
} as const;

/**
 * Category display configuration
 */
export interface CategoryDisplayConfig {
  id: RuleCategory;
  label: string;
  icon: string;
  color: string;
  description: string;
}

/**
 * Category display configurations for UI
 */
export const CategoryDisplayConfigs: CategoryDisplayConfig[] = [
  {
    id: RuleCategory.UPTIME,
    label: "Uptime Monitors",
    icon: "carbon:activity",
    color: "#10b981",
    description: "Availability, response time and outage alerts for uptime monitors",
  },
  {
    id: RuleCategory.SSL_TLS,
    label: "SSL/TLS Certificates",
    icon: "carbon:certificate",
    color: "#f59e0b",
    description: "Certificate expiry alerts for HTTPS monitors",
  },
  {
    id: RuleCategory.STATUS_PAGE,
    label: "Status Pages",
    icon: "carbon:report",
    color: "#6366f1",
    description: "Incident and outage alerts for public status pages",
  },
];
