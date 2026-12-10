import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { NetworkNodeRepository } from "../persistence/NetworkNodeRepository";
import { NetworkConnectionRepository } from "../persistence/NetworkConnectionRepository";
import { NodeType, NetworkNodeStatus } from "../../domain/aggregates/NetworkNode";
import { ConnectionType, ConnectionStatus } from "../../domain/aggregates/NetworkConnection";

const PRIVATE_RANGES = [
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^127\./,
  /^::1$/,
  /^fc[0-9a-f]{2}:/i,
];

function isPrivateIP(ip: string): boolean {
  if (!ip || ip === "0.0.0.0") return true;
  return PRIVATE_RANGES.some((r) => r.test(ip));
}

function detectCloudProvider(hostname: string, ip: string): string | null {
  if (!hostname) return null;
  if (/\.amazonaws\.com$/i.test(hostname) || /\.aws\.amazon\.com$/i.test(hostname)) return "aws";
  if (/\.googleapis\.com$/i.test(hostname) || /\.google\.com$/i.test(hostname)) return "gcp";
  if (/\.azure\.com$/i.test(hostname) || /\.microsoft\.com$/i.test(hostname)) return "azure";
  if (/\.cloudflare\.com$/i.test(hostname)) return "cloudflare";
  if (/\.fastly\.com$/i.test(hostname)) return "fastly";
  if (/\.akamaiedge\.net$/i.test(hostname)) return "akamai";
  return null;
}

function detectNodeTypeFromService(service: string, port: number): NodeType {
  const s = (service || "").toLowerCase();
  if (s.includes("postgres") || s.includes("mysql") || s.includes("clickhouse") || s.includes("mongo")) return NodeType.DATABASE;
  if (s.includes("redis") || s.includes("memcache") || s.includes("cache")) return NodeType.CACHE;
  if (s.includes("kafka") || s.includes("rabbitmq") || s.includes("nats")) return NodeType.QUEUE;
  if (s.includes("nginx") || s.includes("haproxy") || s.includes("envoy") || port === 443 || port === 80) return NodeType.LOAD_BALANCER;
  if (s.includes("dns") || port === 53) return NodeType.DNS_SERVER;
  if (s.includes("gateway") || s.includes("ingress")) return NodeType.GATEWAY;
  return NodeType.SERVER;
}

@Injectable()
export class NetworkDiscoveryService {
  private readonly logger = new Logger(NetworkDiscoveryService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clickHouseService: ClickHouseService,
    private readonly nodeRepository: NetworkNodeRepository,
    private readonly connectionRepository: NetworkConnectionRepository,
  ) {}

  /**
   * Runs every 5 minutes. Scans ClickHouse traces for network span attributes
   * and auto-upserts nodes + connections into PostgreSQL.
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async discoverFromTraces(): Promise<void> {
    try {
      const orgs = await this.dataSource.query(
        `SELECT organization_id FROM organizations WHERE deleted_at IS NULL`,
      );
      for (const row of orgs) {
        await this.discoverForOrganization(row.organization_id);
      }
    } catch (err) {
      this.logger.error(`NetworkDiscoveryService.discoverFromTraces error: ${err?.message}`, err?.stack);
    }
  }

  async discoverForOrganization(organizationId: string): Promise<void> {
    const db = this.clickHouseService.getDatabase();
    const tracesTable = `${db}.traces`;

    // Query spans from the last 15 minutes with network/peer attributes
    const sql = `
      SELECT DISTINCT
        resource_attributes['service.name']             AS source_service,
        span_attributes['net.peer.ip']                  AS peer_ip,
        span_attributes['net.peer.port']                AS peer_port,
        span_attributes['net.peer.name']                AS peer_hostname,
        span_attributes['peer.service']                 AS peer_service,
        span_attributes['db.name']                      AS db_name,
        span_attributes['db.system']                    AS db_system,
        span_attributes['http.url']                     AS http_url,
        span_attributes['http.host']                    AS http_host,
        span_attributes['net.host.ip']                  AS host_ip,
        span_attributes['net.host.name']                AS host_name,
        sum(count)                                      AS connection_count,
        avg(avg_duration)                               AS avg_latency_ns
      FROM (
        SELECT
          resource_attributes,
          span_attributes,
          count() AS count,
          avg(duration_ns) AS avg_duration
        FROM ${tracesTable}
        WHERE
          organization_id = {orgId:String}
          AND timestamp >= now64(3) - INTERVAL 15 MINUTE
          AND (
            notEmpty(span_attributes['net.peer.ip'])
            OR notEmpty(span_attributes['peer.service'])
            OR notEmpty(span_attributes['http.host'])
          )
        GROUP BY resource_attributes, span_attributes
      )
      GROUP BY
        source_service, peer_ip, peer_port, peer_hostname,
        peer_service, db_name, db_system, http_url, http_host,
        host_ip, host_name
      LIMIT 500
    `;

    let rows: any[] = [];
    try {
      const result = await this.clickHouseService.getClient().query({
        query: sql,
        query_params: { orgId: organizationId },
        format: "JSONEachRow",
      });
      rows = await result.json();
    } catch (err) {
      this.logger.warn(`Trace discovery query failed for org ${organizationId}: ${err?.message}`);
      return;
    }

    if (!rows.length) return;

    let nodesCreated = 0;
    let connectionsCreated = 0;

    for (const row of rows) {
      const sourceService: string = row.source_service || "";
      const peerIp: string = row.peer_ip || "";
      const peerPort: number = parseInt(row.peer_port) || 0;
      const peerHostname: string = row.peer_hostname || row.http_host || "";
      const peerService: string = row.peer_service || row.db_name || "";
      const avgLatencyMs = Number(row.avg_latency_ns) / 1_000_000;

      if (!sourceService) continue;
      if (!peerIp && !peerService) continue;

      // ── Upsert source node ─────────────────────────────────────────────
      let sourceNode = await this.nodeRepository.findByName(organizationId, sourceService);
      if (!sourceNode) {
        sourceNode = await this.nodeRepository.create({
          name: sourceService,
          type: NodeType.SERVER,
          status: NetworkNodeStatus.HEALTHY,
          hostname: row.host_name || sourceService,
          ipAddress: row.host_ip || null,
          organizationId,
          tags: ["discovered", "otel"],
          discoveredFrom: "otel-traces",
          lastSeenAt: new Date(),
        });
        nodesCreated++;
      } else {
        await this.nodeRepository.update(sourceNode.id, {
          status: NetworkNodeStatus.HEALTHY,
          lastSeenAt: new Date(),
          discoveredFrom: "otel-traces",
        });
      }

      // ── Upsert target node ─────────────────────────────────────────────
      const targetName = peerService || peerHostname || peerIp;
      if (!targetName) continue;

      const targetIsExternal = peerIp ? !isPrivateIP(peerIp) : false;
      const targetCloudProvider = detectCloudProvider(peerHostname, peerIp);
      const targetType = peerService
        ? detectNodeTypeFromService(peerService, peerPort)
        : targetIsExternal
        ? NodeType.EXTERNAL
        : NodeType.SERVER;

      let targetNode = await this.nodeRepository.findByName(organizationId, targetName);
      if (!targetNode) {
        targetNode = await this.nodeRepository.create({
          name: targetName,
          type: targetType,
          status: NetworkNodeStatus.HEALTHY,
          ipAddress: peerIp || null,
          hostname: peerHostname || targetName,
          port: peerPort || null,
          isExternal: targetIsExternal,
          cloudProvider: targetCloudProvider || null,
          organizationId,
          tags: ["discovered", "otel", ...(targetIsExternal ? ["external"] : [])],
          discoveredFrom: "otel-traces",
          lastSeenAt: new Date(),
        });
        nodesCreated++;
      } else {
        await this.nodeRepository.update(targetNode.id, {
          status: NetworkNodeStatus.HEALTHY,
          lastSeenAt: new Date(),
          discoveredFrom: "otel-traces",
          isExternal: targetIsExternal,
          cloudProvider: targetCloudProvider || targetNode.cloudProvider,
        });
      }

      // ── Upsert connection ──────────────────────────────────────────────
      const existingConns = await this.connectionRepository.findByOrganizationId(organizationId);
      const alreadyExists = existingConns.some(
        (c) => c.sourceNodeId === sourceNode.id && c.targetNodeId === targetNode.id,
      );

      if (!alreadyExists) {
        const protocol = row.db_system || (peerPort === 443 ? "https" : peerPort === 80 ? "http" : peerPort === 5432 ? "postgresql" : "tcp");
        const connType = peerPort === 443 ? ConnectionType.HTTPS
          : peerPort === 80 ? ConnectionType.HTTP
          : protocol === "grpc" ? ConnectionType.GRPC
          : ConnectionType.TCP;

        await this.connectionRepository.create({
          sourceNodeId: sourceNode.id,
          targetNodeId: targetNode.id,
          type: connType,
          status: ConnectionStatus.ESTABLISHED,
          targetPort: peerPort || null,
          protocol,
          latency: avgLatencyMs,
          organizationId,
          metadata: { discoveredFrom: "otel-traces", avgLatencyMs },
        });
        connectionsCreated++;
      }
    }

    if (nodesCreated > 0 || connectionsCreated > 0) {
      this.logger.log(
        `[Discovery] org=${organizationId}: +${nodesCreated} nodes, +${connectionsCreated} connections`,
      );
    }
  }
}
