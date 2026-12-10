import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

@Injectable()
export class ClickHouseQueriesRepository {
  private readonly logger = new Logger(ClickHouseQueriesRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async queryAggregatedStats(params: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    queryKind?: string;
    limit?: number;
  }): Promise<any[]> {
    const { instanceId, organizationId, from, to, queryKind, limit } = params;

    const kindFilter = queryKind ? `AND query_kind = {queryKind:String}` : "";

    const query = `
      SELECT
        query_fingerprint,
        query_kind,
        count() AS total_count,
        sumIf(1, exception != '') AS error_count,
        if(total_count > 0, error_count / total_count, 0) AS error_rate,
        quantile(0.5)(query_duration_ms) AS p50_duration_ms,
        quantile(0.95)(query_duration_ms) AS p95_duration_ms,
        quantile(0.99)(query_duration_ms) AS p99_duration_ms,
        avg(query_duration_ms) AS avg_duration_ms,
        max(query_duration_ms) AS max_duration_ms,
        sum(read_rows) AS sum_read_rows,
        sum(read_bytes) AS sum_read_bytes,
        sum(memory_usage) AS sum_memory_usage,
        max(peak_memory_usage) AS max_memory_usage
      FROM ${this.q("db_clickhouse_queries")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
        ${kindFilter}
      GROUP BY query_fingerprint, query_kind
      ORDER BY total_count DESC
      LIMIT {limit:UInt32}
    `;

    const qp: Record<string, unknown> = {
      organizationId,
      instanceId,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
      limit: limit ?? 50,
    };
    if (queryKind) qp.queryKind = queryKind;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: qp,
      format: "JSONEachRow",
    });

    return (await result.json()) as any[];
  }

  async queryByFingerprint(params: {
    instanceId: string;
    organizationId: string;
    fingerprint: string;
    from: Date;
    to: Date;
    limit?: number;
  }): Promise<{ totalCount: number; errorCount: number; samples: any[] }> {
    const { instanceId, organizationId, fingerprint, from, to, limit } = params;

    const query = `
      SELECT
        timestamp,
        query_id,
        query_duration_ms,
        read_rows,
        read_bytes,
        memory_usage,
        peak_memory_usage,
        user,
        client_hostname,
        databases,
        tables,
        exception,
        exception_code,
        normalized_query
      FROM ${this.q("db_clickhouse_queries")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND query_fingerprint = {fingerprint:String}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        instanceId,
        fingerprint,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
        limit: limit ?? 20,
      },
      format: "JSONEachRow",
    });

    const samples = (await result.json()) as any[];

    const countQuery = `
      SELECT
        count() AS total_count,
        sumIf(1, exception != '') AS error_count
      FROM ${this.q("db_clickhouse_queries")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND query_fingerprint = {fingerprint:String}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
    `;

    const countResult = await this.clickhouse.getClient().query({
      query: countQuery,
      query_params: {
        organizationId,
        instanceId,
        fingerprint,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
      },
      format: "JSONEachRow",
    });

    const countRows = (await countResult.json()) as any[];
    const totalCount = Number(countRows[0]?.total_count ?? 0);
    const errorCount = Number(countRows[0]?.error_count ?? 0);

    return { totalCount, errorCount, samples };
  }
}
