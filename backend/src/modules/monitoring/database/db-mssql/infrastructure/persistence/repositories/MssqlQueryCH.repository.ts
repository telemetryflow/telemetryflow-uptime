import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { IMssqlQueryRepository } from "../../../domain/repositories/index";

function toBoundedInt(value: unknown, fallback: number, max: number): number {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback;
}

@Injectable()
export class MssqlQueryCHRepository implements IMssqlQueryRepository {
  private readonly logger = new Logger(MssqlQueryCHRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  async listQueryStats(options: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    sort: string;
    database?: string;
    limit?: number;
  }): Promise<any[]> {
    const sortMap: Record<string, string> = {
      total_worker_time: "total_worker_time_us",
      total_logical_reads: "total_logical_reads",
      execution_count: "execution_count",
      total_elapsed_time: "total_elapsed_time_us",
    };
    const sortCol = sortMap[options.sort] || "total_worker_time_us";

    let query = `
      SELECT
        query_hash,
        any(sql_text) as sql_text,
        database_name,
        sum(execution_count) as execution_count,
        sum(total_worker_time_us) as total_worker_time_us,
        sum(total_elapsed_time_us) as total_elapsed_time_us,
        sum(total_logical_reads) as total_logical_reads,
        sum(total_logical_writes) as total_logical_writes,
        sum(total_rows) as total_rows
      FROM ${this.clickhouse.qualifyTable("db_mssql_queries")}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
    `;
    const params: Record<string, unknown> = {
      instanceId: options.instanceId,
      organizationId: options.organizationId,
      from: options.from.toISOString(),
      to: options.to.toISOString(),
      limit: toBoundedInt(options.limit, 50, 1000),
    };

    if (options.database) {
      query += ` AND database_name = {database:String}`;
      params.database = options.database;
    }
query += `
      GROUP BY query_hash, database_name
      ORDER BY ${sortCol} DESC
      LIMIT {limit:UInt32}
    `;
    const result = await this.clickhouse.getClient().query({ query, query_params: params, format: "JSONEachRow" });
    return result.json() as Promise<any[]>;
  }

  async getQueryDetail(options: {
    instanceId: string;
    organizationId: string;
    queryHash: string;
    from: Date;
    to: Date;
  }): Promise<any> {
    const detailQuery = `
      SELECT *
      FROM ${this.clickhouse.qualifyTable("db_mssql_queries")}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND query_hash = {queryHash:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      ORDER BY timestamp DESC
      LIMIT 1
    `;
    const params = {
      instanceId: options.instanceId,
      organizationId: options.organizationId,
      queryHash: options.queryHash,
      from: options.from.toISOString(),
      to: options.to.toISOString(),
    };

    const detailResult = await this.clickhouse.getClient().query({ query: detailQuery, query_params: params, format: "JSONEachRow" });
    const detailRows = await detailResult.json() as any[];

    const trendQuery = `
      SELECT
        toStartOfHour(timestamp) as hour,
        sum(execution_count) as execution_count,
        sum(total_worker_time_us) as total_worker_time_us,
        sum(total_elapsed_time_us) as total_elapsed_time_us,
        sum(total_logical_reads) as total_logical_reads
      FROM ${this.clickhouse.qualifyTable("db_mssql_queries")}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND query_hash = {queryHash:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY hour
      ORDER BY hour ASC
    `;
    const trendResult = await this.clickhouse.getClient().query({ query: trendQuery, query_params: params, format: "JSONEachRow" });
    const trend = await trendResult.json() as any[];

    return { ...detailRows[0], trend };
  }

  async getQueryTrend(options: {
    instanceId: string;
    organizationId: string;
    queryHash: string;
    currentFrom: Date;
    currentTo: Date;
    previousFrom: Date;
    previousTo: Date;
  }): Promise<any> {
    const rangeParams = (from: Date, to: Date) => ({
      instanceId: options.instanceId,
      organizationId: options.organizationId,
      queryHash: options.queryHash,
      from: from.toISOString(),
      to: to.toISOString(),
    });

    const rangeQuery = `
      SELECT
        sum(execution_count) as execution_count,
        sum(total_worker_time_us) as total_worker_time_us,
        sum(total_elapsed_time_us) as total_elapsed_time_us,
        sum(total_logical_reads) as total_logical_reads
      FROM ${this.clickhouse.qualifyTable("db_mssql_queries")}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND query_hash = {queryHash:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
    `;

    const currentResult = await this.clickhouse.getClient().query({ query: rangeQuery, query_params: rangeParams(options.currentFrom, options.currentTo), format: "JSONEachRow" });
    const current = await currentResult.json() as any[];
    const previousResult = await this.clickhouse.getClient().query({ query: rangeQuery, query_params: rangeParams(options.previousFrom, options.previousTo), format: "JSONEachRow" });
    const previous = await previousResult.json() as any[];

    return { current: current[0] || {}, previous: previous[0] || {} };
  }

  async detectRegressions(options: {
    instanceId: string;
    organizationId: string;
    threshold?: number;
  }): Promise<any[]> {
    const threshold = Number(options.threshold);
    const regressionFactor = Number.isFinite(threshold) && threshold > 0 ? threshold : 2;
    const query = `
      SELECT
        curr.query_hash,
        curr.sql_text,
        curr.total_worker_time_us as current_cpu,
        prev.total_worker_time_us as previous_cpu,
        curr.total_worker_time_us / NULLIF(prev.total_worker_time_us, 0) as regression_factor
      FROM (
        SELECT query_hash, any(sql_text) as sql_text, sum(total_worker_time_us) as total_worker_time_us
        FROM ${this.clickhouse.qualifyTable("db_mssql_queries")}
        WHERE instance_id = {instanceId:String}
          AND organization_id = {organizationId:String}
          AND timestamp >= now64(3) - INTERVAL 1 HOUR
        GROUP BY query_hash
      ) curr
      INNER JOIN (
        SELECT query_hash, sum(total_worker_time_us) as total_worker_time_us
        FROM ${this.clickhouse.qualifyTable("db_mssql_queries")}
        WHERE instance_id = {instanceId:String}
          AND organization_id = {organizationId:String}
          AND timestamp >= now64(3) - INTERVAL 2 HOUR
          AND timestamp < now64(3) - INTERVAL 1 HOUR
        GROUP BY query_hash
      ) prev ON curr.query_hash = prev.query_hash
      WHERE curr.total_worker_time_us / prev.total_worker_time_us >= {regressionFactor:Float64}
      ORDER BY regression_factor DESC
      LIMIT 20
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        instanceId: options.instanceId,
        organizationId: options.organizationId,
        regressionFactor,
      },
      format: "JSONEachRow",
    });
    return result.json() as Promise<any[]>;
  }
}
