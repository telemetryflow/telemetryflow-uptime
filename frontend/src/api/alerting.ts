/**
 * Alerting API client
 * Communicates with backend AlertRulesController at /api/v2/alert-rules
 * and AlertInstancesController at /api/v2/alert-instances
 */

import { iamClient } from "./iam";
import { config } from "@/config";
import { getApiErrorMessage } from "@/utils/api-error";
import { mockAlertStats } from "@/mocks/api-stats";
import type { LogAlertRule, LogAlertCondition, TriggeredAlert } from "@/types";
import type { Alert, AlertStatus, AlertSeverity } from "@/types";

export interface AlertStatsResponse {
  total: number;
  firing: number;
  acknowledged: number;
  resolved: number;
  silenced: number;
  bySeverity: {
    critical: number;
    warning: number;
    info: number;
  };
}

/** Backend alert rule shape (camelCase from TypeORM entity) */
interface BackendAlertRule {
  id: string;
  name: string;
  description?: string;
  severity: string;
  conditions: any[];
  queryString?: string;
  queryLanguage?: string;
  queryTarget?: string;
  sourceType?: string;
  enabled: boolean;
  state?: string;
  evaluationInterval?: string;
  forDuration?: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  notificationChannels?: Array<{ channelId: string; sendOnResolve?: boolean }>;
  priority?: string;
  caption?: string;
  policy?: { name: string; description?: string; runbookUrl?: string };
  impactedResources?: string[];
  tags?: Array<{ key: string; value: string; category?: string }>;
  createdAt: string;
  updatedAt: string;
}

/** Backend alert instance shape */
interface BackendAlertInstance {
  id: string;
  alertRuleId: string;
  status: string;
  severity: string;
  priority?: string;
  title: string;
  description?: string;
  caption?: string;
  currentValue: number;
  threshold: number;
  /** Rolling per-evaluation value history (same series the SVG snapshot draws). */
  valueHistory?: Array<{ ts: string; value: number }>;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  tags?: Array<{ key: string; value: string; category?: string }>;
  impactedResources?: string[];
  policy?: { name: string; description?: string; runbookUrl?: string };
  query?: string;
  queryLanguage?: string;
  snapshotUrl?: string;
  snapshotStatus?: string;
  snapshotGeneratedAt?: string;
  startsAt: string;
  endsAt?: string;
  acknowledgedAt?: string | null;
  acknowledgedBy?: string | null;
  resolvedAt?: string;
  resolvedBy?: string;
  createdAt: string;
}

/** Convert backend operator enum to display symbol */
const OPERATOR_MAP: Record<string, string> = {
  gt: ">", gte: ">=", lt: "<", lte: "<=", eq: "=", neq: "!=",
};

/** Convert display symbol back to backend operator enum */
const REVERSE_OPERATOR_MAP: Record<string, string> = {
  ">": "gt", ">=": "gte", "<": "lt", "<=": "lte", "=": "eq", "!=": "neq",
};

/** Convert seconds to duration string (e.g. 300 → "5m") */
function secondsToDuration(seconds: number): string {
  if (seconds >= 3600 && seconds % 3600 === 0) return `${seconds / 3600}h`;
  if (seconds >= 60 && seconds % 60 === 0) return `${seconds / 60}m`;
  return `${seconds}s`;
}

/** Map frontend condition → backend AlertConditionDto */
function mapConditionToBackend(c: any): any {
  return {
    metric: c.metric || c.field || "log_count",
    aggregation: c.aggregation || "count",
    operator: REVERSE_OPERATOR_MAP[c.operator] || c.operator || "gt",
    threshold: c.threshold ?? c.value ?? 0,
    duration: c.duration || (c.timeWindow ? secondsToDuration(c.timeWindow) : "5m"),
    ...(c.labels ? { labels: c.labels } : {}),
  };
}

/** Parse duration string like "5m", "1h" to seconds */
function parseDurationToSeconds(dur: string | number | undefined): number {
  if (typeof dur === "number") return dur;
  if (!dur) return 300;
  const match = String(dur).match(/^(\d+)(s|m|h|d)$/);
  if (!match) return 300;
  const n = parseInt(match[1], 10);
  switch (match[2]) {
    case "s": return n;
    case "m": return n * 60;
    case "h": return n * 3600;
    case "d": return n * 86400;
    default: return 300;
  }
}

/** Map backend alert rule → frontend LogAlertRule */
function mapAlertRule(rule: BackendAlertRule): LogAlertRule {
  const notifChannels = Array.isArray(rule.notificationChannels) ? rule.notificationChannels : [];
  return {
    id: rule.id,
    name: rule.name,
    description: rule.description || "",
    query: rule.queryString || "",
    queryLanguage: rule.queryLanguage,
    conditions: Array.isArray(rule.conditions)
      ? rule.conditions.map((c: any) => ({
          field: c.field || c.metric || "count",
          operator: OPERATOR_MAP[c.operator] || c.operator || ">",
          value: c.value ?? c.threshold ?? 0,
          timeWindow: c.timeWindow ?? parseDurationToSeconds(c.duration),
        }))
      : [],
    severity: (rule.severity || "warning") as "info" | "warning" | "critical",
    enabled: rule.enabled,
    useDefaultChannels: notifChannels.length === 0,
    channelIds: notifChannels.map((c) => c.channelId),
    duration: rule.forDuration,
    priority: rule.priority,
    caption: rule.caption,
    policy: rule.policy,
    impactedResources: rule.impactedResources,
    tags: rule.tags,
    createdAt: new Date(rule.createdAt).getTime(),
    updatedAt: new Date(rule.updatedAt).getTime(),
  };
}

/** Map backend alert instance → frontend TriggeredAlert */
function mapAlertInstance(
  inst: BackendAlertInstance,
  ruleName?: string,
): TriggeredAlert {
  const labels = inst.labels || {};
  return {
    id: inst.id,
    ruleId: inst.alertRuleId,
    ruleName: ruleName || inst.title.split(" on ")[0] || inst.title,
    status: inst.status === "resolved" ? "resolved" : "firing",
    firedAt: new Date(inst.startsAt).getTime(),
    resolvedAt: inst.resolvedAt
      ? new Date(inst.resolvedAt).getTime()
      : inst.endsAt
        ? new Date(inst.endsAt).getTime()
        : undefined,
    value: inst.currentValue,
    service: labels.service || undefined,
    message: inst.description || inst.title,
  };
}

/** Map a single backend alert instance → frontend Alert (comprehensive fields). */
function mapInstanceToAlert(inst: BackendAlertInstance): Alert {
  return {
    id: inst.id,
    ruleId: inst.alertRuleId,
    ruleName: inst.title,
    status: (inst.status === "resolved"
      ? "resolved"
      : inst.status === "acknowledged"
        ? "pending"
        : "firing") as AlertStatus,
    severity: (inst.severity || "warning") as AlertSeverity,
    priority: (inst.priority as Alert["priority"]) || undefined,
    caption: inst.caption,
    value: inst.currentValue,
    threshold: typeof inst.threshold === "number" ? inst.threshold : undefined,
    // Per-evaluation value history → the Metric Trend chart (ALR10009). Backend
    // stores { ts: ISO-8601, value }; the chart expects { timestamp: epoch-ms }.
    valueHistory: Array.isArray(inst.valueHistory)
      ? inst.valueHistory
          .filter((p) => p && typeof p.value === "number")
          .map((p) => ({ timestamp: new Date(p.ts).getTime(), value: p.value }))
      : undefined,
    labels: inst.labels || {},
    annotations: {
      summary: inst.description || inst.title,
      ...(inst.annotations || {}),
      // Lifecycle timestamps from the instance columns — the Operations event
      // feed + alert activities derive their events from these annotation
      // keys. Without them, acknowledged instances produced NO event row.
      ...(inst.acknowledgedAt
        ? {
            acknowledged: "true",
            acknowledgedAt: new Date(inst.acknowledgedAt).toISOString(),
            ...(inst.acknowledgedBy ? { acknowledgedBy: inst.acknowledgedBy } : {}),
          }
        : {}),
    },
    tags: (inst.tags as Alert["tags"]) || undefined,
    impactedResources: inst.impactedResources,
    policy: inst.policy,
    query: inst.query,
    queryLanguage: inst.queryLanguage,
    snapshotUrl: inst.snapshotUrl,
    snapshotStatus: inst.snapshotStatus as Alert["snapshotStatus"],
    snapshotGeneratedAt: inst.snapshotGeneratedAt
      ? new Date(inst.snapshotGeneratedAt).getTime()
      : undefined,
    startsAt: new Date(inst.startsAt).getTime(),
    endsAt: inst.endsAt ? new Date(inst.endsAt).getTime() : undefined,
    updatedAt: new Date(inst.createdAt).getTime(),
  };
}

/**
 * Deterministic per-evaluation value series for a mock alert snapshot (no
 * Math.random, so snapshots are stable across renders). Ramps from a healthy
 * baseline toward the breach value; for a resolved incident it recovers back
 * below the threshold by the end of the window. Feeds BOTH the Metric Trend
 * chart (ALR10009) and the inline SVG snapshot (buildMockSnapshotSvg).
 */
function mockValueHistory(a: Alert): Array<{ timestamp: number; value: number }> {
  const POINTS = 24;
  const end = a.endsAt ?? Date.now();
  const span = Math.max(end - a.startsAt, POINTS * 60_000);
  const step = span / (POINTS - 1);
  const peak = a.value;
  const thr = a.threshold ?? peak * 0.8;
  const base = Math.min(thr, peak) * 0.72;
  const amp = peak - base;
  const out: Array<{ timestamp: number; value: number }> = [];
  for (let i = 0; i < POINTS; i++) {
    const p = i / (POINTS - 1); // 0..1 across the window
    let v: number;
    if (a.status === "resolved") {
      // climb to the peak by ~60% of the window, then recover below threshold
      const up = Math.min(p / 0.6, 1);
      const down = p > 0.6 ? (p - 0.6) / 0.4 : 0;
      v = base + amp * up - (amp + base - Math.min(thr, peak) * 0.6) * down;
    } else {
      // firing / pending — climb and stay above the threshold
      v = base + amp * Math.min(p / 0.7, 1);
    }
    const wobble = Math.sin(i * 1.3) * amp * 0.04; // gentle deterministic jitter
    out.push({
      timestamp: Math.round(a.startsAt + i * step),
      value: Math.round(Math.max(v + wobble, 0) * 100) / 100,
    });
  }
  return out;
}

/**
 * Render a self-contained inline SVG area/sparkline snapshot for a mock alert
 * from its valueHistory + threshold. No network, no external assets. Colours
 * are TFO chart hex (success #18a058, error #d03050, warning #f0a020, info
 * #2080f0) — SVG cannot read CSS vars. Returned as the SVG source string; the
 * caller wraps it in a data: URI for <img :src>.
 */
function buildMockSnapshotSvg(a: Alert): string {
  const W = 640;
  const H = 220;
  const padL = 48;
  const padR = 16;
  const padT = 40;
  const padB = 32;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const pts =
    a.valueHistory && a.valueHistory.length > 1
      ? a.valueHistory
      : [
          { timestamp: a.startsAt, value: a.value * 0.8 },
          { timestamp: a.endsAt ?? Date.now(), value: a.value },
        ];
  const vals = pts.map((p) => p.value);
  const thr = a.threshold ?? Math.max(...vals) * 0.8;
  const maxV = Math.max(...vals, thr) * 1.1;
  const minV = Math.min(...vals, thr) * 0.9;
  const range = maxV - minV || 1;
  const n = pts.length;
  const x = (i: number) => padL + (plotW * i) / (n - 1);
  const y = (v: number) => padT + plotH - (plotH * (v - minV)) / range;
  const line = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(" ");
  const area = `${line} L${x(n - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${x(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
  const healthy = a.status === "resolved";
  const stroke = healthy
    ? "#18a058"
    : a.severity === "critical"
      ? "#d03050"
      : a.severity === "warning"
        ? "#f0a020"
        : "#2080f0";
  const fill = `${stroke}22`;
  const thrY = y(thr).toFixed(1);
  const esc = (s: string) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const title = esc(a.ruleName);
  const sub = esc(
    `current ${a.value}${a.threshold != null ? ` · threshold ${a.threshold}` : ""} · ${a.status}`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">
  <rect x="0" y="0" width="${W}" height="${H}" rx="8" fill="#0b0f17"/>
  <text x="${padL}" y="22" fill="#e6edf3" font-family="Inter,system-ui,sans-serif" font-size="14" font-weight="600">${title}</text>
  <line x1="${padL}" y1="${thrY}" x2="${W - padR}" y2="${thrY}" stroke="#f0a020" stroke-width="1.25" stroke-dasharray="5 4"/>
  <text x="${W - padR}" y="${Number(thrY) - 4}" fill="#f0a020" font-family="Inter,system-ui,sans-serif" font-size="10" text-anchor="end">threshold${a.threshold != null ? ` ${a.threshold}` : ""}</text>
  <path d="${area}" fill="${fill}"/>
  <path d="${line}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  <text x="${padL}" y="${H - 10}" fill="#8b98a8" font-family="Inter,system-ui,sans-serif" font-size="11">${sub}</text>
</svg>`;
}

/**
 * Mock incident feed — a deterministic set of alert instances covering every
 * lifecycle (firing / acknowledged / resolved) across severities, so the
 * Operations → Incidents and Operations → Events pages are never empty in
 * mock mode (config.useMock). Timestamps are relative to "now" at call time.
 * Each incident also carries a valueHistory + snapshot metadata so the alert
 * detail drawer renders its Metric Trend chart AND its SVG snapshot in mock.
 */
function buildMockIncidents(): Alert[] {
  const now = Date.now();
  const min = 60_000;
  const seeds: Array<{
    ruleName: string;
    status: AlertStatus;
    severity: AlertSeverity;
    priority: Alert["priority"];
    value: number;
    threshold: number;
    startedMinAgo: number;
    ackMinAgo?: number;
    resolvedMinAgo?: number;
    labels: Record<string, string>;
    summary: string;
    query: string;
  }> = [
    { ruleName: "Monitor Down", status: "firing", severity: "critical", priority: "P1", value: 1, threshold: 0, startedMinAgo: 8, labels: { monitor: "api.example.com", type: "availability", source: "uptime" }, summary: "Monitor api.example.com failed its latest check", query: "uptime_monitors_down > 0" },
    { ruleName: "High Response Time", status: "pending", severity: "warning", priority: "P3", value: 1480, threshold: 1000, startedMinAgo: 42, ackMinAgo: 30, labels: { monitor: "checkout.example.com", type: "performance", source: "uptime" }, summary: "Average response time above 1000 ms", query: "uptime_response_time_ms > 1000" },
    { ruleName: "Availability Below 99.9%", status: "firing", severity: "warning", priority: "P3", value: 99.4, threshold: 99.9, startedMinAgo: 15, labels: { monitor: "www.example.com", type: "availability", source: "uptime" }, summary: "Availability degraded to 99.4%", query: "uptime_availability_percent < 99.9" },
    { ruleName: "SSL Certificate Expiring in 30 Days", status: "firing", severity: "warning", priority: "P3", value: 12, threshold: 30, startedMinAgo: 120, ackMinAgo: 95, labels: { monitor: "shop.example.com", type: "expiry", source: "uptime" }, summary: "Certificate expires in 12 days", query: "ssl_days_remaining < 30" },
    { ruleName: "Very High Response Time", status: "resolved", severity: "critical", priority: "P2", value: 3400, threshold: 3000, startedMinAgo: 240, ackMinAgo: 210, resolvedMinAgo: 180, labels: { monitor: "search.example.com", type: "performance", source: "uptime" }, summary: "Average response time above 3000 ms", query: "uptime_response_time_ms > 3000" },
    { ruleName: "Open Incident", status: "firing", severity: "warning", priority: "P3", value: 1, threshold: 1, startedMinAgo: 30, labels: { status_page: "Public Status", type: "incident", source: "status-page" }, summary: "1 unresolved incident on Public Status", query: "status_page_open_incidents >= 1" },
    { ruleName: "Status Page Outage", status: "resolved", severity: "critical", priority: "P2", value: 1, threshold: 0, startedMinAgo: 360, ackMinAgo: 330, resolvedMinAgo: 300, labels: { status_page: "Customer Status", type: "outage", source: "status-page" }, summary: "Customer Status reports a partial outage", query: "status_page_outage_pages > 0" },
    { ruleName: "SSL Certificate Expiring in 7 Days", status: "firing", severity: "critical", priority: "P2", value: 5, threshold: 7, startedMinAgo: 22, labels: { monitor: "billing.example.com", type: "expiry", source: "uptime" }, summary: "Certificate expires in 5 days", query: "ssl_days_remaining < 7" },
  ];

  const headline = seeds.map((s, i) => {
    const startsAt = now - s.startedMinAgo * min;
    const endsAt = s.resolvedMinAgo != null ? now - s.resolvedMinAgo * min : undefined;
    const annotations: Record<string, string> = { summary: s.summary };
    if (s.ackMinAgo != null) {
      annotations.acknowledged = "true";
      annotations.acknowledgedAt = new Date(now - s.ackMinAgo * min).toISOString();
      annotations.acknowledgedBy = "oncall@example.com";
    }
    if (s.resolvedMinAgo != null) annotations.resolvedBy = "oncall@example.com";
    return {
      id: `mock-incident-${i + 1}`,
      ruleId: `mock-rule-${i + 1}`,
      ruleName: s.ruleName,
      status: s.status,
      severity: s.severity,
      priority: s.priority,
      caption: s.summary,
      value: s.value,
      threshold: s.threshold,
      labels: s.labels,
      annotations,
      query: s.query,
      queryLanguage: "condition",
      startsAt,
      endsAt,
      updatedAt: s.ackMinAgo != null ? now - s.ackMinAgo * min : startsAt,
    } as Alert;
  });

  // Historical alerts spread across the FULL 24h window with a diurnal
  // distribution so the alert trend reads like real telemetry. Deterministic
  // (no Math.random) so snapshots are stable.
  const HOUR = 60 * min;
  const pool: Array<{ rule: string; monitor: string; sev: AlertSeverity; metric: string; thr: number; source: string }> = [
    { rule: "Monitor Down", monitor: "api.example.com", sev: "critical", metric: "uptime_monitors_down", thr: 0, source: "uptime" },
    { rule: "High Response Time", monitor: "checkout.example.com", sev: "warning", metric: "uptime_response_time_ms", thr: 1000, source: "uptime" },
    { rule: "Availability Below 99.9%", monitor: "www.example.com", sev: "warning", metric: "uptime_availability_percent", thr: 99.9, source: "uptime" },
    { rule: "Very High Response Time", monitor: "search.example.com", sev: "critical", metric: "uptime_response_time_ms", thr: 3000, source: "uptime" },
    { rule: "SSL Certificate Expiring in 30 Days", monitor: "shop.example.com", sev: "warning", metric: "ssl_days_remaining", thr: 30, source: "uptime" },
    { rule: "Open Incident", monitor: "Public Status", sev: "warning", metric: "status_page_open_incidents", thr: 1, source: "status-page" },
    { rule: "Status Page Outage", monitor: "Customer Status", sev: "critical", metric: "status_page_outage_pages", thr: 0, source: "status-page" },
    { rule: "Monitor Down", monitor: "billing.example.com", sev: "critical", metric: "uptime_monitors_down", thr: 0, source: "uptime" },
  ];
  // Per-hour counts, index 0 = 23h ago … 23 = current hour (diurnal shape, ~42 total).
  const perHour = [1, 0, 1, 0, 1, 1, 2, 2, 3, 2, 3, 3, 2, 3, 2, 2, 3, 2, 1, 2, 1, 1, 0, 1];
  const historical: Alert[] = [];
  let hidx = 0;
  for (let h = 0; h < 24; h++) {
    const hoursAgo = 23 - h;
    for (let k = 0; k < perHour[h]; k++) {
      const p = pool[hidx % pool.length];
      const startsAt = now - hoursAgo * HOUR - ((k * 17 + 7) % 55) * min;
      const resolved = hoursAgo >= 3; // older than ~3h → already resolved
      const status: AlertStatus = resolved ? "resolved" : hidx % 3 === 0 ? "firing" : "pending";
      const over = 1 + (hidx % 5) * 0.11;
      const summary = `${p.rule} on ${p.monitor}`;
      const labelKey = p.source === "status-page" ? "status_page" : "monitor";
      historical.push({
        id: `mock-incident-h-${hidx + 1}`,
        ruleId: `mock-rule-h-${(hidx % pool.length) + 1}`,
        ruleName: summary,
        status,
        severity: p.sev,
        priority: p.sev === "critical" ? "P2" : "P3",
        caption: summary,
        value: Math.round(Math.max(p.thr, 1) * over * 100) / 100,
        threshold: p.thr,
        labels: { [labelKey]: p.monitor, source: p.source },
        annotations: resolved
          ? { summary, resolvedBy: "oncall@example.com" }
          : { summary },
        query: `${p.metric} > ${p.thr}`,
        queryLanguage: "condition",
        startsAt,
        endsAt: resolved ? startsAt + 30 * min : undefined,
        updatedAt: startsAt,
      } as Alert);
      hidx += 1;
    }
  }
  // Attach a deterministic valueHistory + "present" snapshot metadata to every
  // incident so the alert-detail drawer renders both the Metric Trend chart and
  // the SVG snapshot image in mock mode (fetchSnapshotDataUri draws from these).
  return [...headline, ...historical].map((a) => ({
    ...a,
    valueHistory: mockValueHistory(a),
    snapshotStatus: "present" as const,
    snapshotGeneratedAt: a.endsAt ?? a.updatedAt ?? Date.now(),
    snapshotUrl: `mock://snapshot/${a.id}.svg`,
  }));
}

/**
 * Mock alert RULES — mirrors the backend rules-library seed (Uptime monitors,
 * SSL/TLS certificates, Status Pages; backend 01-AlertRulesSeed.ts) so the
 * Alert Rules surfaces are never empty in mock mode. Each rule is tagged with
 * `_queryTarget` so listRules can filter by target. The tag is stripped from
 * the returned items.
 */
interface MockAlertRuleSeed {
  id: string;
  _queryTarget: "uptime" | "status-page";
  name: string;
  description: string;
  query: string;
  field: string;
  operator: string;
  value: number;
  timeWindow: number;
  severity: "info" | "warning" | "critical";
  enabled: boolean;
  priority: string;
  service: string;
}

const MOCK_ALERT_RULE_SEEDS: MockAlertRuleSeed[] = [
  { id: "mock-rule-seed-01", _queryTarget: "uptime", name: "Monitor Down", description: "At least one monitor's latest check failed", query: "uptime_monitors_down > 0", field: "uptime_monitors_down", operator: "gt", value: 0, timeWindow: 60, severity: "critical", enabled: true, priority: "P1", service: "uptime" },
  { id: "mock-rule-seed-02", _queryTarget: "uptime", name: "Availability Below 99.9%", description: "A monitor's availability dropped below 99.9% in the evaluation window", query: "uptime_availability_percent < 99.9", field: "uptime_availability_percent", operator: "lt", value: 99.9, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "uptime" },
  { id: "mock-rule-seed-03", _queryTarget: "uptime", name: "Availability Below 99%", description: "A monitor's availability dropped below 99% in the evaluation window", query: "uptime_availability_percent < 99", field: "uptime_availability_percent", operator: "lt", value: 99, timeWindow: 300, severity: "critical", enabled: true, priority: "P2", service: "uptime" },
  { id: "mock-rule-seed-04", _queryTarget: "uptime", name: "High Response Time", description: "A monitor's average response time exceeded 1000 ms", query: "uptime_response_time_ms > 1000", field: "uptime_response_time_ms", operator: "gt", value: 1000, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "uptime" },
  { id: "mock-rule-seed-05", _queryTarget: "uptime", name: "Very High Response Time", description: "A monitor's average response time exceeded 3000 ms", query: "uptime_response_time_ms > 3000", field: "uptime_response_time_ms", operator: "gt", value: 3000, timeWindow: 300, severity: "critical", enabled: true, priority: "P2", service: "uptime" },
  { id: "mock-rule-seed-06", _queryTarget: "uptime", name: "SSL Certificate Expiring in 30 Days", description: "A monitored certificate expires within 30 days", query: "ssl_days_remaining < 30", field: "ssl_days_remaining", operator: "lt", value: 30, timeWindow: 60, severity: "warning", enabled: true, priority: "P3", service: "ssl" },
  { id: "mock-rule-seed-07", _queryTarget: "uptime", name: "SSL Certificate Expiring in 7 Days", description: "A monitored certificate expires within 7 days", query: "ssl_days_remaining < 7", field: "ssl_days_remaining", operator: "lt", value: 7, timeWindow: 60, severity: "critical", enabled: true, priority: "P2", service: "ssl" },
  { id: "mock-rule-seed-08", _queryTarget: "uptime", name: "SSL Certificate Expired", description: "A monitored certificate has expired", query: "ssl_days_remaining <= 0", field: "ssl_days_remaining", operator: "lte", value: 0, timeWindow: 60, severity: "critical", enabled: true, priority: "P1", service: "ssl" },
  { id: "mock-rule-seed-09", _queryTarget: "status-page", name: "Open Incident", description: "At least one status-page incident is unresolved", query: "status_page_open_incidents >= 1", field: "status_page_open_incidents", operator: "gte", value: 1, timeWindow: 60, severity: "warning", enabled: true, priority: "P3", service: "status-page" },
  { id: "mock-rule-seed-10", _queryTarget: "status-page", name: "Multiple Open Incidents", description: "Three or more status-page incidents are unresolved", query: "status_page_open_incidents >= 3", field: "status_page_open_incidents", operator: "gte", value: 3, timeWindow: 60, severity: "critical", enabled: true, priority: "P2", service: "status-page" },
  { id: "mock-rule-seed-11", _queryTarget: "status-page", name: "Status Page Outage", description: "A status page is reporting a partial or major outage", query: "status_page_outage_pages > 0", field: "status_page_outage_pages", operator: "gt", value: 0, timeWindow: 60, severity: "critical", enabled: true, priority: "P1", service: "status-page" },
];

function buildMockAlertRules(): Array<LogAlertRule & { _queryTarget: string }> {
  const now = Date.now();
  return MOCK_ALERT_RULE_SEEDS.map((s, i) => ({
    _queryTarget: s._queryTarget,
    id: s.id,
    name: s.name,
    description: s.description,
    query: s.query,
    queryLanguage: "condition",
    conditions: [{ field: s.field, operator: s.operator as LogAlertCondition["operator"], value: s.value, timeWindow: s.timeWindow }],
    severity: s.severity,
    enabled: s.enabled,
    createdAt: now - (i + 3) * 86_400_000,
    updatedAt: now - (i + 1) * 3_600_000,
    duration: `${Math.round(s.timeWindow / 60)}m`,
    priority: s.priority,
    caption: s.description,
    policy: { name: `${s.service} on-call`, description: "Routes to the owning team's on-call rotation." },
    impactedResources: [s.service],
    tags: [{ key: "service", value: s.service }, { key: "target", value: s._queryTarget }],
  }));
}

/** Mock TRIGGERED instances referencing the mock rule ids, so the alert
 *  history tables render a populated firing + resolved feed. */
function buildMockTriggeredAlerts(): TriggeredAlert[] {
  const now = Date.now();
  const min = 60_000;
  const seeds: Array<Omit<TriggeredAlert, "id">> = [
    { ruleId: "mock-rule-seed-01", ruleName: "Monitor Down", status: "firing", firedAt: now - 9 * min, value: 1, service: "api.example.com", message: "Monitor api.example.com failed its latest check" },
    { ruleId: "mock-rule-seed-04", ruleName: "High Response Time", status: "resolved", firedAt: now - 190 * min, resolvedAt: now - 120 * min, value: 1480, service: "checkout.example.com", message: "Average response time 1480 ms exceeded 1000 ms" },
    { ruleId: "mock-rule-seed-06", ruleName: "SSL Certificate Expiring in 30 Days", status: "firing", firedAt: now - 24 * min, value: 12, service: "shop.example.com", message: "Certificate expires in 12 days" },
    { ruleId: "mock-rule-seed-02", ruleName: "Availability Below 99.9%", status: "resolved", firedAt: now - 600 * min, resolvedAt: now - 540 * min, value: 99.4, service: "www.example.com", message: "Availability 99.4% below 99.9%" },
    { ruleId: "mock-rule-seed-09", ruleName: "Open Incident", status: "firing", firedAt: now - 18 * min, value: 1, service: "Public Status", message: "1 unresolved incident on Public Status" },
    { ruleId: "mock-rule-seed-11", ruleName: "Status Page Outage", status: "resolved", firedAt: now - 300 * min, resolvedAt: now - 250 * min, value: 1, service: "Customer Status", message: "Customer Status reported a partial outage" },
  ];
  return seeds.map((s, i) => ({ id: `mock-triggered-${i + 1}`, ...s }));
}

export const alertingApi = {
  /**
   * List alert instances (incidents) mapped to the main Alert type, with a
   * deterministic mock fallback under config.useMock. Used by the Operations
   * → Incidents and Operations → Events pages. Thin wrapper over
   * listInstancesAsAlerts that guarantees a non-empty feed in mock mode.
   */
  async listIncidents(params?: {
    status?: string;
    severity?: string;
    from?: number;
    to?: number;
  }): Promise<Alert[]> {
    if (config.useMock) {
      let list = buildMockIncidents();
      if (params?.severity && params.severity !== "all") {
        list = list.filter((a) => a.severity === params.severity);
      }
      if (params?.status && params.status !== "all") {
        list = list.filter((a) => a.status === params.status);
      }
      return list;
    }
    const { items } = await alertingApi.listInstancesAsAlerts({
      pageSize: 500,
      ...(params?.status && params.status !== "all" ? { status: params.status } : {}),
      ...(params?.severity && params.severity !== "all" ? { severity: params.severity } : {}),
      ...(params?.from ? { from: params.from } : {}),
      ...(params?.to ? { to: params.to } : {}),
    });
    return items;
  },

  /**
   * Get alert statistics (active counts by status and severity).
   */
  async getStats(): Promise<AlertStatsResponse> {
    if (config.useMock) {
      return mockAlertStats();
    }

    try {
      const data = await iamClient.get<any>("/alert-instances/stats");
      return data?.data || data || {
        total: 0,
        firing: 0,
        acknowledged: 0,
        resolved: 0,
        silenced: 0,
        bySeverity: { critical: 0, warning: 0, info: 0 },
      };
    } catch {
      return {
        total: 0,
        firing: 0,
        acknowledged: 0,
        resolved: 0,
        silenced: 0,
        bySeverity: { critical: 0, warning: 0, info: 0 },
      };
    }
  },

  // ─── Alert Rules ──────────────────────────────────────────────────────────

  /**
   * List alert rules (optionally filtered by queryTarget or graphId).
   */
  async listRules(params?: {
    page?: number;
    pageSize?: number;
    queryTarget?: string;
    graphId?: string;
  }): Promise<{ items: LogAlertRule[]; total: number }> {
    if (config.useMock) {
      let rules = buildMockAlertRules();
      if (params?.queryTarget) {
        rules = rules.filter((r) => r._queryTarget === params.queryTarget);
      }
      // Strip the internal `_queryTarget` tag before returning.
      const items = rules.map(({ _queryTarget: _omit, ...rule }) => rule as LogAlertRule);
      return { items, total: items.length };
    }
    try {
      const data = await iamClient.get<any>("/alert-rules", {
        params: {
          page: params?.page || 1,
          pageSize: params?.pageSize || 50,
          ...(params?.graphId && { graphId: params.graphId }),
          ...(params?.queryTarget && { queryTarget: params.queryTarget }),
        },
      });
      // iamClient.get() already unwraps response.data
      const payload = data?.data || data || {};
      const items: BackendAlertRule[] = Array.isArray(payload.items) ? payload.items : Array.isArray(payload) ? payload : [];

      let mapped = items.map(mapAlertRule);

      // Client-side filter by queryTarget if needed (backend may not support it)
      if (params?.queryTarget) {
        const target = params.queryTarget;
        mapped = mapped.filter((_, i) => {
          const raw = items[i];
          return raw.queryTarget === target;
        });
      }

      return { items: mapped, total: mapped.length };
    } catch (e) {
      console.error("[alertingApi] listRules:", e);
      return { items: [], total: 0 };
    }
  },

  /**
   * Create a new alert rule.
   */
  async createRule(data: {
    name: string;
    description?: string;
    severity: string;
    conditions?: any[];
    queryString?: string;
    queryLanguage?: string;
    queryTarget?: string;
    evaluationInterval?: string;
    forDuration?: string;
    notificationChannels?: Array<{ channelId: string; sendOnResolve?: boolean }>;
    labels?: Record<string, string>;
    priority?: string;
    caption?: string;
    policy?: { name: string; description?: string; runbookUrl?: string };
    impactedResources?: string[];
    tags?: Array<{ key: string; value: string; category?: string }>;
  }): Promise<LogAlertRule | null> {
    try {
      // Map conditions from frontend format to backend format
      const payload = {
        ...data,
        conditions: Array.isArray(data.conditions)
          ? data.conditions.map(mapConditionToBackend)
          : [],
      };
      const result = await iamClient.post<any>("/alert-rules", payload);
      const rule = result?.data || result;
      return rule ? mapAlertRule(rule) : null;
    } catch (e) {
      console.error("[alertingApi] createRule:", e);
      return null;
    }
  },

  /**
   * Update an alert rule.
   */
  async updateRule(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      severity: string;
      conditions: any[];
      queryString: string;
      queryLanguage: string;
      queryTarget: string;
      notificationChannels: Array<{ channelId: string; sendOnResolve?: boolean }>;
      labels?: Record<string, string>;
      priority?: string;
      caption?: string;
      policy?: { name: string; description?: string; runbookUrl?: string } | null;
      impactedResources?: string[];
      tags?: Array<{ key: string; value: string; category?: string }>;
    }>,
  ): Promise<LogAlertRule | null> {
    try {
      // Map conditions from frontend format to backend format
      const payload = {
        ...data,
        ...(Array.isArray(data.conditions)
          ? { conditions: data.conditions.map(mapConditionToBackend) }
          : {}),
      };
      const result = await iamClient.patch<any>(`/alert-rules/${id}`, payload);
      const rule = result?.data || result;
      return rule ? mapAlertRule(rule) : null;
    } catch (e) {
      console.error("[alertingApi] updateRule:", e);
      return null;
    }
  },

  /**
   * Delete an alert rule.
   */
  async deleteRule(id: string): Promise<boolean> {
    try {
      await iamClient.delete(`/alert-rules/${id}`);
      return true;
    } catch (e) {
      console.error("[alertingApi] deleteRule:", e);
      return false;
    }
  },

  /**
   * Enable an alert rule.
   */
  async enableRule(id: string): Promise<boolean> {
    try {
      await iamClient.post(`/alert-rules/${id}/enable`);
      return true;
    } catch (e) {
      console.error("[alertingApi] enableRule:", e);
      return false;
    }
  },

  /**
   * Disable an alert rule.
   */
  async disableRule(id: string): Promise<boolean> {
    try {
      await iamClient.post(`/alert-rules/${id}/disable`);
      return true;
    } catch (e) {
      console.error("[alertingApi] disableRule:", e);
      return false;
    }
  },

  // ─── Alert Instances ──────────────────────────────────────────────────────

  /**
   * List alert instances with optional filters.
   */
  async listInstances(params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    severity?: string;
    alertRuleId?: string;
  }): Promise<{ items: TriggeredAlert[]; total: number }> {
    if (config.useMock) {
      let items = buildMockTriggeredAlerts();
      if (params?.status) items = items.filter((a) => a.status === params.status);
      if (params?.alertRuleId) items = items.filter((a) => a.ruleId === params.alertRuleId);
      return { items, total: items.length };
    }
    try {
      const data = await iamClient.get<any>("/alert-instances", {
        params: {
          page: params?.page || 1,
          pageSize: params?.pageSize || 50,
          ...(params?.status && { status: params.status }),
          ...(params?.severity && { severity: params.severity }),
          ...(params?.alertRuleId && { alertRuleId: params.alertRuleId }),
        },
      });
      // iamClient.get() already unwraps response.data
      const payload = data?.data || data || {};
      const items: BackendAlertInstance[] = Array.isArray(payload.items) ? payload.items : Array.isArray(payload) ? payload : [];

      const mapped = items.map((inst) => mapAlertInstance(inst));
      return { items: mapped, total: payload.total ?? mapped.length };
    } catch (e) {
      console.error("[alertingApi] listInstances:", e);
      return { items: [], total: 0 };
    }
  },
  // ─── Graph-linked Alert Rules ─────────────────────────────────────────────

  /**
   * Fetch the alert rule linked to a specific graph registry ID.
   * Returns null if none exists yet.
   */
  async getByGraphId(graphId: string): Promise<LogAlertRule | null> {
    try {
      const { items } = await alertingApi.listRules({ graphId, pageSize: 1 });
      return items[0] ?? null;
    } catch {
      return null;
    }
  },

  /**
   * Create an alert rule pre-linked to a graph registry ID.
   * Stores graphId in the rule's labels so it can be retrieved later.
   */
  async createRuleForGraph(
    graphId: string,
    graphTitle: string,
    notificationChannelIds: string[],
    queryPayload?: {
      queryLanguage: string;
      queryString: string;
      conditions: Array<{
        metric: string;
        aggregation?: string;
        operator?: string;
        threshold: number;
        duration: string;
      }>;
    },
  ): Promise<LogAlertRule | null> {
    const payload = queryPayload ?? {
      queryLanguage: "condition",
      queryString: "",
      conditions: [
        {
          metric: graphId,
          aggregation: "avg",
          operator: ">=",
          threshold: 0,
          duration: "5m",
        },
      ],
    };

    return alertingApi.createRule({
      name: `Alert: ${graphTitle}`,
      description: `Auto-created alert for graph ${graphId}`,
      severity: "warning",
      conditions: payload.conditions,
      queryLanguage: payload.queryLanguage,
      queryString: payload.queryString || undefined,
      notificationChannels: notificationChannelIds.map((id) => ({
        channelId: id,
        sendOnResolve: true,
      })),
      labels: { graphId },
    } as any);
  },

  // ─── Notification Channels ────────────────────────────────────────────────

  /**
   * List all notification channels for the current organization.
   */
  async listNotificationChannels(): Promise<
    Array<{ id: string; name: string; type: string; enabled: boolean }>
  > {
    try {
      const data = await iamClient.get<any>("/notification-channels");
      const payload = data?.data || data || {};
      const items = Array.isArray(payload.items)
        ? payload.items
        : Array.isArray(payload)
          ? payload
          : [];
      return items.map((ch: any) => ({
        id: ch.id,
        name: ch.name,
        type: ch.type,
        enabled: ch.enabled !== false,
      }));
    } catch (e) {
      console.error("[alertingApi] listNotificationChannels:", e);
      return [];
    }
  },

  // ─── Alert Instances (mapped to main Alert type) ─────────────────────────

  /**
   * List alert instances mapped to the main page Alert type.
   * Used by the main /alerts page to show real backend data.
   */
  async listInstancesAsAlerts(params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    severity?: string;
    /** Inclusive start of the window (epoch ms). Sent as startDate ISO to the backend. */
    from?: number;
    /** Inclusive end of the window (epoch ms). Sent as endDate ISO to the backend. */
    to?: number;
  }): Promise<{ items: Alert[]; total: number }> {
    if (config.useMock) {
      let items = buildMockIncidents();
      if (params?.severity && params.severity !== "all") items = items.filter((a) => a.severity === params.severity);
      if (params?.status && params.status !== "all") items = items.filter((a) => a.status === params.status);
      return { items, total: items.length };
    }
    try {
      const data = await iamClient.get<any>("/alert-instances", {
        params: {
          page: params?.page || 1,
          pageSize: params?.pageSize || 100,
          ...(params?.status && { status: params.status }),
          ...(params?.severity && { severity: params.severity }),
          ...(params?.from && {
            startDate: new Date(params.from).toISOString(),
          }),
          ...(params?.to && { endDate: new Date(params.to).toISOString() }),
        },
      });
      const payload = data?.data || data || {};
      const items: BackendAlertInstance[] = Array.isArray(payload.items)
        ? payload.items
        : Array.isArray(payload)
          ? payload
          : [];

      const mapped: Alert[] = items.map(mapInstanceToAlert);

      return { items: mapped, total: payload.total ?? mapped.length };
    } catch (e) {
      console.error("[alertingApi] listInstancesAsAlerts:", e);
      return { items: [], total: 0 };
    }
  },

  /**
   * Fetch alert instances scoped to a graph + time window for chart overlays.
   * Reuses the comprehensive Alert mapper so every metadata field
   * (priority/caption/tags/impactedResources/policy/query/snapshot) is
   * available to the chart marker tooltip.
   */
  async listInstancesForGraph(
    graphId: string,
    params?: { from?: number; to?: number; status?: string },
  ): Promise<Alert[]> {
    try {
      const data = await iamClient.get<any>("/alert-instances", {
        params: {
          page: 1,
          pageSize: 100,
          graphId,
          ...(params?.from && { startDate: new Date(params.from).toISOString() }),
          ...(params?.to && { endDate: new Date(params.to).toISOString() }),
          ...(params?.status && { status: params.status }),
        },
      });
      const payload = data?.data || data || {};
      const items: BackendAlertInstance[] = Array.isArray(payload.items)
        ? payload.items
        : Array.isArray(payload)
          ? payload
          : [];
      return items.map(mapInstanceToAlert);
    } catch (e) {
      console.error("[alertingApi] listInstancesForGraph:", e);
      return [];
    }
  },

  /**
   * Fetch the snapshot SVG content for an alert instance via the authenticated
   * endpoint. Used by the in-app drawer to render the snapshot image (the
   * snapshot endpoint is JWT-gated, so a plain <img src> cannot be used).
   * Returns a data: URI ready for <img :src>, or null on error.
   */
  async fetchSnapshotDataUri(alertInstanceId: string): Promise<string | null> {
    // Mock mode: draw a self-contained inline SVG from the incident's
    // valueHistory + threshold (no network, no JWT-gated backend call).
    if (config.useMock) {
      const alert = buildMockIncidents().find((a) => a.id === alertInstanceId);
      if (!alert) return null;
      const svg = buildMockSnapshotSvg(alert);
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    }
    try {
      const response = await iamClient.get<string>(
        `/alert-instances/${alertInstanceId}/snapshot`,
        { responseType: "text", transformResponse: [(v) => v] },
      );
      const svg = typeof response === "string" ? response : (response as any)?.data || "";
      if (!svg || !svg.includes("<svg")) return null;
      // Use the standard `charset=utf-8` MIME parameter. The non-standard
      // `;utf8,` form is rejected by some browsers, leaving the <img> broken
      // (the alert snapshot graph then silently fails to render).
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch (e) {
      console.error("[alertingApi] fetchSnapshotDataUri:", e);
      return null;
    }
  },

  /**
   * Force regeneration of an alert instance snapshot image artifact.
   * Returns the updated snapshot metadata.
   */
  async regenerateSnapshot(
    alertInstanceId: string,
  ): Promise<{
    snapshotUrl?: string;
    snapshotStatus?: string;
    snapshotGeneratedAt?: number;
  } | null> {
    // Mock mode: resolve as a freshly-generated "present" snapshot. The caller
    // then re-invokes fetchSnapshotDataUri, which redraws the inline SVG.
    if (config.useMock) {
      return {
        snapshotUrl: `mock://snapshot/${alertInstanceId}.svg`,
        snapshotStatus: "present",
        snapshotGeneratedAt: Date.now(),
      };
    }
    try {
      const data = await iamClient.post<any>(
        `/alert-instances/${alertInstanceId}/snapshot/regenerate`,
      );
      const payload = data?.data || data || {};
      return {
        snapshotUrl: payload.snapshotUrl,
        snapshotStatus: payload.snapshotStatus,
        snapshotGeneratedAt: payload.snapshotGeneratedAt
          ? new Date(payload.snapshotGeneratedAt).getTime()
          : undefined,
      };
    } catch (e) {
      console.error("[alertingApi] regenerateSnapshot:", e);
      return null;
    }
  },

  // ─── IRM lifecycle actions (persist to backend) ──────────────────────────

  /** Acknowledge an incident (alert instance) — POST /alert-instances/:id/acknowledge */
  async acknowledgeIncident(id: string, note?: string): Promise<boolean> {
    if (config.useMock) return true;
    try {
      await iamClient.post(`/alert-instances/${id}/acknowledge`, {
        ...(note ? { note } : {}),
      });
      return true;
    } catch (e) {
      console.error("[alertingApi] acknowledgeIncident:", e);
      return false;
    }
  },

  /** Resolve an incident — POST /alert-instances/:id/resolve */
  async resolveIncident(id: string, note?: string): Promise<boolean> {
    if (config.useMock) return true;
    try {
      await iamClient.post(`/alert-instances/${id}/resolve`, {
        ...(note ? { note } : {}),
      });
      return true;
    } catch (e) {
      console.error("[alertingApi] resolveIncident:", e);
      return false;
    }
  },

  /** Silence an incident until a time — POST /alert-instances/:id/silence */
  async silenceIncident(
    id: string,
    until: Date,
    reason?: string,
  ): Promise<boolean> {
    if (config.useMock) return true;
    try {
      await iamClient.post(`/alert-instances/${id}/silence`, {
        until: until.toISOString(),
        ...(reason ? { reason } : {}),
      });
      return true;
    } catch (e) {
      console.error("[alertingApi] silenceIncident:", e);
      return false;
    }
  },
};

export default alertingApi;
