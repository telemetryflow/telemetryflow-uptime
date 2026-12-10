/**
 * WAF (Web Application Firewall) Alert Rules
 * Cloudflare, AWS WAF
 *
 * Cloud-managed edge WAF surfaces: enforcement (blocked/threats/DDoS),
 * traffic health, and origin availability.
 */

import type { AlertRuleTemplate, AlertRuleCategory } from "../types";
import { RuleCategory, DefaultDurations, DefaultIntervals } from "../types";

export const CloudflareCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.CLOUDFLARE,
    name: "Cloudflare WAF",
    description:
      "Monitor Cloudflare WAF firewall events, threats, DDoS mitigation, and edge traffic",
    icon: "simple-icons:cloudflare",
    exporter: "cloudflare_exporter",
    documentationUrl: "https://developers.cloudflare.com/waf/analytics/",
    ruleCount: 8,
  },
  groups: [
    { id: "security", name: "Security", description: "WAF enforcement and threat alerts", rules: [] },
    { id: "traffic", name: "Traffic", description: "Edge traffic health alerts", rules: [] },
    { id: "availability", name: "Availability", description: "Origin availability alerts", rules: [] },
  ],
};

export const AwsWafCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.AWS_WAF,
    name: "AWS WAF",
    description:
      "Monitor AWS WAFv2 blocked/allowed/counted requests, rate-based rules, and challenges",
    icon: "simple-icons:amazonwebservices",
    exporter: "cloudwatch_exporter",
    documentationUrl:
      "https://docs.aws.amazon.com/waf/latest/developerguide/monitoring-cloudwatch.html",
    ruleCount: 6,
  },
  groups: [
    { id: "enforcement", name: "Enforcement", description: "Blocking and rule alerts", rules: [] },
    { id: "traffic", name: "Traffic", description: "Traffic health alerts", rules: [] },
  ],
};

const N = DefaultIntervals.NORMAL;
const D = DefaultDurations;

export const WafRules: AlertRuleTemplate[] = [
  // ==================== Cloudflare WAF ====================
  {
    id: "cloudflare-waf-events-spike",
    name: "Cloudflare WAF Events Spike",
    description: "A spike in Cloudflare firewall events indicates an active attack",
    category: RuleCategory.CLOUDFLARE,
    subcategory: "security",
    severity: "warning",
    conditions: [{ metric: "cloudflare_zone_firewall_events_count", aggregation: "rate", operator: "gt", threshold: 100, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "cloudflare" }, annotations: { summary: "Cloudflare WAF events spike (zone {{ $labels.zone }})" },
    promql: "sum by (zone) (rate(cloudflare_zone_firewall_events_count[5m])) > 100", enabled: true, source: { name: "cloudflare" },
  },
  {
    id: "cloudflare-high-threats",
    name: "Cloudflare High Threat Rate",
    description: "Cloudflare is detecting threats at a high rate",
    category: RuleCategory.CLOUDFLARE,
    subcategory: "security",
    severity: "critical",
    conditions: [{ metric: "cloudflare_zone_threats_total", aggregation: "rate", operator: "gt", threshold: 200, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "cloudflare" }, annotations: { summary: "Cloudflare high threat rate" },
    promql: "sum by (zone) (rate(cloudflare_zone_threats_total[5m])) > 200", enabled: true, source: { name: "cloudflare" },
  },
  {
    id: "cloudflare-ddos-mitigation-active",
    name: "Cloudflare DDoS Mitigation Active",
    description: "Cloudflare L7 DDoS mitigation is actively defending the zone",
    category: RuleCategory.CLOUDFLARE,
    subcategory: "security",
    severity: "critical",
    conditions: [{ metric: "cloudflare_zone_ddos_mitigation_active", aggregation: "max", operator: "gt", threshold: 0, duration: D.SHORT }],
    evaluationInterval: N, forDuration: D.SHORT,
    labels: { component: "cloudflare" }, annotations: { summary: "Cloudflare DDoS mitigation active" },
    promql: "max by (zone) (cloudflare_zone_ddos_mitigation_active) > 0", enabled: true, source: { name: "cloudflare" },
  },
  {
    id: "cloudflare-rate-limit-triggered",
    name: "Cloudflare Rate Limit Triggered",
    description: "Cloudflare rate-limiting rules are blocking requests frequently",
    category: RuleCategory.CLOUDFLARE,
    subcategory: "security",
    severity: "warning",
    conditions: [{ metric: "cloudflare_zone_ratelimit_events_count", aggregation: "rate", operator: "gt", threshold: 50, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "cloudflare" }, annotations: { summary: "Cloudflare rate limit triggered" },
    promql: "sum by (zone) (rate(cloudflare_zone_ratelimit_events_count[5m])) > 50", enabled: true, source: { name: "cloudflare" },
  },
  {
    id: "cloudflare-high-error-rate",
    name: "Cloudflare High Edge Error Rate",
    description: "Cloudflare edge is returning 5xx responses at a high rate",
    category: RuleCategory.CLOUDFLARE,
    subcategory: "traffic",
    severity: "warning",
    conditions: [{ metric: "cloudflare_zone_requests_status_5xx_ratio", aggregation: "avg", operator: "gt", threshold: 5, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "cloudflare" }, annotations: { summary: "Cloudflare high edge error rate" },
    promql: "sum by (zone) (rate(cloudflare_zone_requests_status{status=~\"5..\"}[5m])) / sum by (zone) (rate(cloudflare_zone_requests_status[5m])) * 100 > 5", enabled: true, source: { name: "cloudflare" },
  },
  {
    id: "cloudflare-low-cache-hit-ratio",
    name: "Cloudflare Low Cache Hit Ratio",
    description: "Cloudflare cache hit ratio is low, increasing origin load",
    category: RuleCategory.CLOUDFLARE,
    subcategory: "traffic",
    severity: "info",
    conditions: [{ metric: "cloudflare_zone_cache_hit_ratio", aggregation: "avg", operator: "lt", threshold: 70, duration: D.LONG }],
    evaluationInterval: N, forDuration: D.LONG,
    labels: { component: "cloudflare" }, annotations: { summary: "Cloudflare low cache hit ratio" },
    promql: "cloudflare_zone_cache_hit_ratio < 70", enabled: true, source: { name: "cloudflare" },
  },
  {
    id: "cloudflare-bandwidth-spike",
    name: "Cloudflare Bandwidth Spike",
    description: "Cloudflare zone bandwidth has spiked unusually high",
    category: RuleCategory.CLOUDFLARE,
    subcategory: "traffic",
    severity: "info",
    conditions: [{ metric: "cloudflare_zone_bandwidth_total", aggregation: "rate", operator: "gt", threshold: 1000000000, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "cloudflare" }, annotations: { summary: "Cloudflare bandwidth spike" },
    promql: "sum by (zone) (rate(cloudflare_zone_bandwidth_total[5m])) > 1000000000", enabled: true, source: { name: "cloudflare" },
  },
  {
    id: "cloudflare-origin-5xx-high",
    name: "Cloudflare Origin 5xx High",
    description: "Cloudflare origin is returning 5xx errors at a high rate",
    category: RuleCategory.CLOUDFLARE,
    subcategory: "availability",
    severity: "critical",
    conditions: [{ metric: "cloudflare_zone_origin_status_5xx_ratio", aggregation: "avg", operator: "gt", threshold: 5, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "cloudflare" }, annotations: { summary: "Cloudflare origin 5xx high" },
    promql: "sum by (zone) (rate(cloudflare_zone_origin_status{status=~\"5..\"}[5m])) / sum by (zone) (rate(cloudflare_zone_origin_status[5m])) * 100 > 5", enabled: true, source: { name: "cloudflare" },
  },

  // ==================== AWS WAF ====================
  {
    id: "aws-waf-high-blocked-requests",
    name: "AWS WAF High Blocked Requests",
    description: "AWS WAF is blocking requests at a high rate",
    category: RuleCategory.AWS_WAF,
    subcategory: "enforcement",
    severity: "warning",
    conditions: [{ metric: "aws_wafv2_blocked_requests_sum", aggregation: "sum", operator: "gt", threshold: 100, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "aws-waf" }, annotations: { summary: "AWS WAF high blocked requests (webacl {{ $labels.web_acl }})" },
    promql: "sum by (web_acl) (rate(aws_wafv2_blocked_requests_sum[5m])) > 100", enabled: true, source: { name: "cloudwatch_exporter" },
  },
  {
    id: "aws-waf-blocked-spike",
    name: "AWS WAF Blocked Request Spike",
    description: "A sharp spike in AWS WAF blocked requests indicates an active attack",
    category: RuleCategory.AWS_WAF,
    subcategory: "enforcement",
    severity: "critical",
    conditions: [{ metric: "aws_wafv2_blocked_requests_sum", aggregation: "sum", operator: "gt", threshold: 1000, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "aws-waf" }, annotations: { summary: "AWS WAF blocked request spike" },
    promql: "sum by (web_acl) (rate(aws_wafv2_blocked_requests_sum[5m])) > 1000", enabled: true, source: { name: "cloudwatch_exporter" },
  },
  {
    id: "aws-waf-rate-based-rule-triggered",
    name: "AWS WAF Rate-Based Rule Triggered",
    description: "An AWS WAF rate-based rule is actively blocking a client",
    category: RuleCategory.AWS_WAF,
    subcategory: "enforcement",
    severity: "warning",
    conditions: [{ metric: "aws_wafv2_blocked_requests_sum", aggregation: "sum", operator: "gt", threshold: 0, duration: D.MEDIUM, labels: { rule: "rate-based" } }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "aws-waf" }, annotations: { summary: "AWS WAF rate-based rule triggered" },
    promql: "sum by (web_acl, rule) (rate(aws_wafv2_blocked_requests_sum{rule=~\".*[Rr]ate.*\"}[5m])) > 0", enabled: true, source: { name: "cloudwatch_exporter" },
  },
  {
    id: "aws-waf-captcha-challenges-high",
    name: "AWS WAF CAPTCHA Challenges High",
    description: "AWS WAF is issuing CAPTCHA challenges at a high rate",
    category: RuleCategory.AWS_WAF,
    subcategory: "enforcement",
    severity: "info",
    conditions: [{ metric: "aws_wafv2_captcha_requests_sum", aggregation: "sum", operator: "gt", threshold: 50, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "aws-waf" }, annotations: { summary: "AWS WAF CAPTCHA challenges high" },
    promql: "sum by (web_acl) (rate(aws_wafv2_captcha_requests_sum[5m])) > 50", enabled: true, source: { name: "cloudwatch_exporter" },
  },
  {
    id: "aws-waf-counted-requests-high",
    name: "AWS WAF Counted Requests High",
    description: "AWS WAF count-mode rules are matching a high rate of requests (tuning needed)",
    category: RuleCategory.AWS_WAF,
    subcategory: "traffic",
    severity: "info",
    conditions: [{ metric: "aws_wafv2_counted_requests_sum", aggregation: "sum", operator: "gt", threshold: 500, duration: D.LONG }],
    evaluationInterval: N, forDuration: D.LONG,
    labels: { component: "aws-waf" }, annotations: { summary: "AWS WAF counted requests high" },
    promql: "sum by (web_acl) (rate(aws_wafv2_counted_requests_sum[5m])) > 500", enabled: true, source: { name: "cloudwatch_exporter" },
  },
  {
    id: "aws-waf-allowed-requests-drop",
    name: "AWS WAF Allowed Requests Drop",
    description: "AWS WAF allowed request throughput has dropped sharply, indicating possible overblocking or outage",
    category: RuleCategory.AWS_WAF,
    subcategory: "traffic",
    severity: "warning",
    conditions: [{ metric: "aws_wafv2_allowed_requests_sum", aggregation: "sum", operator: "lt", threshold: 1, duration: D.LONG }],
    evaluationInterval: N, forDuration: D.LONG,
    labels: { component: "aws-waf" }, annotations: { summary: "AWS WAF allowed requests drop" },
    promql: "sum by (web_acl) (rate(aws_wafv2_allowed_requests_sum[5m])) < 1", enabled: true, source: { name: "cloudwatch_exporter" },
  },
];

export const WafCategories: AlertRuleCategory[] = [
  CloudflareCategory,
  AwsWafCategory,
];

// Populate category groups with their rules
WafCategories.forEach((cat) => {
  const categoryRules = WafRules.filter((r) => r.category === cat.metadata.id);
  cat.groups.forEach((group) => {
    group.rules = categoryRules.filter((rule) => rule.subcategory === group.id);
  });
});
