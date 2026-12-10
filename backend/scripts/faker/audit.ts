/**
 * audit generator — IAM audit trail with:
 *  - business-hours concentration (trafficWeightedTimestamp)
 *  - realistic action mix per event_type (CH Enum8: DATA | AUTH | SYSTEM)
 *  - lockout patterns: a user trips 3–5 consecutive DENIED logins, then
 *    either recovers or stays locked (brute-force shape SOC dashboards look for)
 *  - failure spike while auth-service is in an incident window
 */
import {
  SEVERITY_IMPACT,
  anyIncidentAt,
  clamp,
  ipv4,
  iso,
  pick,
  randInt,
  trafficWeightedTimestamp,
  type FakerContext,
  uuid,
} from "./context";

export const AUDIT_EVENT_TYPES = ["DATA", "AUTH", "SYSTEM"] as const;
export type AuditEventType = (typeof AUDIT_EVENT_TYPES)[number];

const AUDIT_ACTIONS: [AuditEventType, string][] = [
  ["AUTH", "login"],
  ["AUTH", "logout"],
  ["AUTH", "token.refresh"],
  ["DATA", "iam.user.create"],
  ["DATA", "iam.role.update"],
  ["DATA", "iam.user.delete"],
  ["DATA", "iam.users.list"],
  ["DATA", "audit.export"],
  ["SYSTEM", "iam.permission.grant"],
];

const AUDIT_USERS = [
  { id: "46c30f3f-1eff-4068-9128-e3f4cf4e7d97", email: "admin@telemetryflow.id", first: "Ava", last: "Ng" },
  { id: "9d5f540b-6a3a-4e31-b0f6-55f1b90a978b", email: "operator@telemetryflow.id", first: "Budi", last: "Santoso" },
  { id: "ca854204-9561-415d-9afd-c8ae5cfccbd2", email: "dev@telemetryflow.id", first: "Citra", last: "Wijaya" },
];

const METHODS = ["GET", "GET", "POST", "POST", "PUT", "DELETE"];
const PATHS = [
  "/api/v2/query/metrics",
  "/api/v2/iam/users",
  "/api/v2/audit/logs",
  "/api/v2/alerts",
  "/api/v2/traces",
  "/health",
  "/api/v2/db-monitoring/inventory",
];

export type AuditResult = "SUCCESS" | "FAILURE" | "DENIED";

export interface AuditRow {
  id: string;
  timestamp: string;
  organization_id: string;
  user_id: string;
  user_email: string;
  user_first_name: string;
  user_last_name: string;
  event_type: AuditEventType;
  action: string;
  resource: string;
  resource_id: string;
  result: AuditResult;
  duration_ms: number;
  ip_address: string;
  user_agent: string;
  request_method: string;
  request_path: string;
  session_id: string;
  correlation_id: string;
  error_message: string;
}

function baseRow(ctx: FakerContext, ts: number): Omit<AuditRow, "event_type" | "action" | "result" | "error_message"> {
  const user = pick(ctx.rng, AUDIT_USERS);
  return {
    id: uuid(ctx.rng),
    timestamp: iso(ts),
    organization_id: ctx.orgId,
    user_id: user.id,
    user_email: user.email,
    user_first_name: user.first,
    user_last_name: user.last,
    resource: pick(ctx.rng, ["users", "roles", "permissions", "api-keys", "dashboards", "reports"]),
    resource_id: uuid(ctx.rng),
    duration_ms: randInt(ctx.rng, 3, 400),
    ip_address: ipv4(ctx.rng),
    user_agent: pick(ctx.rng, ["Mozilla/5.0 (Macintosh)", "Mozilla/5.0 (Windows NT 10.0)", "curl/8.4.0", "tfo-agent/1.2.0"]),
    request_method: pick(ctx.rng, METHODS),
    request_path: pick(ctx.rng, PATHS),
    session_id: uuid(ctx.rng),
    correlation_id: uuid(ctx.rng),
  };
}

function drawResult(ctx: FakerContext, ts: number, isAuthEvent: boolean): AuditResult {
  const incident = anyIncidentAt(ctx.incidents, ts);
  let failP = 0.08;
  let denyP = 0.03;
  if (incident && isAuthEvent) {
    failP = clamp(0.05 * SEVERITY_IMPACT[incident.severity].errorRate, 0, 0.45);
    denyP = clamp(failP * 0.6, 0, 0.25);
  }
  const r = ctx.rng();
  if (r < denyP) return "DENIED";
  if (r < denyP + failP) return "FAILURE";
  return "SUCCESS";
}

export function generateAudit(ctx: FakerContext, targetCount?: number): AuditRow[] {
  const count = Math.min(targetCount ?? Math.round(ctx.hours * 300), 3000);
  const rows: AuditRow[] = [];

  // Lockout pattern: one user, 3–5 consecutive denied logins.
  const lockoutLen = randInt(ctx.rng, 3, 5);
  const lockoutAt = trafficWeightedTimestamp(ctx.rng, ctx.from, ctx.now - lockoutLen * 90_000);
  const lockoutUser = pick(ctx.rng, AUDIT_USERS);
  const lockoutIps = Array.from({ length: lockoutLen }, () => ipv4(ctx.rng));
  for (let i = 0; i < lockoutLen; i++) {
    const ts = lockoutAt + i * randInt(ctx.rng, 20_000, 70_000);
    rows.push({
      ...baseRow(ctx, ts),
      user_id: lockoutUser.id,
      user_email: lockoutUser.email,
      user_first_name: lockoutUser.first,
      user_last_name: lockoutUser.last,
      event_type: "AUTH",
      action: "login",
      result: "DENIED",
      error_message: "Invalid credentials",
      ip_address: lockoutIps[i],
      request_method: "POST",
      request_path: "/api/v2/auth/login",
    });
  }

  for (let i = 0; i < count; i++) {
    const ts = trafficWeightedTimestamp(ctx.rng, ctx.from, ctx.now);
    const [eventType, action] = pick(ctx.rng, AUDIT_ACTIONS);
    const isAuthEvent = eventType === "AUTH";
    const result = drawResult(ctx, ts, isAuthEvent);
    rows.push({
      ...baseRow(ctx, ts),
      event_type: eventType,
      action,
      result,
      error_message:
        result === "SUCCESS"
          ? ""
          : pick(ctx.rng, ["Invalid credentials", "Insufficient permissions", "Resource not found", "Concurrent modification"]),
    });
  }
  return rows.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
