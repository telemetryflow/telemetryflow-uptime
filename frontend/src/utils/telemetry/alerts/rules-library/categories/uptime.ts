/**
 * Uptime + SSL/TLS alert rule templates.
 * Mirrors backend `rules-library/categories/uptime` (evaluated against `uptime_checks`).
 *
 * Metrics (computed per monitor; the worst monitor drives the rule):
 *   - uptime_monitors_down         monitors whose latest check failed
 *   - uptime_availability_percent  lowest availability (%) in the window
 *   - uptime_response_time_ms      slowest average response time (ms) in the window
 *   - ssl_days_remaining           fewest days until a certificate expires
 */

import type { AlertRuleTemplate, AlertRuleCategory } from "../types";
import {
  RuleCategory,
  AlertSourceType,
  DefaultDurations,
  DefaultIntervals,
  DefaultThresholds,
} from "../types";

const SOURCE = { name: "TelemetryFlow Uptime" };

export const UptimeCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.UPTIME,
    name: "Uptime Monitors",
    description: "Availability, response time and outage alerts for uptime monitors",
    icon: "carbon:activity",
    ruleCount: 5,
  },
  groups: [
    { id: "availability", name: "Availability", description: "Monitor down / availability alerts", rules: [] },
    { id: "performance", name: "Performance", description: "Response time alerts", rules: [] },
  ],
};

export const UptimeRules: AlertRuleTemplate[] = [
  {
    id: "uptime-monitor-down",
    name: "Monitor Down",
    description: "At least one monitor's latest check failed",
    category: RuleCategory.UPTIME,
    subcategory: "availability",
    severity: "critical",
    sourceType: AlertSourceType.UPTIME,
    conditions: [
      { metric: "uptime_monitors_down", aggregation: "last", operator: "gt", threshold: 0, duration: DefaultDurations.SHORT },
    ],
    evaluationInterval: "30s",
    forDuration: DefaultDurations.SHORT,
    labels: { component: "uptime", type: "availability" },
    annotations: {
      summary: "Monitor {{ $labels.monitor }} is down",
      description: "{{ $value }} monitor(s) failed their latest check",
    },
    enabled: true,
    source: SOURCE,
  },
  {
    id: "uptime-availability-warning",
    name: "Availability Below 99.9%",
    description: "A monitor's availability dropped below 99.9% in the evaluation window",
    category: RuleCategory.UPTIME,
    subcategory: "availability",
    severity: "warning",
    sourceType: AlertSourceType.UPTIME,
    conditions: [
      {
        metric: "uptime_availability_percent",
        aggregation: "min",
        operator: "lt",
        threshold: DefaultThresholds.AVAILABILITY_WARNING_PERCENT,
        duration: DefaultDurations.MEDIUM,
      },
    ],
    evaluationInterval: DefaultIntervals.NORMAL,
    forDuration: DefaultDurations.MEDIUM,
    labels: { component: "uptime", type: "availability" },
    annotations: {
      summary: "Availability degraded on {{ $labels.monitor }}",
      description: "Availability is {{ $value }}%",
    },
    enabled: true,
    source: SOURCE,
  },
  {
    id: "uptime-availability-critical",
    name: "Availability Below 99%",
    description: "A monitor's availability dropped below 99% in the evaluation window",
    category: RuleCategory.UPTIME,
    subcategory: "availability",
    severity: "critical",
    sourceType: AlertSourceType.UPTIME,
    conditions: [
      {
        metric: "uptime_availability_percent",
        aggregation: "min",
        operator: "lt",
        threshold: DefaultThresholds.AVAILABILITY_CRITICAL_PERCENT,
        duration: DefaultDurations.MEDIUM,
      },
    ],
    evaluationInterval: DefaultIntervals.NORMAL,
    forDuration: DefaultDurations.MEDIUM,
    labels: { component: "uptime", type: "availability" },
    annotations: {
      summary: "Availability critically low on {{ $labels.monitor }}",
      description: "Availability is {{ $value }}%",
    },
    enabled: true,
    source: SOURCE,
  },
  {
    id: "uptime-response-time-high",
    name: "High Response Time",
    description: "A monitor's average response time exceeded 1000 ms",
    category: RuleCategory.UPTIME,
    subcategory: "performance",
    severity: "warning",
    sourceType: AlertSourceType.UPTIME,
    conditions: [
      {
        metric: "uptime_response_time_ms",
        aggregation: "max",
        operator: "gt",
        threshold: DefaultThresholds.RESPONSE_TIME_WARNING_MS,
        duration: DefaultDurations.MEDIUM,
      },
    ],
    evaluationInterval: DefaultIntervals.NORMAL,
    forDuration: DefaultDurations.MEDIUM,
    labels: { component: "uptime", type: "performance" },
    annotations: {
      summary: "Slow responses on {{ $labels.monitor }}",
      description: "Average response time is {{ $value }} ms",
    },
    enabled: true,
    source: SOURCE,
  },
  {
    id: "uptime-response-time-critical",
    name: "Very High Response Time",
    description: "A monitor's average response time exceeded 3000 ms",
    category: RuleCategory.UPTIME,
    subcategory: "performance",
    severity: "critical",
    sourceType: AlertSourceType.UPTIME,
    conditions: [
      {
        metric: "uptime_response_time_ms",
        aggregation: "max",
        operator: "gt",
        threshold: DefaultThresholds.RESPONSE_TIME_CRITICAL_MS,
        duration: DefaultDurations.MEDIUM,
      },
    ],
    evaluationInterval: DefaultIntervals.NORMAL,
    forDuration: DefaultDurations.MEDIUM,
    labels: { component: "uptime", type: "performance" },
    annotations: {
      summary: "Very slow responses on {{ $labels.monitor }}",
      description: "Average response time is {{ $value }} ms",
    },
    enabled: true,
    source: SOURCE,
  },
];

export const SSLTLSCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.SSL_TLS,
    name: "SSL/TLS Certificates",
    description: "Certificate expiry alerts for HTTPS monitors",
    icon: "carbon:certificate",
    ruleCount: 3,
  },
  groups: [
    { id: "expiry", name: "Expiry", description: "Certificate expiry alerts", rules: [] },
  ],
};

export const SSLTLSRules: AlertRuleTemplate[] = [
  {
    id: "ssl-certificate-expiry-30days",
    name: "SSL Certificate Expiring in 30 Days",
    description: "A monitored certificate expires within 30 days",
    category: RuleCategory.SSL_TLS,
    subcategory: "expiry",
    severity: "warning",
    sourceType: AlertSourceType.UPTIME,
    conditions: [
      {
        metric: "ssl_days_remaining",
        aggregation: "last",
        operator: "lt",
        threshold: DefaultThresholds.SSL_EXPIRY_WARNING_DAYS,
        duration: DefaultDurations.SHORT,
      },
    ],
    evaluationInterval: DefaultIntervals.SLOW,
    forDuration: DefaultDurations.SHORT,
    labels: { component: "ssl", type: "expiry" },
    annotations: {
      summary: "SSL certificate expiring soon on {{ $labels.monitor }}",
      description: "Certificate expires in {{ $value }} days",
    },
    enabled: true,
    source: SOURCE,
  },
  {
    id: "ssl-certificate-expiry-7days",
    name: "SSL Certificate Expiring in 7 Days",
    description: "A monitored certificate expires within 7 days",
    category: RuleCategory.SSL_TLS,
    subcategory: "expiry",
    severity: "critical",
    sourceType: AlertSourceType.UPTIME,
    conditions: [
      {
        metric: "ssl_days_remaining",
        aggregation: "last",
        operator: "lt",
        threshold: DefaultThresholds.SSL_EXPIRY_CRITICAL_DAYS,
        duration: DefaultDurations.SHORT,
      },
    ],
    evaluationInterval: DefaultIntervals.SLOW,
    forDuration: DefaultDurations.SHORT,
    labels: { component: "ssl", type: "expiry" },
    annotations: {
      summary: "SSL certificate expiring very soon on {{ $labels.monitor }}",
      description: "Certificate expires in {{ $value }} days",
    },
    enabled: true,
    source: SOURCE,
  },
  {
    id: "ssl-certificate-expired",
    name: "SSL Certificate Expired",
    description: "A monitored certificate has expired",
    category: RuleCategory.SSL_TLS,
    subcategory: "expiry",
    severity: "critical",
    sourceType: AlertSourceType.UPTIME,
    conditions: [
      { metric: "ssl_days_remaining", aggregation: "last", operator: "lte", threshold: 0, duration: DefaultDurations.SHORT },
    ],
    evaluationInterval: DefaultIntervals.SLOW,
    forDuration: DefaultDurations.SHORT,
    labels: { component: "ssl", type: "expiry" },
    annotations: {
      summary: "SSL certificate expired on {{ $labels.monitor }}",
      description: "Certificate has expired",
    },
    enabled: true,
    source: SOURCE,
  },
];
