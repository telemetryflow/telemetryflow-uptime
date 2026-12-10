/**
 * uptime generator — monitors + checks with realistic SLO shape:
 *  - baseline availability 99.9% (failure 0.1%, timeout 0.2%)
 *  - monitors are MAPPED to services; during that service's incident the
 *    monitor actually fails (checks correlate with traces/logs incidents)
 *  - response time follows the same diurnal + incident latency multipliers
 */
import {
  SEVERITY_IMPACT,
  clamp,
  gauss,
  incidentAt,
  iso,
  type FakerContext,
  uuid,
} from "./context";

/** CH Enum8 — lowercase, exactly these members. */
export const MONITOR_TYPES = [
  "http", "https", "tcp", "ping", "dns", "udp", "smtp", "pop3", "imap",
  "keyword", "json_query", "grpc", "docker", "postgres", "mysql", "mongodb",
  "redis", "kafka", "rabbitmq", "mqtt", "websocket", "ssl_certificate",
  "game_server", "custom",
] as const;

/** CH Enum8 for uptime_checks.status. */
export const CHECK_STATUSES = ["success", "failure", "timeout", "error"] as const;

export interface UptimeMonitorRow {
  id: string;
  organization_id: string;
  name: string;
  url: string;
  type: string;
  interval: number;
  timeout: number;
  is_active: boolean;
  is_paused: boolean;
  next_check_at: string;
}

export interface UptimeCheckRow {
  monitor_id: string;
  timestamp: string;
  status: string;
  response_time_ms: number;
  status_code: number | null;
  error_message: string;
}

export interface UptimeBundle {
  monitors: UptimeMonitorRow[];
  checks: UptimeCheckRow[];
}

const MONITORS: { name: string; url: string; type: string; service: string }[] = [
  { name: "api-gateway", url: "https://api.telemetryflow.id/health", type: "http", service: "api-gateway" },
  { name: "ingest-collector", url: "https://collector.telemetryflow.id:4318", type: "http", service: "ingest-collector" },
  { name: "postgres-primary", url: "db.internal:5432", type: "postgres", service: "query-service" },
  { name: "clickhouse", url: "ch.internal:8123", type: "tcp", service: "query-service" },
  { name: "nats-core", url: "nats.internal:4222", type: "tcp", service: "notification-worker" },
];

const BASE_LATENCY: Record<string, [number, number]> = {
  http: [35, 140],
  https: [45, 180],
  tcp: [1, 8],
  postgres: [2, 18],
};

export function generateUptime(ctx: FakerContext): UptimeBundle {
  const monitors: UptimeMonitorRow[] = [];
  const checks: UptimeCheckRow[] = [];

  for (const m of MONITORS) {
    const id = uuid(ctx.rng);
    monitors.push({
      id,
      organization_id: ctx.orgId,
      name: m.name,
      url: m.url,
      type: m.type,
      interval: 60,
      timeout: 10,
      is_active: true,
      is_paused: false,
      next_check_at: iso(ctx.now),
    });

    const [lo, hi] = BASE_LATENCY[m.type] ?? [5, 60];
    for (let b = 0; b < ctx.buckets; b++) {
      const ts = ctx.from + ((ctx.now - ctx.from) * b) / Math.max(ctx.buckets - 1, 1);
      const incident = incidentAt(ctx.incidents, m.service, ts);

      let status: string;
      let statusCode: number | null = m.type.startsWith("http") ? 200 : null;
      let errorMessage = "";
      if (incident) {
        // Incident on the mapped service: mostly failing
        const r = ctx.rng();
        if (r < 0.6) {
          status = "failure";
          statusCode = m.type.startsWith("http") ? 503 : null;
          errorMessage = "connection refused";
        } else if (r < 0.75) {
          status = "timeout";
          errorMessage = "request timed out after 10000ms";
          statusCode = null;
        } else {
          status = "success";
        }
      } else {
        // 99.9% SLO baseline
        const r = ctx.rng();
        if (r < 0.001) {
          status = "failure";
          statusCode = m.type.startsWith("http") ? 502 : null;
          errorMessage = "bad gateway";
        } else if (r < 0.003) {
          status = "timeout";
          errorMessage = "request timed out after 10000ms";
          statusCode = null;
        } else {
          status = "success";
        }
      }

      const latencyMult = incident ? SEVERITY_IMPACT[incident.severity].latency : 1;
      const responseMs =
        status === "timeout"
          ? 10000
          : Math.round(clamp(gauss(ctx.rng, ((lo + hi) / 2) * latencyMult, (hi - lo) / 4), 1, 9999));

      checks.push({
        monitor_id: id,
        timestamp: iso(ts),
        status,
        response_time_ms: responseMs,
        status_code: statusCode,
        error_message: errorMessage,
      });
    }
  }
  return { monitors, checks };
}
