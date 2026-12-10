/**
 * network generator — map topology + flows with geographic latency realism:
 *  - connection latency depends on endpoint regions (same-region ms vs
 *    cross-continent tens-to-hundreds of ms)
 *  - PG enums are lowercase (node_type / node_status / connection_type /
 *    connection_status) with only VALID members
 *  - CH flows follow the diurnal traffic curve
 */
import {
  clamp,
  gauss,
  ipv4,
  iso,
  pick,
  randInt,
  trafficFactor,
  type FakerContext,
  uuid,
} from "./context";

/** PG enum node_type — valid members only (no 'queue'!). */
export const NODE_TYPES = [
  "server", "container", "pod", "vm", "load_balancer", "gateway", "firewall",
  "router", "switch", "database", "cache", "cdn", "dns", "external",
  "service", "ingress", "namespace", "deployment",
] as const;

export const NODE_STATUSES = ["healthy", "degraded", "down", "maintenance", "unknown"] as const;
export const CONNECTION_TYPES = ["tcp", "udp", "http", "https", "grpc", "websocket", "dns", "icmp"] as const;
export const CONNECTION_STATUSES = ["established", "listening", "closed", "failed"] as const;

export interface NetworkNodeRow {
  id: string;
  organization_id: string;
  name: string;
  type: string;
  status: string;
  ip_address: string;
  hostname: string;
  tags: string;
  metadata: string;
}

export interface NetworkConnectionRow {
  id: string;
  organization_id: string;
  source_node_id: string;
  target_node_id: string;
  type: string;
  status: string;
  bandwidth: number;
  latency: number;
  packet_loss: number;
}

export interface NetworkFlowRow {
  timestamp: string;
  source_node_id: string;
  target_node_id: string;
  protocol: string;
  bytes: number;
  packets: number;
}

export interface NetworkBundle {
  nodes: NetworkNodeRow[];
  connections: NetworkConnectionRow[];
  flows: NetworkFlowRow[];
}

const REGIONS: Record<string, [number, number]> = {
  ID: [1, 12],
  SG: [1, 10],
  US: [150, 260],
  DE: [140, 230],
};

export function generateNetwork(ctx: FakerContext): NetworkBundle {
  const nodes: NetworkNodeRow[] = [];
  const nodeIds: string[] = [];
  const nodeRegions: Record<string, string> = {};

  for (let i = 0; i < 15; i++) {
    const id = uuid(ctx.rng);
    nodeIds.push(id);
    const type = pick(ctx.rng, NODE_TYPES);
    const region = pick(ctx.rng, ["ID", "ID", "SG", "US", "DE"]);
    nodeRegions[id] = region;
    nodes.push({
      id,
      organization_id: ctx.orgId,
      name: `${type}-${i + 1}`,
      type,
      status: pick(ctx.rng, ["healthy", "healthy", "healthy", "degraded", "down"]),
      ip_address: ipv4(ctx.rng),
      hostname: `host-${i + 1}.internal`,
      tags: JSON.stringify({ env: "production", country: region }),
      metadata: JSON.stringify({ cloud_provider: pick(ctx.rng, ["aws", "gcp", "azure", "on-prem"]) }),
    });
  }

  const connections: NetworkConnectionRow[] = [];
  for (let i = 0; i < 20; i++) {
    const src = pick(ctx.rng, nodeIds);
    let dst = pick(ctx.rng, nodeIds);
    if (src === dst) dst = nodeIds[(nodeIds.indexOf(src) + 1) % nodeIds.length];
    const sameRegion = nodeRegions[src] === nodeRegions[dst];
    const [lo, hi] = sameRegion ? REGIONS[nodeRegions[src]] : [80, 260];
    connections.push({
      id: uuid(ctx.rng),
      organization_id: ctx.orgId,
      source_node_id: src,
      target_node_id: dst,
      type: pick(ctx.rng, CONNECTION_TYPES),
      status: pick(ctx.rng, ["established", "established", "established", "failed"]),
      bandwidth: Math.round(gauss(ctx.rng, 320, 120) * 10) / 10,
      latency: Math.round(clamp(gauss(ctx.rng, (lo + hi) / 2, (hi - lo) / 4), 0.5, 300) * 10) / 10,
      packet_loss: Math.round(ctx.rng() * 2 * 100) / 100,
    });
  }

  const flows: NetworkFlowRow[] = [];
  const flowCount = Math.min(ctx.buckets * 8, 600);
  for (let i = 0; i < flowCount; i++) {
    const src = pick(ctx.rng, nodeIds);
    let dst = pick(ctx.rng, nodeIds);
    if (src === dst) dst = nodeIds[(nodeIds.indexOf(src) + 1) % nodeIds.length];
    const ts = ctx.from + Math.floor(ctx.rng() * (ctx.now - ctx.from));
    const f = trafficFactor(ts) / 1.5;
    const bytes = Math.round(clamp(gauss(ctx.rng, 4.5e5 * f, 1.2e5), 1e3, 2e6));
    flows.push({
      timestamp: iso(ts),
      source_node_id: src,
      target_node_id: dst,
      protocol: pick(ctx.rng, ["tcp", "tcp", "udp", "http", "https", "grpc"]),
      bytes,
      packets: Math.max(1, Math.round(bytes / randInt(ctx.rng, 400, 1400))),
    });
  }
  return { nodes, connections, flows };
}
