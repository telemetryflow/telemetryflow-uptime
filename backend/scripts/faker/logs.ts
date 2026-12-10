/**
 * logs generator — OTLP-shaped service logs with:
 *  - diurnal volume (more events during business hours)
 *  - incident-correlated error bursts on the affected service
 *  - severity levels following a realistic weighted distribution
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

export const LEVELS = ["trace", "debug", "info", "warn", "error", "fatal"] as const;
export type LogLevel = (typeof LEVELS)[number];
const LEVEL_WEIGHTS = [0.02, 0.08, 0.68, 0.12, 0.08, 0.02];

export const SEVERITY_NUMBER: Record<LogLevel, number> = {
  trace: 1,
  debug: 5,
  info: 9,
  warn: 13,
  error: 17,
  fatal: 21,
};

const LOG_TEMPLATES: Record<string, string[]> = {
  info: [
    "request completed status=200 method={m} path={p} duration={d}ms",
    "connection pool acquired size={n} waiting=0",
    "cache hit ratio={p}% keys={n}",
    "scheduled job completed name=retention-sweep removed={n}",
    "user session refreshed userId={id} ttl=900",
  ],
  warn: [
    "slow query detected duration={d}ms query=SELECT ... FROM orders WHERE ...",
    "connection pool saturated size={n} waiting={n}",
    "retrying upstream call attempt={n} backoff={d}ms",
    "disk usage above threshold path=/var/lib current={p}%",
    "rate limit approaching key=api:tenant:{id} used={n}/10000",
  ],
  error: [
    "upstream connection refused host=db-{n}.internal port=5432",
    "query failed code=23505 constraint=users_email_key",
    "timeout waiting for lock table=instances waited={d}ms",
    "failed to publish event topic=orders.created err=broker unavailable",
    "unhandled exception TypeError: Cannot read properties of undefined",
  ],
  fatal: [
    "out of memory worker=ingest-3 rss={n}MB limit=512MB",
    "database unreachable all retries exhausted",
    "data corruption detected partition=2026-08 segment={n}",
  ],
};

const METHODS = ["GET", "GET", "GET", "POST", "POST", "PUT", "DELETE", "PATCH"];
const PATHS = [
  "/api/v2/query/metrics",
  "/api/v2/iam/users",
  "/api/v2/audit/logs",
  "/api/v2/alerts",
  "/api/v2/traces",
  "/health",
  "/api/v2/db-monitoring/inventory",
];

function renderBody(rng: () => number, level: LogLevel): string {
  const pool = LOG_TEMPLATES[level] ?? LOG_TEMPLATES.info;
  const tpl = pick(rng, pool);
  return tpl
    .replace("{m}", pick(rng, METHODS))
    .replace("{p}", pick(rng, PATHS))
    .replace(/\{d\}/g, () => String(randInt(rng, 5, 5000)))
    .replace(/\{n\}/g, () => String(randInt(rng, 1, 900)))
    .replace(/\{p\}/g, () => String(randInt(rng, 55, 99)))
    .replace(/\{id\}/g, () => hexString(rng, 8));
}

/**
 * Draw a level: baseline weights, but during an incident on `service` the
 * error/fatal share is amplified by the severity multiplier.
 */
export function drawLevel(
  rng: () => number,
  incidentMultiplier: number,
): LogLevel {
  const w = [...LEVEL_WEIGHTS];
  w[4] *= incidentMultiplier; // error
  w[5] *= Math.min(incidentMultiplier, 6); // fatal capped — never dominates
  const total = w.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < LEVELS.length; i++) {
    r -= w[i];
    if (r < 0) return LEVELS[i];
  }
  return "info";
}

export interface LogRow {
  timestamp: string;
  organization_id: string;
  service_name: string;
  severity_text: string;
  severity_number: number;
  body: string;
  trace_id: string;
  span_id: string;
  resource_attributes: Record<string, string>;
  log_attributes: Record<string, string>;
}

export function generateLogs(ctx: FakerContext, targetCount?: number): LogRow[] {
  const count = Math.min(targetCount ?? Math.round(ctx.hours * 1200), 15000);
  const rows: LogRow[] = [];
  for (let i = 0; i < count; i++) {
    const ts = trafficWeightedTimestamp(ctx.rng, ctx.from, ctx.now);
    const svc = pick(ctx.rng, ctx.services);
    const incident = incidentAt(ctx.incidents, svc, ts);
    const multiplier = incident ? SEVERITY_IMPACT[incident.severity].errorRate : 1;
    const level = drawLevel(ctx.rng, multiplier);
    const host = pick(ctx.rng, ctx.hosts.slice(0, 8));
    rows.push({
      timestamp: iso(ts),
      organization_id: ctx.orgId,
      service_name: svc,
      severity_text: level.toUpperCase(),
      severity_number: SEVERITY_NUMBER[level],
      body: renderBody(ctx.rng, level),
      trace_id: hexString(ctx.rng, 32),
      span_id: hexString(ctx.rng, 16),
      resource_attributes: {
        "service.name": svc,
        "deployment.environment": "production",
        host,
      },
      log_attributes: {
        region: pick(ctx.rng, ["ap-southeast-1", "us-east-1", "eu-west-1"]),
      },
    });
  }
  return rows.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export { clamp };
