/**
 * Alert Rules Library Types
 */

export type AlertSeverity = "critical" | "warning" | "info";

/**
 * Alert source type enumeration
 * Defines the data source for alert rules (TFO-Uptime scope).
 */
export enum AlertSourceType {
  UPTIME = "uptime",
  STATUS_PAGE = "status-page",
  CUSTOM = "custom",
}

/**
 * Query language for alert conditions — only condition-based rules.
 */
export enum QueryLanguage {
  CONDITION = "condition",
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
  // Uptime monitors
  UPTIME = "uptime",
  SSL_TLS = "ssl-tls",

  // Status pages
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
  sourceType: AlertSourceType;
  queryLanguage?: QueryLanguage;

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
 * Default threshold values for common uptime / status-page metrics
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
