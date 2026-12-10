import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Injectable, Logger } from "@nestjs/common";
import { GetNetworkFlowsQuery } from "../queries/GetNetworkFlowsQuery";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";

export interface TrafficFlowResponse {
  id: string;
  client: string;
  clientIp: string;
  clientPort: number;
  server: string;
  serverIp: string;
  serverPort: number;
  protocol: string;
  volumeSent: number;
  volumeReceived: number;
  packetsSent: number;
  packetsReceived: number;
  retransmits: number;
  avgLatency: number;
  isExternal: boolean;
  countryCode: string;
  cloudProvider: string;
  connectionCount: number;
  timestamp: string;
}

@Injectable()
@QueryHandler(GetNetworkFlowsQuery)
export class GetNetworkFlowsHandler implements IQueryHandler<GetNetworkFlowsQuery> {
  private readonly logger = new Logger(GetNetworkFlowsHandler.name);
  private readonly cache = getModuleCache("network-map");

  constructor(private readonly clickHouseService: ClickHouseService) {}

  async execute(query: GetNetworkFlowsQuery): Promise<TrafficFlowResponse[]> {
    const now = new Date();
    const from = query.from ?? new Date(now.getTime() - 60 * 60 * 1000); // default 1h
    const to = query.to ?? now;

    const cacheKey = MetricsCache.buildKey({
      op: "GetNetworkFlows",
      organizationId: query.organizationId,
      from: from.toISOString(),
      to: to.toISOString(),
      limit: query.limit,
      clientService: query.clientService,
      serverService: query.serverService,
      isExternal: query.isExternal,
    });
    const cached = this.cache.get<TrafficFlowResponse[]>(cacheKey);
    if (cached) return cached;

    const db = this.clickHouseService.getDatabase();
    const flowsTable = `${db}.network_map_flows`;

    const conditions: string[] = [
      "organization_id = {orgId:String}",
      "timestamp >= {from:DateTime64(3)}",
      "timestamp <= {to:DateTime64(3)}",
    ];
    const params: Record<string, string | number> = {
      orgId: query.organizationId,
      from: from.toISOString().replace("T", " ").replace("Z", ""),
      to: to.toISOString().replace("T", " ").replace("Z", ""),
      limit: query.limit,
    };

    if (query.clientService) {
      conditions.push("client_service = {clientService:String}");
      params.clientService = query.clientService;
    }
    if (query.serverService) {
      conditions.push("server_service = {serverService:String}");
      params.serverService = query.serverService;
    }
    if (query.isExternal !== undefined) {
      conditions.push("is_external = {isExternal:UInt8}");
      params.isExternal = query.isExternal ? 1 : 0;
    }

    const sql = `
      SELECT
        generateUUIDv4()             AS id,
        client_service               AS client,
        client_ip                    AS clientIp,
        toUInt16(client_port)        AS clientPort,
        server_service               AS server,
        server_ip                    AS serverIp,
        toUInt16(server_port)        AS serverPort,
        protocol,
        sum(bytes_sent)              AS volumeSent,
        sum(bytes_received)          AS volumeReceived,
        sum(packets_sent)            AS packetsSent,
        sum(packets_received)        AS packetsReceived,
        sum(retransmits)             AS retransmits,
        avg(rtt_ms)                  AS avgLatency,
        max(is_external)             AS isExternal,
        any(country_code)            AS countryCode,
        any(cloud_provider)          AS cloudProvider,
        count()                      AS connectionCount,
        max(timestamp)               AS timestamp
      FROM ${flowsTable}
      WHERE ${conditions.join(" AND ")}
      GROUP BY
        client_service, client_ip, client_port,
        server_service, server_ip, server_port,
        protocol
      ORDER BY volumeSent DESC
      LIMIT {limit:UInt32}
    `;

    try {
      const result = await this.clickHouseService.getClient().query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows: any[] = await result.json();
      const mapped: TrafficFlowResponse[] = rows.map((r) => ({
        id: r.id,
        client: r.client || "unknown",
        clientIp: r.clientIp || "",
        clientPort: Number(r.clientPort) || 0,
        server: r.server || "unknown",
        serverIp: r.serverIp || "",
        serverPort: Number(r.serverPort) || 0,
        protocol: r.protocol || "tcp",
        volumeSent: Number(r.volumeSent) || 0,
        volumeReceived: Number(r.volumeReceived) || 0,
        packetsSent: Number(r.packetsSent) || 0,
        packetsReceived: Number(r.packetsReceived) || 0,
        retransmits: Number(r.retransmits) || 0,
        avgLatency: parseFloat(r.avgLatency) || 0,
        isExternal: Boolean(Number(r.isExternal)),
        countryCode: r.countryCode || "",
        cloudProvider: r.cloudProvider || "",
        connectionCount: Number(r.connectionCount) || 0,
        timestamp: r.timestamp || new Date().toISOString(),
      }));
      this.cache.set(cacheKey, mapped);
      return mapped;
    } catch (err) {
      this.logger.error(`GetNetworkFlowsHandler error: ${err?.message}`, err?.stack);
      return [];
    }
  }
}
