/**
 * traces generator — realistic distributed trace trees:
 *  - service DAG (gateway → auth/query/notify → databases) instead of a
 *    random service soup
 *  - parent_span_id references the REAL parent span (referential integrity)
 *  - children start inside the parent's window; root duration covers them
 *  - latency amplification + error CASCADE during incidents (an errored
 *    child marks its parent ERROR, as real instrumentation does)
 */
import {
  SEVERITY_IMPACT,
  clamp,
  hexString,
  incidentAt,
  iso,
  pick,
  randInt,
  trafficWeightedTimestamp,
  type FakerContext,
} from "./context";

type StatusCode = "UNSET" | "OK" | "ERROR";
type SpanKind = "SERVER" | "CLIENT" | "INTERNAL" | "PRODUCER";

export interface TraceEdge {
  svc: string;
  ops: string[];
  /** probability the edge fires on a given request */
  p: number;
  latencyMs: [number, number];
}

/** Downstream targets per service — mirrors the real platform topology. */
export const TRACE_EDGES: Record<string, TraceEdge[]> = {
  "api-gateway": [
    { svc: "auth-service", ops: ["authenticate", "authorize"], p: 0.75, latencyMs: [5, 60] },
    { svc: "query-service", ops: ["execute-query", "fetch-dashboard"], p: 0.55, latencyMs: [20, 250] },
    { svc: "notification-worker", ops: ["dispatch-notification"], p: 0.15, latencyMs: [8, 90] },
  ],
  "query-service": [
    { svc: "clickhouse", ops: ["SELECT metrics", "SELECT logs", "SELECT traces"], p: 0.6, latencyMs: [10, 180] },
    { svc: "postgresql", ops: ["SELECT instances", "INSERT audit"], p: 0.5, latencyMs: [3, 80] },
  ],
  "auth-service": [
    { svc: "postgresql", ops: ["SELECT users", "SELECT roles"], p: 0.9, latencyMs: [2, 40] },
    { svc: "valkey", ops: ["GET session", "SET session"], p: 0.7, latencyMs: [1, 8] },
  ],
};

export interface TraceSpanRow {
  timestamp: string;
  organization_id: string;
  service_name: string;
  trace_id: string;
  span_id: string;
  parent_span_id: string;
  span_name: string;
  span_kind: SpanKind;
  duration_ns: number;
  status_code: StatusCode;
  resource_attributes: Record<string, string>;
  span_attributes: Record<string, string>;
}

interface PlannedSpan {
  svc: string;
  name: string;
  kind: SpanKind;
  start: number;
  durationMs: number;
  parentIdx: number; // index into emit order, -1 for root
  status: StatusCode;
}

const METHODS = ["GET", "GET", "POST", "POST", "PUT", "DELETE"];

/** Duration for one span, amplifying latency when its service is impaired. */
function spanDuration(
  ctx: FakerContext,
  svc: string,
  ts: number,
  base: [number, number],
): number {
  const incident = incidentAt(ctx.incidents, svc, ts);
  const mult = incident ? SEVERITY_IMPACT[incident.severity].latency : 1;
  return Math.max(1, Math.round(randInt(ctx.rng, base[0], base[1]) * mult));
}

function buildTrace(ctx: FakerContext): PlannedSpan[] {
  const rootStart = trafficWeightedTimestamp(ctx.rng, ctx.from, ctx.now - 60_000);
  const spans: PlannedSpan[] = [];
  const rootErrorRate = incidentAt(ctx.incidents, "api-gateway", rootStart)
    ? 0.25
    : 0.02;

  const rootOp = pick(ctx.rng, [
    "POST /api/v2/query/metrics",
    "GET /api/v2/iam/users",
    "POST /api/v2/alerts/:id/evaluate",
    "GET /api/v2/traces",
  ]);

  // Emit children first to learn their extent, then size the root.
  let childEnd = rootStart;
  const rootIdx = spans.length;
  spans.push({
    svc: "api-gateway",
    name: rootOp,
    kind: "SERVER",
    start: rootStart,
    durationMs: 0, // filled after children
    parentIdx: -1,
    status: ctx.rng() < rootErrorRate ? "ERROR" : "UNSET",
  });

  for (const edge of TRACE_EDGES["api-gateway"] ?? []) {
    if (ctx.rng() > edge.p) continue;
    const childStart = rootStart + randInt(ctx.rng, 1, 12);
    const dur = spanDuration(ctx, edge.svc, childStart, edge.latencyMs);
    const incident = incidentAt(ctx.incidents, edge.svc, childStart);
    const errorP = incident ? clamp(0.1 * SEVERITY_IMPACT[incident.severity].errorRate, 0, 0.6) : 0.03;
    const errored = ctx.rng() < errorP;
    const childIdx = spans.length;
    spans.push({
      svc: edge.svc,
      name: pick(ctx.rng, edge.ops),
      kind: "CLIENT",
      start: childStart,
      durationMs: dur,
      parentIdx: rootIdx,
      status: errored ? "ERROR" : "UNSET",
    });
    childEnd = Math.max(childEnd, childStart + dur);

    // second hop: databases called by mid-tier services
    for (const hop of TRACE_EDGES[edge.svc] ?? []) {
      if (ctx.rng() > hop.p) continue;
      const hopStart = childStart + randInt(ctx.rng, 0, Math.max(1, dur - 1));
      const hopDur = spanDuration(ctx, hop.svc, hopStart, hop.latencyMs);
      const hopIncident = incidentAt(ctx.incidents, hop.svc, hopStart);
      const hopErrorP = hopIncident
        ? clamp(0.08 * SEVERITY_IMPACT[hopIncident.severity].errorRate, 0, 0.5)
        : 0.02;
      spans.push({
        svc: hop.svc,
        name: pick(ctx.rng, hop.ops),
        kind: "CLIENT",
        start: hopStart,
        durationMs: Math.min(hopDur, Math.max(1, childStart + dur - hopStart)),
        parentIdx: childIdx,
        status: ctx.rng() < hopErrorP ? "ERROR" : "UNSET",
      });
    }
    // Error cascade: errored child marks the root ERROR too.
    if (errored) spans[rootIdx].status = "ERROR";
  }

  // Root duration covers all children + gateway overhead.
  spans[rootIdx].durationMs = Math.max(
    5,
    childEnd - rootStart + randInt(ctx.rng, 2, 25),
  );
  return spans;
}

export function generateTraces(ctx: FakerContext, targetTraces?: number): TraceSpanRow[] {
  const traces = Math.min(targetTraces ?? Math.round(ctx.hours * 80), 800);
  const rows: TraceSpanRow[] = [];
  for (let t = 0; t < traces; t++) {
    const traceId = hexString(ctx.rng, 32);
    const planned = buildTrace(ctx);
    const spanIds = planned.map(() => hexString(ctx.rng, 16));
    for (let i = 0; i < planned.length; i++) {
      const s = planned[i];
      rows.push({
        timestamp: iso(s.start),
        organization_id: ctx.orgId,
        service_name: s.svc,
        trace_id: traceId,
        span_id: spanIds[i],
        parent_span_id: s.parentIdx < 0 ? "" : spanIds[s.parentIdx],
        span_name: s.name,
        span_kind: s.kind,
        duration_ns: s.durationMs * 1e6,
        status_code: s.status,
        resource_attributes: { "service.name": s.svc },
        span_attributes: {
          "http.method": pick(ctx.rng, METHODS),
          "http.status_code": s.status === "ERROR" ? "500" : "200",
        },
      });
    }
  }
  return rows;
}

export { clamp };
