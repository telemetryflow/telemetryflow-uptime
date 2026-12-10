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

// ─── IRM RCA + Postmortem types ─────────────────────────────────────────────

/** RCA lifecycle status reported by GET /alert-instances/:id/rca. */
export type RcaStatus = "none" | "generating" | "completed" | "failed";

/** Root cause analysis for an incident (alert instance). */
export interface RcaAnalysis {
  status: RcaStatus;
  /** Markdown analysis content (present once status === "completed"). */
  content?: string | null;
  analysisType?: string;
  /** Epoch ms. */
  generatedAt?: number;
  model?: string;
  error?: string;
}

/** Postmortem lifecycle status. */
export type PostmortemStatus = "draft" | "in_review" | "published";

/** A corrective action item tracked on a postmortem. */
export interface PostmortemActionItem {
  id: string;
  description: string;
  status: "open" | "done";
  /** Owner responsible for the follow-up (backend field: `owner`). */
  assignee?: string;
  /** Target completion date, ISO-8601 (backend field: `dueDate`). */
  dueDate?: string;
}

/** Postmortem document for an incident (frontend shape — epoch ms dates). */
export interface Postmortem {
  id: string;
  incidentId: string;
  incidentTitle?: string;
  title: string;
  summary?: string;
  impact?: string;
  detection?: string;
  response?: string;
  lessonsLearned?: string;
  actionItems: PostmortemActionItem[];
  status: PostmortemStatus;
  rcaContent?: string | null;
  rcaAnalysisId?: string | null;
  /**
   * Captured incident event history (source of truth), built by the backend
   * from the linked incident: alert fired → peak → acknowledged → resolved →
   * snapshot evidence, plus RCA sync. Each entry is { ts, event }.
   */
  timeline?: Array<{ ts: string; event: string }>;
  createdAt: number;
  updatedAt: number;
  submittedAt?: number;
  publishedAt?: number;

  // ── Authorship (read-only; backend: createdById / reviewedById) ──
  /** Author who created the draft. */
  createdBy?: string;
  /** Reviewer who moved the document into review. */
  reviewedBy?: string;

  // ── Source / linkage (read-only, surfaced only when present) ──
  /** Severity of the originating incident/alert. */
  severity?: string;
  /**
   * Stable identity hash of the originating alert (graphId + query +
   * condition), so a postmortem is traceable back to the exact alert it was
   * drafted from. Populated by the alert-fingerprint pipeline; may be absent.
   */
  sourceAlertFingerprint?: string;
  /** The query expression that powered the originating alert. */
  sourceQuery?: string;
  /** Query dialect of `sourceQuery` (promql / tfql / …). */
  sourceQueryLanguage?: string;
}

/** Patch payload for PUT /postmortems/:id. */
export interface PostmortemPatch {
  title?: string;
  summary?: string;
  impact?: string;
  detection?: string;
  response?: string;
  lessonsLearned?: string;
  actionItems?: PostmortemActionItem[];
}

/** Map a backend postmortem row → frontend Postmortem. */
function mapPostmortem(raw: any): Postmortem {
  const toMs = (v?: string | number | null): number | undefined =>
    v == null ? undefined : new Date(v).getTime();
  return {
    id: raw.id,
    incidentId: raw.incidentId,
    // Backend DTO has no incidentTitle column — fall back to stripping the
    // "Postmortem: " prefix from the document title.
    incidentTitle: raw.incidentTitle
      ?? (typeof raw.title === "string" && raw.title.startsWith("Postmortem: ")
        ? raw.title.slice("Postmortem: ".length)
        : raw.title
        ?? ""),
    title: raw.title || "",
    summary: raw.summary ?? "",
    impact: raw.impact ?? "",
    detection: raw.detection ?? "",
    response: raw.response ?? "",
    lessonsLearned: raw.lessonsLearned ?? "",
    // Backend persists action items as { item, owner, dueDate, done }; the
    // frontend shape is { id, description, status, assignee, dueDate }. Read
    // both spellings so the description/owner/due/done actually populate
    // (previously `a.description`/`a.status` were always empty against the
    // backend `item`/`done` fields).
    actionItems: Array.isArray(raw.actionItems)
      ? raw.actionItems.map((a: any, i: number) => ({
          id: a.id ?? `${raw.id}-action-${i}`,
          description: a.description ?? a.item ?? "",
          status: a.done === true || a.status === "done" ? "done" : "open",
          assignee: a.assignee ?? a.owner ?? undefined,
          dueDate: a.dueDate ?? undefined,
        }))
      : [],
    status: (raw.status === "in_review" || raw.status === "published"
      ? raw.status
      : "draft") as PostmortemStatus,
    // Backend DTO exposes rootCause (+ optional RCA report link); the
    // frontend field is rcaContent — map both, preferring the dedicated one.
    rcaContent: raw.rcaContent ?? raw.rootCause ?? null,
    rcaAnalysisId: raw.rcaAnalysisId ?? null,
    // Captured incident event history (source of truth) from the backend DTO.
    timeline: Array.isArray(raw.timeline)
      ? raw.timeline
          .filter((e: any) => e && e.ts && e.event)
          .map((e: any) => ({ ts: String(e.ts), event: String(e.event) }))
      : [],
    createdAt: toMs(raw.createdAt) ?? Date.now(),
    updatedAt: toMs(raw.updatedAt) ?? Date.now(),
    submittedAt: toMs(raw.submittedAt),
    publishedAt: toMs(raw.publishedAt),
    // Authorship (read-only) — accept id or resolved-name spellings.
    createdBy: raw.createdBy ?? raw.createdById ?? undefined,
    reviewedBy: raw.reviewedBy ?? raw.reviewedById ?? undefined,
    // Source / linkage (read-only) — surfaced only when the backend supplies
    // them (alert fingerprint pipeline). Absent on records that predate it.
    severity: raw.severity ?? undefined,
    sourceAlertFingerprint:
      raw.sourceAlertFingerprint ?? raw.fingerprint ?? undefined,
    sourceQuery: raw.sourceQuery ?? raw.query ?? undefined,
    sourceQueryLanguage:
      raw.sourceQueryLanguage ?? raw.queryLanguage ?? undefined,
  };
}

/** Mock RCA markdown for an incident — deterministic per incidentId. */
function buildMockRcaContent(incidentTitle: string): string {
  return [
    `## Root Cause Analysis — ${incidentTitle}`,
    "",
    "### Symptom",
    "The alert fired when the observed value crossed the configured threshold and stayed above it for the evaluation window.",
    "",
    "### Contributing factors",
    "1. Sustained elevated load on the affected service during the incident window.",
    "2. A downstream dependency responded slowly, queueing requests on the hot path.",
    "3. Autoscaling lagged behind the traffic ramp by several minutes.",
    "",
    "### Probable root cause",
    "Resource saturation on the affected instance caused request queueing, which pushed the observed metric above its threshold. Saturation was triggered by a traffic burst that outpaced the current scaling policy.",
    "",
    "### Recommended actions",
    "- Tune the horizontal autoscaler to react earlier to traffic ramps.",
    "- Add a pre-scaling schedule for known peak windows.",
    "- Alert on queue depth earlier so saturation is caught before it degrades latency.",
  ].join("\n");
}

/** Mock store: RCA per incident id (mirrors the backend artifact lifecycle). */
const mockRcaStore = new Map<string, RcaAnalysis>();

/** Mock postmortem catalog — deterministic seeds, mutated by mock CRUD. */
let mockPostmortemStore: Postmortem[] | null = null;

function mockIncidentTitle(incidentId: string): string {
  return (
    buildMockIncidents().find((i) => i.id === incidentId)?.ruleName ??
    `Incident ${incidentId}`
  );
}

function buildMockPostmortems(): Postmortem[] {
  if (mockPostmortemStore) return mockPostmortemStore;
  const now = Date.now();
  const hour = 3_600_000;
  mockPostmortemStore = [
    {
      id: "mock-pm-1",
      incidentId: "mock-incident-3",
      incidentTitle: "5xx error rate spike on checkout",
      title: "Postmortem: Checkout 5xx error rate spike",
      summary: "Checkout 5xx rate exceeded 2% for 25 minutes during a peak traffic window.",
      impact: "Approximately 4,100 failed checkout attempts; est. 1.8% of orders delayed.",
      detection: "Detected by the checkout 5xx alert rule within 3 minutes of onset.",
      response: "On-call scaled the checkout pool and rolled back the pricing-service deploy.",
      lessonsLearned: "Canary window was too short to surface the regression; rollback drill paid off.",
      actionItems: [
        { id: "mock-pm-1-a1", description: "Extend canary window to 30 minutes", status: "done", assignee: "payments-team" },
        { id: "mock-pm-1-a2", description: "Add 5xx per-version dashboard panel", status: "open", assignee: "sre" },
      ],
      status: "draft",
      rcaContent: null,
      createdAt: now - 2 * hour,
      updatedAt: now - 1 * hour,
    },
    {
      id: "mock-pm-2",
      incidentId: "mock-incident-7",
      incidentTitle: "Queue backlog on kafka-orders",
      title: "Postmortem: Kafka orders queue backlog",
      summary: "Consumer lag on kafka-orders exceeded 10k messages for roughly 50 minutes.",
      impact: "Order confirmation emails delayed by up to 12 minutes for ~9% of orders.",
      detection: "Consumer-lag alert fired 4 minutes after lag crossed the threshold.",
      response: "Scaled the consumer group from 6 to 12 instances; lag drained in 18 minutes.",
      lessonsLearned: "Consumer autoscaling should key on lag, not CPU utilization.",
      actionItems: [
        { id: "mock-pm-2-a1", description: "Switch consumer autoscaling to lag-based metric", status: "open", assignee: "streaming" },
        { id: "mock-pm-2-a2", description: "Add lag forecast alert at 5k messages", status: "open", assignee: "sre" },
        { id: "mock-pm-2-a3", description: "Document runbook for backlog drain", status: "done", assignee: "on-call" },
      ],
      status: "in_review",
      rcaContent: buildMockRcaContent("Queue backlog on kafka-orders"),
      createdAt: now - 30 * hour,
      updatedAt: now - 26 * hour,
      submittedAt: now - 26 * hour,
    },
    {
      id: "mock-pm-3",
      incidentId: "mock-incident-5",
      incidentTitle: "Latency p99 above SLO on search",
      title: "Postmortem: Search latency p99 SLO breach",
      summary: "Search p99 latency exceeded the 500ms SLO for 40 minutes after a cache cold start.",
      impact: "Degraded search experience for ~15% of sessions; no data loss.",
      detection: "SLO burn-rate alert fired 2 minutes after the breach began.",
      response: "Pre-warmed the search cache and rerouted 30% of traffic to the secondary index.",
      lessonsLearned: "Cache invalidation during deploys needs a pre-warm step in the pipeline.",
      actionItems: [
        { id: "mock-pm-3-a1", description: "Add cache pre-warm hook to deploy pipeline", status: "done", assignee: "search-team" },
      ],
      status: "published",
      rcaContent: buildMockRcaContent("Latency p99 above SLO on search"),
      createdAt: now - 96 * hour,
      updatedAt: now - 80 * hour,
      submittedAt: now - 90 * hour,
      publishedAt: now - 80 * hour,
    },
    {
      id: "mock-pm-4",
      incidentId: "mock-incident-8",
      incidentTitle: "Pod restart loop in payments namespace",
      title: "Postmortem: Payments pod restart loop",
      summary: "payments-api pods entered CrashLoopBackOff after a misconfigured liveness probe.",
      impact: "Elevated 5xx on payments for 14 minutes; retries absorbed most impact.",
      detection: "Pod restart alert fired within 2 minutes of the first crash loop.",
      response: "Reverted the probe configuration and restarted the rollout.",
      lessonsLearned: "Probe thresholds must be validated against cold-start time in staging.",
      actionItems: [
        { id: "mock-pm-4-a1", description: "Set liveness probe initialDelay from cold-start P95", status: "open", assignee: "payments-team" },
        { id: "mock-pm-4-a2", description: "Add staging gate for probe config changes", status: "open", assignee: "platform" },
      ],
      status: "draft",
      rcaContent: null,
      createdAt: now - 8 * hour,
      updatedAt: now - 7 * hour,
    },
    {
      id: "mock-pm-5",
      incidentId: "mock-incident-2",
      incidentTitle: "Memory pressure on cache-redis-02",
      title: "Postmortem: Redis cache memory pressure",
      summary: "Redis memory crossed 90%, putting the instance at risk of eviction storms.",
      impact: "No customer impact; elevated eviction counts observed for 35 minutes.",
      detection: "Redis memory alert fired 6 minutes after crossing the threshold.",
      response: "Raised maxmemory-policy tuning and evicted stale session keys in bulk.",
      lessonsLearned: "Session TTL policy drifted from the documented baseline.",
      actionItems: [
        { id: "mock-pm-5-a1", description: "Codify Redis TTL policy as code", status: "done", assignee: "cache-team" },
      ],
      status: "published",
      rcaContent: buildMockRcaContent("Memory pressure on cache-redis-02"),
      createdAt: now - 180 * hour,
      updatedAt: now - 170 * hour,
      submittedAt: now - 176 * hour,
      publishedAt: now - 170 * hour,
    },
    {
      id: "mock-pm-6",
      incidentId: "mock-incident-1",
      incidentTitle: "High CPU on api-gateway-01",
      title: "Postmortem: API gateway CPU saturation",
      summary: "api-gateway-01 sustained CPU above 85% for 22 minutes during a marketing push.",
      impact: "Elevated gateway latency (p99 +180ms); no requests dropped.",
      detection: "CPU alert fired 5 minutes into the traffic ramp.",
      response: "Scaled the gateway pool and enabled response caching for static routes.",
      lessonsLearned: "Marketing-driven traffic needs a pre-scale notification workflow.",
      actionItems: [
        { id: "mock-pm-6-a1", description: "Create pre-scale request template for marketing events", status: "open", assignee: "sre" },
        { id: "mock-pm-6-a2", description: "Cache static route responses at the edge", status: "open", assignee: "edge" },
      ],
      status: "in_review",
      rcaContent: buildMockRcaContent("High CPU on api-gateway-01"),
      createdAt: now - 60 * hour,
      updatedAt: now - 50 * hour,
      submittedAt: now - 52 * hour,
    },
  ];
  return mockPostmortemStore;
}

/**
 * Mock incident feed — a deterministic set of alert instances covering every
 * lifecycle (firing / acknowledged / resolved) across severities, so the
 * Operations → Incidents and Operations → Events pages are never empty in
 * mock mode (config.useMock). Timestamps are relative to "now" at call time.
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
  }> = [
    { ruleName: "High CPU on api-gateway-01", status: "firing", severity: "critical", priority: "P1", value: 96.4, threshold: 85, startedMinAgo: 8, labels: { service: "api-gateway", instance: "api-gateway-01", region: "us-east-1" }, summary: "CPU utilisation sustained above 85% for 5m" },
    { ruleName: "Memory pressure on cache-redis-02", status: "pending", severity: "critical", priority: "P2", value: 91.2, threshold: 90, startedMinAgo: 42, ackMinAgo: 30, labels: { service: "redis", instance: "cache-redis-02", region: "eu-west-1" }, summary: "Memory usage above 90% — eviction imminent" },
    { ruleName: "5xx error rate spike on checkout", status: "firing", severity: "warning", priority: "P3", value: 4.7, threshold: 2, startedMinAgo: 15, labels: { service: "checkout", instance: "checkout-07", region: "us-east-1" }, summary: "HTTP 5xx rate above 2% over 10m" },
    { ruleName: "Disk usage on db-postgres-primary", status: "pending", severity: "warning", priority: "P3", value: 82.5, threshold: 80, startedMinAgo: 120, ackMinAgo: 95, labels: { service: "postgres", instance: "db-postgres-primary", region: "us-east-1" }, summary: "Filesystem usage above 80%" },
    { ruleName: "Latency p99 above SLO on search", status: "resolved", severity: "warning", priority: "P4", value: 640, threshold: 500, startedMinAgo: 240, ackMinAgo: 210, resolvedMinAgo: 180, labels: { service: "search", instance: "search-03", region: "ap-south-1" }, summary: "p99 latency exceeded 500ms SLO" },
    { ruleName: "Certificate expiring for *.telemetryflow.id", status: "firing", severity: "info", priority: "P5", value: 12, threshold: 14, startedMinAgo: 30, labels: { service: "ingress", instance: "edge-lb-01", region: "global" }, summary: "TLS certificate expires in 12 days" },
    { ruleName: "Queue backlog on kafka-orders", status: "resolved", severity: "critical", priority: "P2", value: 15200, threshold: 10000, startedMinAgo: 360, ackMinAgo: 330, resolvedMinAgo: 300, labels: { service: "kafka", instance: "kafka-orders-1", region: "us-east-1" }, summary: "Consumer lag above 10k messages" },
    { ruleName: "Pod restart loop in payments namespace", status: "firing", severity: "warning", priority: "P3", value: 6, threshold: 3, startedMinAgo: 22, labels: { service: "payments", instance: "payments-api-5d9", region: "eu-west-1" }, summary: "CrashLoopBackOff — 6 restarts in 10m" },
  ];

  const headline = seeds.map((s, i) => {
    const startsAt = now - s.startedMinAgo * min;
    const endsAt = s.resolvedMinAgo != null ? now - s.resolvedMinAgo * min : undefined;
    const annotations: Record<string, string> = { summary: s.summary };
    if (s.ackMinAgo != null) {
      annotations.acknowledged = "true";
      annotations.acknowledgedAt = new Date(now - s.ackMinAgo * min).toISOString();
      annotations.acknowledgedBy = "on-call@telemetryflow.id";
    }
    if (s.resolvedMinAgo != null) annotations.resolvedBy = "on-call@telemetryflow.id";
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
      query: `avg(rate(${s.labels.service}_metric[5m])) > ${s.threshold}`,
      queryLanguage: "promql",
      startsAt,
      endsAt,
      updatedAt: s.ackMinAgo != null ? now - s.ackMinAgo * min : startsAt,
    } as Alert;
  });

  // Historical incidents spread across the FULL 24h window with a diurnal
  // distribution (quiet overnight, busier through the working day) so the
  // incidents-over-time / alert trend reads like real telemetry — not a handful
  // of recent bars. Deterministic (no Math.random) so snapshots are stable.
  const HOUR = 60 * min;
  const pool: Array<{ rule: string; service: string; sev: AlertSeverity; metric: string; thr: number }> = [
    { rule: "High CPU", service: "api-gateway", sev: "warning", metric: "cpu_utilization", thr: 85 },
    { rule: "Elevated 5xx rate", service: "checkout", sev: "warning", metric: "http_5xx_rate", thr: 2 },
    { rule: "Latency p99 breach", service: "search", sev: "warning", metric: "latency_p99", thr: 500 },
    { rule: "Memory pressure", service: "redis", sev: "critical", metric: "memory_usage", thr: 90 },
    { rule: "Disk filling up", service: "postgres", sev: "warning", metric: "disk_usage", thr: 80 },
    { rule: "Consumer lag", service: "kafka", sev: "warning", metric: "consumer_lag", thr: 10000 },
    { rule: "Pod restarts", service: "payments", sev: "info", metric: "pod_restarts", thr: 3 },
    { rule: "Error-rate anomaly", service: "orders", sev: "critical", metric: "error_rate", thr: 5 },
    { rule: "Health-check flapping", service: "frontend", sev: "info", metric: "healthcheck", thr: 1 },
    { rule: "Cache miss surge", service: "redis", sev: "info", metric: "cache_miss", thr: 40 },
  ];
  // Per-hour counts, index 0 = 23h ago … 23 = current hour (diurnal shape, ~42 total).
  const perHour = [1, 0, 1, 0, 1, 1, 2, 2, 3, 2, 3, 3, 2, 3, 2, 2, 3, 2, 1, 2, 1, 1, 0, 1];
  const regions = ["us-east-1", "eu-west-1", "ap-south-1", "us-west-2"];
  const historical: Alert[] = [];
  let hidx = 0;
  for (let h = 0; h < 24; h++) {
    const hoursAgo = 23 - h;
    for (let k = 0; k < perHour[h]; k++) {
      const p = pool[hidx % pool.length];
      const startsAt = now - hoursAgo * HOUR - ((k * 17 + 7) % 55) * min;
      const resolved = hoursAgo >= 3; // older than ~3h → already resolved
      const status: AlertStatus = resolved ? "resolved" : hidx % 3 === 0 ? "firing" : "pending";
      const inst = `${p.service}-${(hidx % 6) + 1}`;
      const over = 1 + (hidx % 5) * 0.11;
      const summary = `${p.rule} on ${inst}`;
      historical.push({
        id: `mock-incident-h-${hidx + 1}`,
        ruleId: `mock-rule-h-${(hidx % pool.length) + 1}`,
        ruleName: summary,
        status,
        severity: p.sev,
        priority: p.sev === "critical" ? "P2" : p.sev === "warning" ? "P3" : "P4",
        caption: summary,
        value: Math.round(p.thr * over * 100) / 100,
        threshold: p.thr,
        labels: { service: p.service, instance: inst, region: regions[hidx % regions.length] },
        annotations: resolved
          ? { summary, resolvedBy: "on-call@telemetryflow.id" }
          : { summary },
        query: `avg(rate(${p.service}_${p.metric}[5m])) > ${p.thr}`,
        queryLanguage: "promql",
        startsAt,
        endsAt: resolved ? startsAt + 30 * min : undefined,
        updatedAt: startsAt,
      } as Alert);
      hidx += 1;
    }
  }
  return [...headline, ...historical];
}

/**
 * Mock alert RULES across query targets (traces / logs / metrics) so the
 * Traces → Alerts, Logs → Alerts and Operations alert-rule surfaces are never
 * empty in mock mode. Each rule is tagged with `_queryTarget` so listRules can
 * filter by the caller's target. The tag is stripped from the returned items.
 */
interface MockAlertRuleSeed {
  id: string;
  _queryTarget: "traces" | "logs" | "metrics";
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
  { id: "mock-rule-trc-1", _queryTarget: "traces", name: "High trace error rate on checkout", description: "Error-span ratio above 5% over 10m", query: "error_rate{service=\"checkout\"} > 0.05", field: "error_rate", operator: "gt", value: 0.05, timeWindow: 600, severity: "critical", enabled: true, priority: "P1", service: "checkout" },
  { id: "mock-rule-trc-2", _queryTarget: "traces", name: "p99 latency SLO breach on search", description: "p99 span latency above the 500ms SLO", query: "p99_latency_ms{service=\"search\"} > 500", field: "p99_latency_ms", operator: "gt", value: 500, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "search" },
  { id: "mock-rule-trc-3", _queryTarget: "traces", name: "Error-span spike on payments", description: "Error span count above 50 in 5m", query: "error_count{service=\"payments\"} > 50", field: "error_count", operator: "gt", value: 50, timeWindow: 300, severity: "critical", enabled: true, priority: "P2", service: "payments" },
  { id: "mock-rule-trc-4", _queryTarget: "traces", name: "Slow DB spans on orders", description: "Database span duration above 250ms", query: "db_span_ms{service=\"orders\"} > 250", field: "db_span_ms", operator: "gt", value: 250, timeWindow: 600, severity: "warning", enabled: false, priority: "P4", service: "orders" },
  { id: "mock-rule-log-1", _queryTarget: "logs", name: "ERROR log surge on api-gateway", description: "ERROR-level log rate above baseline", query: "level:ERROR AND service:api-gateway", field: "log_rate", operator: "gt", value: 100, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "api-gateway" },
  { id: "mock-rule-log-2", _queryTarget: "logs", name: "5xx access-log spike", description: "HTTP 5xx access-log rate above 2%", query: "status:>=500", field: "status_5xx_rate", operator: "gt", value: 0.02, timeWindow: 600, severity: "critical", enabled: true, priority: "P2", service: "frontend" },
  { id: "mock-rule-met-1", _queryTarget: "metrics", name: "CPU saturation on api-gateway", description: "CPU utilisation above 85% for 5m", query: "system.cpu.utilization{service=\"api-gateway\"} > 0.85", field: "cpu_utilization", operator: "gt", value: 0.85, timeWindow: 300, severity: "critical", enabled: true, priority: "P1", service: "api-gateway" },
  // ── Seeded platform rule catalog (mirrors backend 01-AlertRulesSeed.ts — 22 rules) ──
  { id: "mock-rule-seed-01", _queryTarget: "metrics", name: "High CPU Usage", description: "Alert when CPU usage exceeds 80% for 5 minutes", query: "avg by (instance) (rate(node_cpu_seconds_total[5m])) > 0.8", field: "cpu_usage_ratio", operator: "gt", value: 0.8, timeWindow: 300, severity: "critical", enabled: true, priority: "P2", service: "infrastructure" },
  { id: "mock-rule-seed-02", _queryTarget: "metrics", name: "High Memory Usage", description: "Alert when memory usage exceeds 85%", query: "(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) > 0.85", field: "memory_usage_ratio", operator: "gt", value: 0.85, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "infrastructure" },
  { id: "mock-rule-seed-03", _queryTarget: "metrics", name: "Service Down", description: "Alert when a service is not responding", query: "up == 0", field: "up", operator: "eq", value: 0, timeWindow: 60, severity: "critical", enabled: true, priority: "P1", service: "platform" },
  { id: "mock-rule-seed-04", _queryTarget: "metrics", name: "High Error Rate", description: "Alert when HTTP error rate exceeds 5%", query: "sum(rate(http_requests_total{status=~\"5..\"}[5m])) / sum(rate(http_requests_total[5m])) > 0.05", field: "http_5xx_ratio", operator: "gt", value: 0.05, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "application" },
  { id: "mock-rule-seed-05", _queryTarget: "metrics", name: "SSL Certificate Expiring in 30 Days", description: "Alert when an HTTPS monitor's SSL certificate will expire within 30 days", query: "min(ssl_days_remaining) < 30", field: "ssl_days_remaining", operator: "lt", value: 30, timeWindow: 3600, severity: "warning", enabled: true, priority: "P3", service: "certificate" },
  { id: "mock-rule-seed-06", _queryTarget: "metrics", name: "SSL Certificate Expiring in 7 Days", description: "Critical alert when an HTTPS monitor's SSL certificate will expire within 7 days", query: "min(ssl_days_remaining) < 7", field: "ssl_days_remaining", operator: "lt", value: 7, timeWindow: 1800, severity: "critical", enabled: true, priority: "P2", service: "certificate" },
  { id: "mock-rule-seed-07", _queryTarget: "metrics", name: "SSL Certificate Expired", description: "Critical alert when an HTTPS monitor's SSL certificate has expired", query: "min(ssl_days_remaining) <= 0", field: "ssl_days_remaining", operator: "lte", value: 0, timeWindow: 300, severity: "critical", enabled: true, priority: "P1", service: "certificate" },
  { id: "mock-rule-seed-08", _queryTarget: "metrics", name: "PostgreSQL Down", description: "PostgreSQL instance is unreachable", query: "pg_up == 0", field: "pg_up", operator: "eq", value: 0, timeWindow: 60, severity: "critical", enabled: true, priority: "P1", service: "postgresql" },
  { id: "mock-rule-seed-09", _queryTarget: "metrics", name: "PostgreSQL Too Many Connections", description: "PostgreSQL is using more than 80% of available connections", query: "sum by (instance) (pg_stat_activity_count) / on(instance) pg_settings_max_connections * 100 > 80", field: "pg_connections_pct", operator: "gt", value: 80, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "postgresql" },
  { id: "mock-rule-seed-10", _queryTarget: "metrics", name: "PostgreSQL Replication Lag", description: "PostgreSQL replication lag exceeds 30 seconds", query: "pg_replication_lag_seconds > 30", field: "pg_replication_lag_seconds", operator: "gt", value: 30, timeWindow: 300, severity: "critical", enabled: true, priority: "P2", service: "postgresql" },
  { id: "mock-rule-seed-11", _queryTarget: "metrics", name: "ClickHouse Down", description: "ClickHouse instance is unreachable or not responding", query: "clickhouse_up == 0", field: "clickhouse_up", operator: "eq", value: 0, timeWindow: 60, severity: "critical", enabled: true, priority: "P1", service: "clickhouse" },
  { id: "mock-rule-seed-12", _queryTarget: "metrics", name: "ClickHouse High Memory Usage", description: "ClickHouse memory usage exceeds 90% of the configured limit", query: "ClickHouseMetrics_MemoryTracking / ClickHouseAsyncMetrics_CGroupMemoryTotal * 100 > 90", field: "clickhouse_memory_pct", operator: "gt", value: 90, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "clickhouse" },
  { id: "mock-rule-seed-13", _queryTarget: "metrics", name: "ClickHouse Replication Lag", description: "ClickHouse replica queue is falling behind", query: "ClickHouseAsyncMetrics_ReplicasMaxAbsoluteDelay > 60", field: "clickhouse_replica_delay_seconds", operator: "gt", value: 60, timeWindow: 300, severity: "critical", enabled: true, priority: "P2", service: "clickhouse" },
  { id: "mock-rule-seed-14", _queryTarget: "metrics", name: "Valkey Down", description: "Valkey instance is unreachable", query: "valkey_up == 0", field: "valkey_up", operator: "eq", value: 0, timeWindow: 60, severity: "critical", enabled: true, priority: "P1", service: "valkey" },
  { id: "mock-rule-seed-15", _queryTarget: "metrics", name: "Valkey High Memory Usage", description: "Valkey memory usage exceeds 90% of maxmemory", query: "valkey_memory_used_bytes / valkey_memory_max_bytes * 100 > 90", field: "valkey_memory_pct", operator: "gt", value: 90, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "valkey" },
  { id: "mock-rule-seed-16", _queryTarget: "metrics", name: "Valkey High Key Eviction Rate", description: "Valkey is evicting keys due to memory pressure", query: "rate(valkey_evicted_keys_total[5m]) > 100", field: "valkey_evicted_keys_rate", operator: "gt", value: 100, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "valkey" },
  { id: "mock-rule-seed-17", _queryTarget: "metrics", name: "NATS Server Down", description: "NATS Core server is unreachable", query: "nats_up == 0", field: "nats_up", operator: "eq", value: 0, timeWindow: 60, severity: "critical", enabled: true, priority: "P1", service: "nats" },
  { id: "mock-rule-seed-18", _queryTarget: "metrics", name: "NATS High Connection Count", description: "NATS Core has an unusually high number of client connections", query: "gnatsd_varz_connections > 10000", field: "nats_connections", operator: "gt", value: 10000, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "nats" },
  { id: "mock-rule-seed-19", _queryTarget: "metrics", name: "NATS Slow Consumers", description: "NATS Core is detecting slow consumers", query: "rate(gnatsd_varz_slow_consumers[5m]) > 0", field: "nats_slow_consumers_rate", operator: "gt", value: 0, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "nats" },
  { id: "mock-rule-seed-20", _queryTarget: "metrics", name: "NATS JetStream Consumer Pending High", description: "A JetStream consumer has a large backlog of pending messages", query: "nats_consumer_num_pending > 10000", field: "nats_consumer_num_pending", operator: "gt", value: 10000, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "nats-jetstream" },
  { id: "mock-rule-seed-21", _queryTarget: "metrics", name: "NATS JetStream Stream Storage High", description: "A JetStream stream is approaching its storage limit", query: "nats_stream_total_bytes / nats_stream_max_bytes * 100 > 85", field: "nats_stream_storage_pct", operator: "gt", value: 85, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "nats-jetstream" },
  { id: "mock-rule-seed-22", _queryTarget: "metrics", name: "NATS JetStream High Redelivery Rate", description: "A JetStream consumer is redelivering messages at a high rate", query: "rate(nats_consumer_redelivered_total[5m]) > 10", field: "nats_consumer_redelivered_rate", operator: "gt", value: 10, timeWindow: 300, severity: "warning", enabled: true, priority: "P3", service: "nats-jetstream" },
];

function buildMockAlertRules(): Array<LogAlertRule & { _queryTarget: string }> {
  const now = Date.now();
  return MOCK_ALERT_RULE_SEEDS.map((s, i) => ({
    _queryTarget: s._queryTarget,
    id: s.id,
    name: s.name,
    description: s.description,
    query: s.query,
    queryLanguage: s._queryTarget === "logs" ? "lucene" : s._queryTarget === "metrics" ? "promql" : "tfql",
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

/** Mock TRIGGERED instances referencing the mock rule ids, so the alert history
 *  tables (traces / logs) render a populated firing + resolved feed. */
function buildMockTriggeredAlerts(): TriggeredAlert[] {
  const now = Date.now();
  const min = 60_000;
  const seeds: Array<Omit<TriggeredAlert, "id">> = [
    { ruleId: "mock-rule-trc-1", ruleName: "High trace error rate on checkout", status: "firing", firedAt: now - 9 * min, value: 7.2, service: "checkout", message: "Error-span ratio 7.2% exceeded 5% threshold" },
    { ruleId: "mock-rule-trc-2", ruleName: "p99 latency SLO breach on search", status: "resolved", firedAt: now - 190 * min, resolvedAt: now - 120 * min, value: 540, service: "search", message: "p99 latency 540ms exceeded 500ms SLO" },
    { ruleId: "mock-rule-trc-3", ruleName: "Error-span spike on payments", status: "firing", firedAt: now - 24 * min, value: 68, service: "payments", message: "68 error spans in 5m (threshold 50)" },
    { ruleId: "mock-rule-trc-2", ruleName: "p99 latency SLO breach on search", status: "resolved", firedAt: now - 600 * min, resolvedAt: now - 540 * min, value: 512, service: "search", message: "p99 latency 512ms exceeded 500ms SLO" },
    { ruleId: "mock-rule-log-1", ruleName: "ERROR log surge on api-gateway", status: "firing", firedAt: now - 18 * min, value: 143, service: "api-gateway", message: "ERROR log rate 143/min above baseline" },
    { ruleId: "mock-rule-met-1", ruleName: "CPU saturation on api-gateway", status: "resolved", firedAt: now - 300 * min, resolvedAt: now - 250 * min, value: 0.91, service: "api-gateway", message: "CPU 91% sustained above 85%" },
  ];
  return seeds.map((s, i) => ({ id: `mock-triggered-${i + 1}`, ...s }));
}

/** Mock RCA analyses, one per (sampled) mock incident, so Operations → RCA
 *  Reports renders a populated feed. Item = RcaAnalysis + the joining incidentId
 *  (useRcasData joins to buildMockIncidents by id). */
function buildMockRcaAnalyses() {
  const now = Date.now();
  const mk = (
    incidentId: string,
    status: RcaStatus,
    analysisType: string,
    model: string,
    minAgo: number,
    content: string | null,
    error?: string,
  ) => {
    const ts = new Date(now - minAgo * 60_000).toISOString();
    return {
      id: `rca-${incidentId}`,
      incidentId,
      status,
      analysisType,
      model,
      generatedAt: ts,
      createdAt: ts,
      content,
      ...(error ? { error } : {}),
    };
  };
  return [
    mk("mock-incident-1", "completed", "auto", "claude-opus-4-8", 6,
      "## Root Cause\nThe 14:00 deploy of `api-gateway` shipped a connection-pool leak; idle connections were never released, driving CPU to 96%.\n\n## Impact\nElevated latency on all `api-gateway` routes for ~8 minutes.\n\n## Remediation\nRoll back the 14:00 deploy and raise the pool ceiling; add a pool-exhaustion alert."),
    mk("mock-incident-3", "completed", "auto", "gpt-4o", 13,
      "## Root Cause\nThe `checkout` 5xx spike traces to a downstream `payments` timeout under load.\n\n## Remediation\nAdd a circuit breaker on the payments client and increase the timeout to 2s."),
    mk("mock-incident-2", "completed", "auto", "claude-sonnet-4-5", 38,
      "## Root Cause\n`cache-redis-02` hit memory pressure from an unbounded key namespace; eviction stalled.\n\n## Remediation\nSet `maxmemory-policy allkeys-lru` and cap the namespace TTL."),
    mk("mock-incident-7", "completed", "manual", "claude-opus-4-8", 300,
      "## Root Cause\nConsumer group `orders` lagged 15k messages after a rebalance storm.\n\n## Remediation\nPin partition assignment and scale consumers from 3 → 5."),
    mk("mock-incident-5", "completed", "auto", "gpt-4o-mini", 180,
      "## Root Cause\n`search` p99 regression from an un-indexed query path introduced in the last release.\n\n## Remediation\nAdd the composite index on (tenant_id, created_at)."),
    mk("mock-incident-8", "failed", "auto", "claude-opus-4-8", 20, null,
      "Analysis aborted: insufficient trace samples for the payments namespace in the window."),
    mk("mock-incident-4", "generating", "auto", "claude-opus-4-8", 3, null),
  ];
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

  // ─── IRM: Root Cause Analysis ────────────────────────────────────────────

  /** Get the RCA artifact for an incident — GET /alert-instances/:id/rca */
  /** List completed Root Cause Analysis (RCA) reports (org-wide, newest first) — GET /alert-instances/rca/analyses */
  async listRcaAnalyses(params?: {
    page?: number;
    pageSize?: number;
  }): Promise<{
    items: Array<{
      id: string;
      incidentId: string;
      status: RcaStatus;
      analysisType: string;
      model?: string;
      error?: string | null;
      generatedAt?: string;
      createdAt: string;
    }>;
    total: number;
    page: number;
    pageSize: number;
  }> {
    if (config.useMock) {
      const items = buildMockRcaAnalyses();
      return { items, total: items.length, page: 1, pageSize: params?.pageSize ?? 20 };
    }
    try {
      const data = await iamClient.get<any>("/alert-instances/rca/analyses", {
        params: { page: params?.page || 1, pageSize: params?.pageSize || 20 },
      });
      const payload = data?.data || data || {};
      return {
        items: Array.isArray(payload.items) ? payload.items : [],
        total: payload.total ?? 0,
        page: payload.page ?? 1,
        pageSize: payload.pageSize ?? 20,
      };
    } catch (e) {
      console.error("[alertingApi] listRcaAnalyses:", e);
      return { items: [], total: 0, page: 1, pageSize: 20 };
    }
  },

  async getRca(incidentId: string): Promise<RcaAnalysis> {
    if (config.useMock) {
      // User-triggered analyses (generateRca) take priority.
      const stored = mockRcaStore.get(incidentId);
      if (stored) return stored;
      // Fall back to the pre-seeded analyses so a completed RCA opened from the
      // list renders its real markdown content instead of "No analysis content".
      const seeded = buildMockRcaAnalyses().find(
        (a) => a.incidentId === incidentId,
      );
      if (seeded) {
        return {
          status: seeded.status,
          content: seeded.content,
          analysisType: seeded.analysisType,
          model: seeded.model,
          generatedAt: seeded.generatedAt
            ? new Date(seeded.generatedAt).getTime()
            : undefined,
          ...(seeded.error ? { error: seeded.error } : {}),
        };
      }
      return { status: "none" as RcaStatus, content: null };
    }
    try {
      const data = await iamClient.get<any>(
        `/alert-instances/${incidentId}/rca`,
      );
      const payload = data?.data || data || {};
      return {
        status: (payload.status ?? "none") as RcaStatus,
        content: payload.content ?? null,
        analysisType: payload.analysisType,
        generatedAt: payload.generatedAt
          ? new Date(payload.generatedAt).getTime()
          : undefined,
        model: payload.model,
        error: payload.error,
      };
    } catch (e) {
      console.error("[alertingApi] getRca:", e);
      return { status: "none", content: null };
    }
  },

  /** Save an AI-chat conversation as a manual RCA report — POST /alert-instances/:id/rca/save-chat */
  async saveChatRca(
    incidentId: string,
    content: string,
    model?: string,
  ): Promise<{ id: string; status: string } | null> {
    if (config.useMock) return { id: `mock-rca-${Date.now()}`, status: "completed" };
    try {
      const data = await iamClient.post<any>(
        `/alert-instances/${incidentId}/rca/save-chat`,
        { content, model },
      );
      const payload = data?.data || data;
      return payload ?? null;
    } catch (e) {
      console.error("[alertingApi] saveChatRca:", e);
      return null;
    }
  },

  /** Trigger manual RCA generation — POST /alert-instances/:id/rca/generate.
   *  Returns the (likely "generating") status; poll getRca for completion. */
  async generateRca(incidentId: string): Promise<RcaAnalysis> {
    if (config.useMock) {
      const title = mockIncidentTitle(incidentId);
      mockRcaStore.set(incidentId, { status: "generating", content: null });
      // Simulate the backend job: the artifact flips to completed shortly after.
      setTimeout(() => {
        mockRcaStore.set(incidentId, {
          status: "completed",
          content: buildMockRcaContent(title),
          analysisType: "heuristic-correlation",
          model: "tfo-rca-v1",
          generatedAt: Date.now(),
        });
      }, 1500);
      return { status: "generating", content: null };
    }
    try {
      const data = await iamClient.post<any>(
        `/alert-instances/${incidentId}/rca/generate`,
      );
      const payload = data?.data || data || {};
      return {
        status: (payload.status ?? "generating") as RcaStatus,
        content: payload.content ?? null,
        analysisType: payload.analysisType,
        generatedAt: payload.generatedAt
          ? new Date(payload.generatedAt).getTime()
          : undefined,
        model: payload.model,
        error: payload.error,
      };
    } catch (e) {
      console.error("[alertingApi] generateRca:", e);
      return {
        status: "failed",
        content: null,
        error: e instanceof Error ? e.message : String(e),
      };
    }
  },

  // ─── IRM: Postmortems ────────────────────────────────────────────────────

  /** Get the postmortem linked to an incident — GET /alert-instances/:id/postmortem */
  async getIncidentPostmortem(incidentId: string): Promise<Postmortem | null> {
    if (config.useMock) {
      return (
        buildMockPostmortems().find((pm) => pm.incidentId === incidentId) ??
        null
      );
    }
    try {
      const data = await iamClient.get<any>(
        `/alert-instances/${incidentId}/postmortem`,
      );
      const payload = data?.data || data;
      return payload ? mapPostmortem(payload) : null;
    } catch (e) {
      console.error("[alertingApi] getIncidentPostmortem:", e);
      return null;
    }
  },

  /** List postmortems (paginated, optional status filter) — GET /postmortems */
  async listPostmortems(params?: {
    page?: number;
    pageSize?: number;
    status?: string;
  }): Promise<{ items: Postmortem[]; total: number }> {
    if (config.useMock) {
      let list = [...buildMockPostmortems()];
      if (params?.status && params.status !== "all") {
        list = list.filter((pm) => pm.status === params.status);
      }
      list.sort((a, b) => b.createdAt - a.createdAt);
      const page = params?.page || 1;
      const pageSize = params?.pageSize || 50;
      const total = list.length;
      return {
        items: list.slice((page - 1) * pageSize, page * pageSize),
        total,
      };
    }
    try {
      const data = await iamClient.get<any>("/postmortems", {
        params: {
          page: params?.page || 1,
          pageSize: params?.pageSize || 50,
          ...(params?.status && params.status !== "all"
            ? { status: params.status }
            : {}),
        },
      });
      const payload = data?.data || data || {};
      const items: Postmortem[] = (Array.isArray(payload.items)
        ? payload.items
        : Array.isArray(payload)
          ? payload
          : []
      ).map(mapPostmortem);
      return { items, total: payload.total ?? items.length };
    } catch (e) {
      console.error("[alertingApi] listPostmortems:", e);
      return { items: [], total: 0 };
    }
  },

  /** Get a full postmortem — GET /postmortems/:id */
  async getPostmortem(id: string): Promise<Postmortem | null> {
    if (config.useMock) {
      return buildMockPostmortems().find((pm) => pm.id === id) ?? null;
    }
    try {
      const data = await iamClient.get<any>(`/postmortems/${id}`);
      const payload = data?.data || data;
      return payload ? mapPostmortem(payload) : null;
    } catch (e) {
      console.error("[alertingApi] getPostmortem:", e);
      return null;
    }
  },

  /** Create a postmortem draft for an incident — POST /postmortems */
  async createPostmortem(
    incidentId: string,
    title?: string,
  ): Promise<Postmortem | null> {
    if (config.useMock) {
      const incidentTitle = mockIncidentTitle(incidentId);
      const now = Date.now();
      const draft: Postmortem = {
        id: `mock-pm-${now}`,
        incidentId,
        incidentTitle,
        title: title || `Postmortem: ${incidentTitle}`,
        summary: "",
        impact: "",
        detection: "",
        response: "",
        lessonsLearned: "",
        actionItems: [],
        status: "draft",
        rcaContent: null,
        createdAt: now,
        updatedAt: now,
      };
      buildMockPostmortems().unshift(draft);
      return draft;
    }
    try {
      const data = await iamClient.post<any>("/postmortems", {
        incidentId,
        ...(title ? { title } : {}),
      });
      const payload = data?.data || data;
      return payload ? mapPostmortem(payload) : null;
    } catch (e) {
      console.error("[alertingApi] createPostmortem:", e);
      return null;
    }
  },

  /** Update postmortem fields — PUT /postmortems/:id */
  async updatePostmortem(
    id: string,
    patch: PostmortemPatch,
  ): Promise<Postmortem | null> {
    if (config.useMock) {
      const store = buildMockPostmortems();
      const idx = store.findIndex((pm) => pm.id === id);
      if (idx === -1) return null;
      store[idx] = {
        ...store[idx],
        ...patch,
        incidentTitle: store[idx].incidentTitle,
        updatedAt: Date.now(),
      };
      return store[idx];
    }
    try {
      // Translate the frontend action-item shape → the backend DTO shape
      // ({ item, owner, dueDate, done }). Sending { description, status } is
      // silently dropped by class-validator, so follow-ups never persisted.
      const body: Record<string, unknown> = { ...patch };
      if (Array.isArray(patch.actionItems)) {
        body.actionItems = patch.actionItems.map((a) => ({
          item: a.description,
          ...(a.assignee ? { owner: a.assignee } : {}),
          ...(a.dueDate ? { dueDate: a.dueDate } : {}),
          done: a.status === "done",
        }));
      }
      const data = await iamClient.put<any>(`/postmortems/${id}`, body);
      const payload = data?.data || data;
      return payload ? mapPostmortem(payload) : null;
    } catch (e) {
      console.error("[alertingApi] updatePostmortem:", e);
      return null;
    }
  },

  /** Submit a postmortem for review — POST /postmortems/:id/submit */
  async submitPostmortem(id: string): Promise<Postmortem | null> {
    if (config.useMock) {
      const pm = buildMockPostmortems().find((p) => p.id === id);
      if (!pm) return null;
      const now = Date.now();
      pm.status = "in_review";
      pm.submittedAt = now;
      pm.updatedAt = now;
      return pm;
    }
    try {
      const data = await iamClient.post<any>(`/postmortems/${id}/submit`);
      const payload = data?.data || data;
      return payload ? mapPostmortem(payload) : null;
    } catch (e) {
      console.error("[alertingApi] submitPostmortem:", e);
      return null;
    }
  },

  /** Publish a postmortem — POST /postmortems/:id/publish */
  async publishPostmortem(id: string): Promise<Postmortem | null> {
    if (config.useMock) {
      const pm = buildMockPostmortems().find((p) => p.id === id);
      if (!pm) return null;
      const now = Date.now();
      pm.status = "published";
      pm.publishedAt = now;
      pm.updatedAt = now;
      return pm;
    }
    try {
      const data = await iamClient.post<any>(`/postmortems/${id}/publish`);
      const payload = data?.data || data;
      return payload ? mapPostmortem(payload) : null;
    } catch (e) {
      console.error("[alertingApi] publishPostmortem:", e);
      return null;
    }
  },

  /** Unpublish a postmortem (→ in_review) so it can be edited — POST /postmortems/:id/unpublish */
  async unpublishPostmortem(id: string): Promise<Postmortem | null> {
    if (config.useMock) {
      const pm = buildMockPostmortems().find((p) => p.id === id);
      if (!pm) return null;
      const now = Date.now();
      pm.status = "in_review";
      pm.publishedAt = undefined;
      pm.updatedAt = now;
      return pm;
    }
    try {
      const data = await iamClient.post<any>(`/postmortems/${id}/unpublish`);
      const payload = data?.data || data;
      return payload ? mapPostmortem(payload) : null;
    } catch (e) {
      console.error("[alertingApi] unpublishPostmortem:", e);
      return null;
    }
  },

  /** Sync the incident's RCA content into the postmortem — POST /postmortems/:id/sync-rca */
  async syncPostmortemRca(id: string): Promise<Postmortem | null> {
    if (config.useMock) {
      const pm = buildMockPostmortems().find((p) => p.id === id);
      if (!pm) return null;
      const rca = mockRcaStore.get(pm.incidentId);
      pm.rcaContent =
        rca?.content ?? buildMockRcaContent(pm.incidentTitle || pm.incidentId);
      pm.updatedAt = Date.now();
      return pm;
    }
    try {
      const data = await iamClient.post<any>(`/postmortems/${id}/sync-rca`);
      const payload = data?.data || data;
      return payload ? mapPostmortem(payload) : null;
    } catch (e: any) {
      console.error("[alertingApi] syncPostmortemRca:", e);
      // Surface the backend reason (e.g. 409 "No completed RCA analysis
      // available", 403 permission) instead of collapsing every error into a
      // silent null so the caller can show a specific message.
      const err = new Error(getApiErrorMessage(e, "Failed to sync RCA"));
      (err as Error & { status?: number }).status = e?.response?.status;
      throw err;
    }
  },

  /** Delete a postmortem — DELETE /postmortems/:id */
  async deletePostmortem(id: string): Promise<boolean> {
    if (config.useMock) {
      const store = buildMockPostmortems();
      const idx = store.findIndex((pm) => pm.id === id);
      if (idx !== -1) store.splice(idx, 1);
      return true;
    }
    try {
      await iamClient.delete(`/postmortems/${id}`);
      return true;
    } catch (e) {
      console.error("[alertingApi] deletePostmortem:", e);
      return false;
    }
  },
};

export default alertingApi;
