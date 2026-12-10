import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { NetworkNodeRepository } from "../persistence/NetworkNodeRepository";
import { NetworkConnectionRepository } from "../persistence/NetworkConnectionRepository";
import { NetworkNodeStatus, NodeType } from "../../domain/aggregates/NetworkNode";
import { ConnectionType, ConnectionStatus } from "../../domain/aggregates/NetworkConnection";

// ── Inbound DTO shapes (sent by telemetryflow-agent) ─────────────────────────

export interface EbpfFlowDto {
  /** Source service / process name */
  clientService: string;
  clientIp: string;
  clientPort: number;
  /** Destination service / resolved hostname / IP */
  serverService: string;
  serverIp: string;
  serverPort: number;
  protocol: string;          // tcp | udp | http | https | grpc
  bytesSent: number;
  bytesReceived: number;
  packetsSent: number;
  packetsReceived: number;
  retransmits: number;
  rttMs: number;
  isExternal: boolean;
  countryCode?: string;
  cloudProvider?: string;
  durationMs: number;
  /** Agent-assigned timestamp (ISO 8601) */
  timestamp?: string;
  pid?: number;
  processName?: string;
  containerId?: string;
  podName?: string;
  namespace?: string;
}

export interface EbpfDnsDto {
  clientService: string;
  clientIp: string;
  dnsServerName: string;
  dnsServerIp: string;
  query: string;
  queryType: string;      // A | AAAA | CNAME | MX | TXT | PTR | SRV
  responseCode: string;   // NOERROR | NXDOMAIN | SERVFAIL | REFUSED
  latencyMs: number;
  answers: number;
  isError: boolean;
  /** ISO 8601 */
  timestamp?: string;
}

export interface EbpfIngestionResult {
  flowsIngested: number;
  dnsIngested: number;
  nodesDiscovered: number;
}

/**
 * Receives eBPF-captured flow and DNS data from the TelemetryFlow Agent.
 * Writes directly to ClickHouse and upserts topology nodes/connections.
 *
 * The agent collects data using kernel eBPF programs (socket filters, kprobes,
 * tracepoints) and batches events before sending to this service.
 */
@Injectable()
export class EbpfIngestionService {
  private readonly logger = new Logger(EbpfIngestionService.name);

  constructor(
    private readonly clickHouseService: ClickHouseService,
    private readonly nodeRepository: NetworkNodeRepository,
    private readonly connectionRepository: NetworkConnectionRepository,
  ) {}

  /**
   * Ingest a batch of eBPF-captured network flows.
   * Called by agents via POST /api/v2/monitoring/network-map/ebpf/flows
   */
  async ingestFlows(
    organizationId: string,
    flows: EbpfFlowDto[],
  ): Promise<{ ingested: number; discovered: number }> {
    if (!flows.length) return { ingested: 0, discovered: 0 };

    const db = this.clickHouseService.getDatabase();
    const flowsTable = `${db}.network_map_flows`;
    const ts = new Date().toISOString().replace("T", " ").replace("Z", "");

    // Write to ClickHouse
    const rows = flows.map((f) => ({
      organization_id: organizationId,
      timestamp: f.timestamp
        ? f.timestamp.replace("T", " ").replace("Z", "")
        : ts,
      client_service: f.clientService || f.processName || "unknown",
      client_ip: f.clientIp,
      client_port: f.clientPort,
      server_service: f.serverService,
      server_ip: f.serverIp,
      server_port: f.serverPort,
      protocol: f.protocol,
      bytes_sent: f.bytesSent,
      bytes_received: f.bytesReceived,
      packets_sent: f.packetsSent,
      packets_received: f.packetsReceived,
      retransmits: f.retransmits,
      rtt_ms: f.rttMs,
      is_external: f.isExternal ? 1 : 0,
      country_code: f.countryCode ?? "",
      cloud_provider: f.cloudProvider ?? "",
      source: "ebpf",
    }));

    try {
      await this.clickHouseService.getClient().insert({
        table: flowsTable,
        values: rows,
        format: "JSONEachRow",
        // Without these settings the raw client insert silently no-ops on this
        // ClickHouse build (same fix as the SNMP interface-metric ingestion).
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1 },
      });
    } catch (err: any) {
      this.logger.error(`[eBPF] Flow insert failed: ${err?.message}`);
    }

    // Auto-discover topology nodes + connections from flows
    let discovered = 0;
    for (const f of flows) {
      const d = await this.upsertFlowTopology(organizationId, f);
      discovered += d;
    }

    return { ingested: flows.length, discovered };
  }

  /**
   * Ingest a batch of eBPF-captured DNS observations.
   * Called by agents via POST /api/v2/monitoring/network-map/ebpf/dns
   */
  async ingestDns(
    organizationId: string,
    records: EbpfDnsDto[],
  ): Promise<{ ingested: number }> {
    if (!records.length) return { ingested: 0 };

    const db = this.clickHouseService.getDatabase();
    const dnsTable = `${db}.network_map_dns_queries`;
    const ts = new Date().toISOString().replace("T", " ").replace("Z", "");

    const rows = records.map((r) => ({
      id: undefined, // auto-generated by CH
      organization_id: organizationId,
      timestamp: r.timestamp
        ? r.timestamp.replace("T", " ").replace("Z", "")
        : ts,
      client_service: r.clientService,
      client_ip: r.clientIp,
      dns_server_name: r.dnsServerName,
      dns_server_ip: r.dnsServerIp,
      query: r.query,
      query_type: r.queryType,
      response_code: r.responseCode,
      latency_ms: r.latencyMs,
      answers: r.answers,
      is_error: r.isError ? 1 : 0,
      source: "ebpf",
    }));

    try {
      await this.clickHouseService.getClient().insert({
        table: dnsTable,
        values: rows,
        format: "JSONEachRow",
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1 },
      });
    } catch (err: any) {
      this.logger.error(`[eBPF] DNS insert failed: ${err?.message}`);
    }

    return { ingested: records.length };
  }

  // ── Topology auto-discovery ───────────────────────────────────────────────

  private async upsertFlowTopology(
    organizationId: string,
    f: EbpfFlowDto,
  ): Promise<number> {
    let discovered = 0;

    if (!f.clientService && !f.clientIp) return 0;
    if (!f.serverService && !f.serverIp) return 0;

    // Source node
    const sourceName = f.clientService || f.clientIp;
    let sourceNode = await this.nodeRepository.findByName(organizationId, sourceName);
    if (!sourceNode) {
      sourceNode = await this.nodeRepository.create({
        name: sourceName,
        type: this.inferNodeType(f.clientService, f.clientPort),
        status: NetworkNodeStatus.HEALTHY,
        ipAddress: f.clientIp || null,
        hostname: f.clientService || f.clientIp,
        namespace: f.namespace || null,
        organizationId,
        tags: [
          "discovered", "ebpf",
          ...(f.containerId ? ["container"] : []),
          ...(f.podName ? ["kubernetes"] : []),
        ],
        discoveredFrom: "ebpf",
        lastSeenAt: new Date(),
        metadata: {
          pid: f.pid,
          processName: f.processName,
          containerId: f.containerId,
          podName: f.podName,
        },
      });
      discovered++;
    } else {
      await this.nodeRepository.update(sourceNode.id, {
        status: NetworkNodeStatus.HEALTHY,
        lastSeenAt: new Date(),
        discoveredFrom: "ebpf",
      });
    }

    // Target node
    const targetName = f.serverService || f.serverIp;
    const targetIsExternal = f.isExternal;
    let targetNode = await this.nodeRepository.findByName(organizationId, targetName);
    if (!targetNode) {
      targetNode = await this.nodeRepository.create({
        name: targetName,
        type: targetIsExternal
          ? NodeType.EXTERNAL
          : this.inferNodeType(f.serverService, f.serverPort),
        status: NetworkNodeStatus.HEALTHY,
        ipAddress: f.serverIp || null,
        hostname: f.serverService || f.serverIp,
        port: f.serverPort || null,
        isExternal: targetIsExternal,
        countryCode: f.countryCode || null,
        cloudProvider: f.cloudProvider || null,
        organizationId,
        tags: [
          "discovered", "ebpf",
          ...(targetIsExternal ? ["external"] : []),
        ],
        discoveredFrom: "ebpf",
        lastSeenAt: new Date(),
      });
      discovered++;
    } else {
      await this.nodeRepository.update(targetNode.id, {
        status: NetworkNodeStatus.HEALTHY,
        lastSeenAt: new Date(),
        discoveredFrom: "ebpf",
      });
    }

    // Connection
    const existing = await this.connectionRepository.findByOrganizationId(organizationId);
    const alreadyExists = existing.some(
      (c) => c.sourceNodeId === sourceNode.id && c.targetNodeId === targetNode.id,
    );
    if (!alreadyExists) {
      const connType = this.inferConnectionType(f.protocol, f.serverPort);
      await this.connectionRepository.create({
        sourceNodeId: sourceNode.id,
        targetNodeId: targetNode.id,
        type: connType,
        status: ConnectionStatus.ESTABLISHED,
        targetPort: f.serverPort || null,
        protocol: f.protocol,
        latency: f.rttMs,
        organizationId,
        metadata: { discoveredFrom: "ebpf", rttMs: f.rttMs },
      });
    }

    return discovered;
  }

  private inferNodeType(service: string, port: number): NodeType {
    const s = (service ?? "").toLowerCase();
    if (s.includes("postgres") || s.includes("mysql") || s.includes("mongo") || port === 5432 || port === 3306 || port === 27017)
      return NodeType.DATABASE;
    if (s.includes("redis") || s.includes("memcache") || port === 6379 || port === 11211)
      return NodeType.CACHE;
    if (s.includes("clickhouse") || port === 9000 || port === 8123)
      return NodeType.DATABASE;
    if (s.includes("nginx") || s.includes("haproxy") || s.includes("envoy") || port === 443 || port === 80)
      return NodeType.LOAD_BALANCER;
    if (s.includes("dns") || port === 53)
      return NodeType.DNS_SERVER;
    if (s.includes("gateway") || s.includes("ingress") || s.includes("kong"))
      return NodeType.GATEWAY;
    return NodeType.SERVER;
  }

  private inferConnectionType(protocol: string, port: number): ConnectionType {
    const p = (protocol ?? "").toLowerCase();
    if (p === "https" || port === 443) return ConnectionType.HTTPS;
    if (p === "http" || port === 80) return ConnectionType.HTTP;
    if (p === "grpc" || port === 4317 || port === 4318) return ConnectionType.GRPC;
    if (p === "dns" || port === 53) return ConnectionType.DNS;
    if (p === "udp") return ConnectionType.UDP;
    return ConnectionType.TCP;
  }
}
