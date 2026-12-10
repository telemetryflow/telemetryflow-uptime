/**
 * metrics generator — correlated host fleet telemetry:
 *  - per-host baselines (CPU/mem personality) that persist across the window
 *  - diurnal modulation (trafficFactor) on CPU, network, request rate
 *  - incident windows push CPU up and request rate down
 *  - disk drifts slowly upward (monotonic fill, like a real disk)
 */
import {
  type FakerContext,
  clamp,
  gauss,
  incidentAt,
  iso,
  trafficFactor,
  SEVERITY_IMPACT,
} from "./context";

export const METRIC_NAMES = [
  "cpu.usage",
  "memory.usedPercent",
  "disk.usedPercent",
  "network.bytesSent",
  "network.bytesRecv",
  "http.requests.total",
] as const;

interface HostProfile {
  host: string;
  baseCpu: number;
  baseMem: number;
  disk: number;
  netBase: number;
  reqBase: number;
}

export interface MetricRow {
  timestamp: string;
  organization_id: string;
  service_name: string;
  metric_name: string;
  value: number;
  attributes: Record<string, string>;
}

function buildProfiles(ctx: FakerContext): HostProfile[] {
  return ctx.hosts.slice(0, 8).map((host) => ({
    host,
    baseCpu: clamp(gauss(ctx.rng, 38, 12), 8, 78),
    baseMem: clamp(gauss(ctx.rng, 62, 9), 30, 88),
    disk: clamp(gauss(ctx.rng, 48, 15), 18, 78),
    netBase: clamp(gauss(ctx.rng, 3.2e6, 1.1e6), 5e5, 7e6),
    reqBase: clamp(gauss(ctx.rng, 2400, 700), 800, 4200),
  }));
}

export function generateMetrics(ctx: FakerContext): MetricRow[] {
  const profiles = buildProfiles(ctx);
  const rows: MetricRow[] = [];
  for (const p of profiles) {
    let disk = p.disk;
    for (let b = 0; b <= ctx.buckets; b++) {
      const ts = ctx.from + ((ctx.now - ctx.from) * b) / ctx.buckets;
      // diurnal in [0.4, 1.0]: night → low utilisation, midday → peak
      const diurnal = 0.4 + 0.6 * trafficFactor(ts) / 1.5;
      const incident = incidentAt(ctx.incidents, "api-gateway", ts);
      const boost = incident ? SEVERITY_IMPACT[incident.severity].cpuBoost : 0;

      const cpu = clamp(gauss(ctx.rng, p.baseCpu * diurnal + boost, 3.5), 1, 99.5);
      const mem = clamp(gauss(ctx.rng, p.baseMem + 3 * Math.sin(b / 9), 2), 5, 97);
      disk = Math.min(99, disk + ctx.rng() * 0.05); // monotonic slow fill
      const sent = clamp(gauss(ctx.rng, p.netBase * diurnal, p.netBase * 0.12), 1e4, 9e6);
      const recv = clamp(gauss(ctx.rng, p.netBase * 1.4 * diurnal, p.netBase * 0.15), 1e4, 9e6);
      const reqs = Math.max(
        0,
        Math.round(
          gauss(
            ctx.rng,
            p.reqBase * diurnal * (incident ? 0.55 : 1),
            p.reqBase * 0.08,
          ),
        ),
      );

      const values: Record<string, number> = {
        "cpu.usage": Math.round(cpu * 100) / 100,
        "memory.usedPercent": Math.round(mem * 100) / 100,
        "disk.usedPercent": Math.round(disk * 100) / 100,
        "network.bytesSent": Math.round(sent),
        "network.bytesRecv": Math.round(recv),
        "http.requests.total": reqs,
      };
      for (const name of METRIC_NAMES) {
        rows.push({
          timestamp: iso(ts),
          organization_id: ctx.orgId,
          service_name: p.host,
          metric_name: name,
          value: values[name],
          attributes: { host: p.host, instance: p.host },
        });
      }
    }
  }
  return rows;
}
