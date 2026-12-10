/**
 * Uptime alert rule templates (evaluated against ClickHouse `uptime_checks`).
 *
 * Metrics (all computed per monitor; the worst monitor drives the rule and is
 * exposed as the `monitor` / `monitor_id` labels):
 *   - uptime_monitors_down         number of monitors whose latest check failed
 *   - uptime_availability_percent  lowest availability (%) in the window
 *   - uptime_response_time_ms      slowest average response time (ms) in the window
 *   - ssl_days_remaining           fewest days until a certificate expires
 */

import {
  AlertRuleCategory,
  AlertRuleTemplate,
  AlertSourceType,
  DefaultDurations,
  DefaultThresholds,
  RuleCategory,
} from "../../types";
import { AlertRuleBuilder } from "../../utils/rule-builder";
import { ConditionBuilder } from "../../utils/condition-builder";

const SOURCE = "TelemetryFlow Uptime";

// ====================== UPTIME ======================
export const UptimeCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.UPTIME,
    name: "Uptime Monitors",
    description: "Availability, response time and outage alerts for uptime monitors",
    icon: "mdi:heart-pulse",
    ruleCount: 5,
  },
  groups: [
    { id: "availability", name: "Availability", description: "Monitor down / availability alerts", rules: [] },
    { id: "performance", name: "Performance", description: "Response time alerts", rules: [] },
  ],
};

export const UptimeRules: AlertRuleTemplate[] = [
  AlertRuleBuilder.create("uptime-monitor-down")
    .name("Monitor Down")
    .description("At least one monitor's latest check failed")
    .category(RuleCategory.UPTIME, "availability")
    .severity("critical")
    .sourceType(AlertSourceType.UPTIME)
    .evaluationInterval("30s")
    .forDuration(DefaultDurations.SHORT)
    .condition(
      ConditionBuilder.create()
        .metric("uptime_monitors_down")
        .last()
        .gt(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "uptime", type: "availability" })
    .annotations({
      summary: "Monitor {{ $labels.monitor }} is down",
      description: "{{ $value }} monitor(s) failed their latest check",
    })
    .source(SOURCE)
    .build(),

  AlertRuleBuilder.create("uptime-availability-warning")
    .name("Availability Below 99.9%")
    .description("A monitor's availability dropped below 99.9% in the evaluation window")
    .category(RuleCategory.UPTIME, "availability")
    .severity("warning")
    .sourceType(AlertSourceType.UPTIME)
    .condition(
      ConditionBuilder.create()
        .metric("uptime_availability_percent")
        .min()
        .lt(DefaultThresholds.AVAILABILITY_WARNING_PERCENT)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "uptime", type: "availability" })
    .annotations({
      summary: "Availability degraded on {{ $labels.monitor }}",
      description: "Availability is {{ $value }}%",
    })
    .source(SOURCE)
    .build(),

  AlertRuleBuilder.create("uptime-availability-critical")
    .name("Availability Below 99%")
    .description("A monitor's availability dropped below 99% in the evaluation window")
    .category(RuleCategory.UPTIME, "availability")
    .severity("critical")
    .sourceType(AlertSourceType.UPTIME)
    .condition(
      ConditionBuilder.create()
        .metric("uptime_availability_percent")
        .min()
        .lt(DefaultThresholds.AVAILABILITY_CRITICAL_PERCENT)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "uptime", type: "availability" })
    .annotations({
      summary: "Availability critically low on {{ $labels.monitor }}",
      description: "Availability is {{ $value }}%",
    })
    .source(SOURCE)
    .build(),

  AlertRuleBuilder.create("uptime-response-time-high")
    .name("High Response Time")
    .description("A monitor's average response time exceeded 1000 ms")
    .category(RuleCategory.UPTIME, "performance")
    .severity("warning")
    .sourceType(AlertSourceType.UPTIME)
    .condition(
      ConditionBuilder.create()
        .metric("uptime_response_time_ms")
        .avg()
        .gt(DefaultThresholds.RESPONSE_TIME_WARNING_MS)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "uptime", type: "latency" })
    .annotations({
      summary: "Slow responses on {{ $labels.monitor }}",
      description: "Average response time is {{ $value }} ms",
    })
    .source(SOURCE)
    .build(),

  AlertRuleBuilder.create("uptime-response-time-critical")
    .name("Very High Response Time")
    .description("A monitor's average response time exceeded 3000 ms")
    .category(RuleCategory.UPTIME, "performance")
    .severity("critical")
    .sourceType(AlertSourceType.UPTIME)
    .condition(
      ConditionBuilder.create()
        .metric("uptime_response_time_ms")
        .avg()
        .gt(DefaultThresholds.RESPONSE_TIME_CRITICAL_MS)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "uptime", type: "latency" })
    .annotations({
      summary: "Very slow responses on {{ $labels.monitor }}",
      description: "Average response time is {{ $value }} ms",
    })
    .source(SOURCE)
    .build(),
];

// ====================== SSL/TLS ======================
export const SSLTLSCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.SSL_TLS,
    name: "SSL/TLS Certificates",
    description: "Certificate expiry alerts for HTTPS monitors",
    icon: "mdi:certificate",
    ruleCount: 3,
  },
  groups: [
    { id: "expiry", name: "Expiry", description: "Certificate expiry alerts", rules: [] },
  ],
};

export const SSLTLSRules: AlertRuleTemplate[] = [
  AlertRuleBuilder.create("ssl-certificate-expiry-30days")
    .name("SSL Certificate Expiring in 30 Days")
    .description("A monitored certificate expires within 30 days")
    .category(RuleCategory.SSL_TLS, "expiry")
    .severity("warning")
    .sourceType(AlertSourceType.UPTIME)
    .evaluationInterval("5m")
    .condition(
      ConditionBuilder.create()
        .metric("ssl_days_remaining")
        .last()
        .lt(DefaultThresholds.SSL_EXPIRY_WARNING_DAYS)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "ssl", type: "expiry" })
    .annotations({
      summary: "SSL certificate expiring soon on {{ $labels.monitor }}",
      description: "Certificate expires in {{ $value }} days",
    })
    .source(SOURCE)
    .build(),

  AlertRuleBuilder.create("ssl-certificate-expiry-7days")
    .name("SSL Certificate Expiring in 7 Days")
    .description("A monitored certificate expires within 7 days")
    .category(RuleCategory.SSL_TLS, "expiry")
    .severity("critical")
    .sourceType(AlertSourceType.UPTIME)
    .evaluationInterval("5m")
    .condition(
      ConditionBuilder.create()
        .metric("ssl_days_remaining")
        .last()
        .lt(DefaultThresholds.SSL_EXPIRY_CRITICAL_DAYS)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "ssl", type: "expiry" })
    .annotations({
      summary: "SSL certificate expiring very soon on {{ $labels.monitor }}",
      description: "Certificate expires in {{ $value }} days",
    })
    .source(SOURCE)
    .build(),

  AlertRuleBuilder.create("ssl-certificate-expired")
    .name("SSL Certificate Expired")
    .description("A monitored certificate has expired")
    .category(RuleCategory.SSL_TLS, "expiry")
    .severity("critical")
    .sourceType(AlertSourceType.UPTIME)
    .evaluationInterval("5m")
    .condition(
      ConditionBuilder.create()
        .metric("ssl_days_remaining")
        .last()
        .lte(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "ssl", type: "expiry" })
    .annotations({
      summary: "SSL certificate expired on {{ $labels.monitor }}",
      description: "Certificate has expired",
    })
    .source(SOURCE)
    .build(),
];
