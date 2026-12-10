import { QueryHandler, IQueryHandler, QueryBus } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import {
  GetServiceTopologyQuery,
  GetNetworkMapQuery,
} from "@/modules/query/application/queries";
import { GetServiceNetworkQuery } from "../queries/GetServiceNetwork.query";

/** Minimal shape of a ServiceNode from GetServiceTopologyQuery. */
interface TopologyServiceNode {
  id: string;
  name: string;
  namespace?: string;
  [key: string]: unknown;
}

/** Raw network_map_nodes row (subset of NODE_COLUMNS in QueryNetworkMap.handler). */
interface NetworkNodeRow {
  n_id?: string;
  id?: string;
  n_name?: string;
  name?: string;
  n_type?: string;
  type?: string;
  n_status?: string;
  status?: string;
  n_namespace?: string;
  namespace?: string;
  n_cluster?: string;
  cluster?: string;
  n_region?: string;
  region?: string;
  n_ip_address?: string;
  ip_address?: string;
  [key: string]: unknown;
}

/** Raw network_map_connections row (subset of CONNECTION_COLUMNS). */
interface NetworkConnectionRow {
  c_id?: string;
  id?: string;
  c_source_node_id?: string;
  source_node_id?: string;
  c_target_node_id?: string;
  target_node_id?: string;
  c_type?: string;
  type?: string;
  c_status?: string;
  status?: string;
  c_protocol?: string;
  protocol?: string;
  c_bandwidth?: number | string | null;
  bandwidth?: number | string | null;
  c_latency?: number | string | null;
  latency?: number | string | null;
  c_packet_loss?: number | string | null;
  packet_loss?: number | string | null;
  [key: string]: unknown;
}

/** A single network flow surfaced to the UI (real NWM connection fields only). */
interface ServiceNetworkFlow {
  id: string;
  source: string;
  target: string;
  protocol: string;
  type: string;
  status: string;
  bandwidth: number | null;
  latency: number | null;
  packetLoss: number | null;
}

/**
 * Get Service Network Handler — Phase 5 (Network correlation).
 *
 * DELEGATES (no new SQL) to GetServiceTopologyQuery (to resolve the service's
 * namespace) and GetNetworkMapQuery (namespace-scoped NWM nodes + connections).
 * Builds a network subgraph (ServiceNode/ServiceDependency-shaped, so the
 * existing ServiceNodeGraph can render it) plus a flows table and a 4-value stat
 * rollup. Everything is real; an absent namespace or empty namespace yields an
 * empty graph/flows with zeroed stats (no fabrication).
 */
@QueryHandler(GetServiceNetworkQuery)
export class GetServiceNetworkHandler
  implements IQueryHandler<GetServiceNetworkQuery>
{
  private readonly logger = new Logger(GetServiceNetworkHandler.name);

  constructor(private readonly queryBus: QueryBus) {}

  async execute(query: GetServiceNetworkQuery) {
    const wantName = query.name?.trim();
    const wantNs = query.namespace?.trim();

    // 1. Resolve the target service (mainly to learn its namespace).
    let allServices: TopologyServiceNode[] = [];
    try {
      const topology = (await this.queryBus.execute(
        new GetServiceTopologyQuery(query.tenantContext),
      )) as { services?: TopologyServiceNode[] } | null;
      allServices = Array.isArray(topology?.services) ? topology!.services : [];
    } catch (err) {
      this.logger.warn(`Network topology resolve failed: ${err}`);
    }

    const target =
      allServices.find(
        (s) => !!wantName && !!wantNs && s.name === wantName && s.namespace === wantNs,
      ) ??
      allServices.find((s) => s.id === query.serviceId) ??
      allServices.find((s) => !!wantName && s.name === wantName) ??
      allServices.find((s) => s.name === query.serviceId) ??
      null;

    const serviceName = wantName || target?.name || query.serviceId;
    const namespace = wantNs || target?.namespace || null;

    const emptyStat = {
      connectedNodes: 0,
      ingressBytesPerSec: null as number | null,
      egressBytesPerSec: null as number | null,
      activeFlows: 0,
    };
    const serviceEnvelope = {
      id: query.serviceId,
      name: query.name ?? serviceName,
      namespace,
    };

    // No namespace → no real service↔network mapping. Honest empty result.
    if (!namespace) {
      return {
        service: serviceEnvelope,
        graph: { nodes: [], edges: [] },
        flows: [],
        stat: emptyStat,
      };
    }

    // 2. Namespace-scoped NWM nodes + connections (delegated, no new SQL).
    let nodeRows: NetworkNodeRow[] = [];
    let connRows: NetworkConnectionRow[] = [];
    try {
      const map = (await this.queryBus.execute(
        new GetNetworkMapQuery(query.tenantContext, undefined, namespace),
      )) as { nodes?: NetworkNodeRow[]; connections?: NetworkConnectionRow[] } | null;
      nodeRows = Array.isArray(map?.nodes) ? map!.nodes : [];
      connRows = Array.isArray(map?.connections) ? map!.connections : [];
    } catch (err) {
      this.logger.warn(`Network map failed for ns "${namespace}": ${err}`);
    }

    if (nodeRows.length === 0) {
      return {
        service: serviceEnvelope,
        graph: { nodes: [], edges: [] },
        flows: [],
        stat: emptyStat,
      };
    }

    // 3. Map NWM nodes → ServiceNode-shaped graph nodes (real fields; RED = 0,
    //    a network node has no request/error/latency signal).
    const nodeName = new Map<string, string>();
    const nsNodeIds = new Set<string>();
    const nodes = nodeRows.map((r) => {
      const id = String(r.n_id ?? r.id ?? "");
      const name = String(r.n_name ?? r.name ?? id);
      nodeName.set(id, name);
      nsNodeIds.add(id);
      return {
        id,
        name,
        displayName: name,
        type: String(r.n_type ?? r.type ?? "network"),
        status: String(r.n_status ?? r.status ?? "unknown"),
        version: "",
        namespace: String(r.n_namespace ?? r.namespace ?? namespace),
        environment: "",
        language: "",
        framework: "",
        owner: "",
        repository: "",
        description: "",
        instances: 1,
        tags: [] as string[],
        cluster: (r.n_cluster ?? r.cluster ?? undefined) as string | undefined,
        region: (r.n_region ?? r.region ?? undefined) as string | undefined,
        serviceIdentity: `${namespace}/${name}`,
        metrics: {
          requestRate: 0,
          errorRate: 0,
          p50Latency: 0,
          p75Latency: 0,
          p90Latency: 0,
          p95Latency: 0,
          p99Latency: 0,
          avgLatency: 0,
          successRate: 0,
          throughput: 0,
          saturation: 0,
          availability: 0,
        },
        createdAt: 0,
        updatedAt: 0,
        lastSeenAt: 0,
      };
    });

    // 4. Map connections → ServiceDependency-shaped edges + flow rows.
    const num = (v: unknown): number | null => {
      if (v === null || v === undefined || v === "") return null;
      const n = typeof v === "number" ? v : Number(v);
      return Number.isFinite(n) ? n : null;
    };

    const edges: Array<Record<string, unknown>> = [];
    const flows: ServiceNetworkFlow[] = [];
    let ingress = 0;
    let egress = 0;
    let hasBandwidth = false;

    for (const c of connRows) {
      const id = String(c.c_id ?? c.id ?? "");
      const src = String(c.c_source_node_id ?? c.source_node_id ?? "");
      const tgt = String(c.c_target_node_id ?? c.target_node_id ?? "");
      const protocol = String(c.c_protocol ?? c.protocol ?? "");
      const type = String(c.c_type ?? c.type ?? "network");
      const status = String(c.c_status ?? c.status ?? "unknown");
      const bandwidth = num(c.c_bandwidth ?? c.bandwidth);
      const latency = num(c.c_latency ?? c.latency);
      const packetLoss = num(c.c_packet_loss ?? c.packet_loss);

      edges.push({
        id,
        sourceServiceId: src,
        targetServiceId: tgt,
        type: type || "network",
        protocol,
        requestRate: 0,
        errorRate: 0,
        avgLatency: latency ?? 0,
        p99Latency: 0,
        isHealthy: (packetLoss ?? 0) === 0,
        isCriticalPath: false,
        metadata: {},
        discoveredAt: 0,
        lastSeenAt: 0,
      });

      flows.push({
        id,
        source: nodeName.get(src) ?? src,
        target: nodeName.get(tgt) ?? tgt,
        protocol,
        type,
        status,
        bandwidth,
        latency,
        packetLoss,
      });

      if (bandwidth !== null) {
        hasBandwidth = true;
        // Direction relative to the namespace subgraph: a connection whose
        // TARGET is in-namespace carries ingress bandwidth; whose SOURCE is
        // in-namespace carries egress bandwidth.
        if (nsNodeIds.has(tgt)) ingress += bandwidth;
        if (nsNodeIds.has(src)) egress += bandwidth;
      }
    }

    return {
      service: serviceEnvelope,
      graph: { nodes, edges },
      flows,
      stat: {
        connectedNodes: nodes.length,
        ingressBytesPerSec: hasBandwidth ? ingress : null,
        egressBytesPerSec: hasBandwidth ? egress : null,
        activeFlows: flows.length,
      },
    };
  }
}
