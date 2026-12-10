/**
 * NGINX NGFW / App Protect WAF Alert Rules
 * Covers the NGINX Next-Gen Firewall (App Protect WAF + DoS) surface:
 * availability, WAF enforcement, traffic health, and resource saturation.
 */

import type { AlertRuleTemplate, AlertRuleCategory } from "../types";
import { RuleCategory, DefaultDurations, DefaultIntervals } from "../types";

export const NginxNgfwCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.NGINX_NGFW,
    name: "NGINX NGFW",
    description:
      "Monitor NGINX Next-Gen Firewall (App Protect WAF/DoS) enforcement, traffic, and health",
    icon: "simple-icons:nginx",
    exporter: "nginx-app-protect-exporter",
    documentationUrl:
      "https://docs.nginx.com/nginx-app-protect-waf/monitoring/",
    ruleCount: 9,
  },
  groups: [
    { id: "availability", name: "Availability", description: "Firewall availability alerts", rules: [] },
    { id: "waf", name: "WAF Enforcement", description: "WAF blocking and attack alerts", rules: [] },
    { id: "traffic", name: "Traffic", description: "Traffic health alerts", rules: [] },
    { id: "resources", name: "Resources", description: "Resource saturation alerts", rules: [] },
  ],
};

const N = DefaultIntervals.NORMAL;
const D = DefaultDurations;

export const NginxNgfwRules: AlertRuleTemplate[] = [
  // ==================== Availability ====================
  {
    id: "nginx-ngfw-down",
    name: "NGINX NGFW Down",
    description: "NGINX App Protect enforcer is down or not reporting",
    category: RuleCategory.NGINX_NGFW,
    subcategory: "availability",
    severity: "critical",
    conditions: [{ metric: "nginx_app_protect_up", aggregation: "last", operator: "eq", threshold: 0, duration: D.SHORT }],
    evaluationInterval: N, forDuration: D.SHORT,
    labels: { component: "nginx-ngfw" }, annotations: { summary: "NGINX NGFW down (instance {{ $labels.instance }})" },
    promql: "nginx_app_protect_up == 0", enabled: true, source: { name: "nginx-app-protect" },
  },
  {
    id: "nginx-ngfw-config-load-failed",
    name: "NGINX NGFW Policy Load Failed",
    description: "NGINX App Protect failed to load or compile a security policy",
    category: RuleCategory.NGINX_NGFW,
    subcategory: "availability",
    severity: "warning",
    conditions: [{ metric: "nginx_app_protect_policy_load_success", aggregation: "last", operator: "eq", threshold: 0, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "nginx-ngfw" }, annotations: { summary: "NGINX NGFW policy load failed" },
    promql: "nginx_app_protect_policy_load_success == 0", enabled: true, source: { name: "nginx-app-protect" },
  },

  // ==================== WAF Enforcement ====================
  {
    id: "nginx-ngfw-high-blocked-requests",
    name: "NGINX NGFW High Blocked Request Rate",
    description: "NGINX App Protect is blocking requests at a high rate",
    category: RuleCategory.NGINX_NGFW,
    subcategory: "waf",
    severity: "warning",
    conditions: [{ metric: "nginx_app_protect_requests_blocked_total", aggregation: "rate", operator: "gt", threshold: 10, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "nginx-ngfw" }, annotations: { summary: "NGINX NGFW high blocked request rate" },
    promql: "sum(rate(nginx_app_protect_requests_blocked_total[5m])) > 10", enabled: true, source: { name: "nginx-app-protect" },
  },
  {
    id: "nginx-ngfw-attack-signatures-spike",
    name: "NGINX NGFW Attack Signature Spike",
    description: "A spike in matched attack signatures indicates an active attack",
    category: RuleCategory.NGINX_NGFW,
    subcategory: "waf",
    severity: "critical",
    conditions: [{ metric: "nginx_app_protect_attack_signatures_matched_total", aggregation: "rate", operator: "gt", threshold: 50, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "nginx-ngfw" }, annotations: { summary: "NGINX NGFW attack signature spike" },
    promql: "sum(rate(nginx_app_protect_attack_signatures_matched_total[5m])) > 50", enabled: true, source: { name: "nginx-app-protect" },
  },
  {
    id: "nginx-ngfw-dos-mitigation-active",
    name: "NGINX NGFW DoS Mitigation Active",
    description: "NGINX App Protect DoS mitigation is actively defending against an attack",
    category: RuleCategory.NGINX_NGFW,
    subcategory: "waf",
    severity: "critical",
    conditions: [{ metric: "nginx_app_protect_dos_mitigation_active", aggregation: "max", operator: "gt", threshold: 0, duration: D.SHORT }],
    evaluationInterval: N, forDuration: D.SHORT,
    labels: { component: "nginx-ngfw" }, annotations: { summary: "NGINX NGFW DoS mitigation active" },
    promql: "max(nginx_app_protect_dos_mitigation_active) > 0", enabled: true, source: { name: "nginx-app-protect" },
  },

  // ==================== Traffic ====================
  {
    id: "nginx-ngfw-high-5xx-rate",
    name: "NGINX NGFW High 5xx Error Rate",
    description: "NGINX is returning 5xx responses at a high rate behind the firewall",
    category: RuleCategory.NGINX_NGFW,
    subcategory: "traffic",
    severity: "critical",
    conditions: [{ metric: "nginx_http_requests_5xx_ratio", aggregation: "avg", operator: "gt", threshold: 5, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "nginx-ngfw" }, annotations: { summary: "NGINX NGFW high 5xx error rate" },
    promql: "sum(rate(nginx_http_requests_total{status=~\"5..\"}[5m])) / sum(rate(nginx_http_requests_total[5m])) * 100 > 5", enabled: true, source: { name: "nginx-app-protect" },
  },
  {
    id: "nginx-ngfw-high-request-latency",
    name: "NGINX NGFW High Request Latency",
    description: "Request processing latency (p99) through the firewall is high",
    category: RuleCategory.NGINX_NGFW,
    subcategory: "traffic",
    severity: "warning",
    conditions: [{ metric: "nginx_app_protect_request_latency_ms", aggregation: "p99", operator: "gt", threshold: 500, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "nginx-ngfw" }, annotations: { summary: "NGINX NGFW high request latency" },
    promql: "histogram_quantile(0.99, sum(rate(nginx_app_protect_request_latency_ms_bucket[5m])) by (le)) > 500", enabled: true, source: { name: "nginx-app-protect" },
  },

  // ==================== Resources ====================
  {
    id: "nginx-ngfw-high-cpu",
    name: "NGINX NGFW High CPU Usage",
    description: "NGINX App Protect enforcer CPU usage is high",
    category: RuleCategory.NGINX_NGFW,
    subcategory: "resources",
    severity: "warning",
    conditions: [{ metric: "nginx_app_protect_cpu_percent", aggregation: "avg", operator: "gt", threshold: 85, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "nginx-ngfw" }, annotations: { summary: "NGINX NGFW high CPU usage" },
    promql: "nginx_app_protect_cpu_percent > 85", enabled: true, source: { name: "nginx-app-protect" },
  },
  {
    id: "nginx-ngfw-high-memory",
    name: "NGINX NGFW High Memory Usage",
    description: "NGINX App Protect enforcer memory usage is high",
    category: RuleCategory.NGINX_NGFW,
    subcategory: "resources",
    severity: "warning",
    conditions: [{ metric: "nginx_app_protect_memory_percent", aggregation: "avg", operator: "gt", threshold: 90, duration: D.MEDIUM }],
    evaluationInterval: N, forDuration: D.MEDIUM,
    labels: { component: "nginx-ngfw" }, annotations: { summary: "NGINX NGFW high memory usage" },
    promql: "nginx_app_protect_memory_percent > 90", enabled: true, source: { name: "nginx-app-protect" },
  },
];

export const NginxNgfwCategories: AlertRuleCategory[] = [NginxNgfwCategory];

// Populate category groups with their rules
NginxNgfwCategories.forEach((cat) => {
  const categoryRules = NginxNgfwRules.filter(
    (r) => r.category === cat.metadata.id,
  );
  cat.groups.forEach((group) => {
    group.rules = categoryRules.filter((rule) => rule.subcategory === group.id);
  });
});
