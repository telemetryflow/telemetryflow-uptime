import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Injectable, Logger } from "@nestjs/common";
import { GetDnsQueriesQuery } from "../queries/GetDnsQueriesQuery";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";

export interface DnsQueryResponse {
  id: string;
  client: string;
  clientIp: string;
  server: string;
  serverIp: string;
  query: string;
  queryType: string;
  responseCode: string;
  latency: number;
  answers: number;
  isError: boolean;
  timestamp: string;
}

@Injectable()
@QueryHandler(GetDnsQueriesQuery)
export class GetDnsQueriesHandler implements IQueryHandler<GetDnsQueriesQuery> {
  private readonly logger = new Logger(GetDnsQueriesHandler.name);
  private readonly cache = getModuleCache("network-map");

  constructor(private readonly clickHouseService: ClickHouseService) {}

  async execute(query: GetDnsQueriesQuery): Promise<DnsQueryResponse[]> {
    const now = new Date();
    const from = query.from ?? new Date(now.getTime() - 60 * 60 * 1000); // default 1h
    const to = query.to ?? now;

    const cacheKey = MetricsCache.buildKey({
      op: "GetDnsQueries",
      organizationId: query.organizationId,
      from: from.toISOString(),
      to: to.toISOString(),
      limit: query.limit,
      clientService: query.clientService,
      queryType: query.queryType,
      responseCode: query.responseCode,
    });
    const cached = this.cache.get<DnsQueryResponse[]>(cacheKey);
    if (cached) return cached;

    const db = this.clickHouseService.getDatabase();
    const dnsTable = `${db}.network_map_dns_queries`;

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
    if (query.queryType) {
      conditions.push("query_type = {queryType:String}");
      params.queryType = query.queryType;
    }
    if (query.responseCode) {
      conditions.push("response_code = {responseCode:String}");
      params.responseCode = query.responseCode;
    }

    const sql = `
      SELECT
        toString(id)           AS id,
        client_service         AS client,
        client_ip              AS clientIp,
        dns_server_name        AS server,
        dns_server_ip          AS serverIp,
        query,
        query_type             AS queryType,
        response_code          AS responseCode,
        toFloat32(latency_ms)  AS latency,
        toUInt8(answers)       AS answers,
        toUInt8(is_error)      AS isError,
        toString(timestamp)    AS timestamp
      FROM ${dnsTable}
      WHERE ${conditions.join(" AND ")}
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}
    `;

    try {
      const result = await this.clickHouseService.getClient().query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows: any[] = await result.json();
      const mapped: DnsQueryResponse[] = rows.map((r) => ({
        id: r.id,
        client: r.client || "unknown",
        clientIp: r.clientIp || "",
        server: r.server || "",
        serverIp: r.serverIp || "",
        query: r.query || "",
        queryType: r.queryType || "A",
        responseCode: r.responseCode || "NOERROR",
        latency: parseFloat(r.latency) || 0,
        answers: Number(r.answers) || 0,
        isError: Boolean(Number(r.isError)),
        timestamp: r.timestamp || new Date().toISOString(),
      }));
      this.cache.set(cacheKey, mapped);
      return mapped;
    } catch (err) {
      this.logger.error(`GetDnsQueriesHandler error: ${err?.message}`, err?.stack);
      return [];
    }
  }
}
