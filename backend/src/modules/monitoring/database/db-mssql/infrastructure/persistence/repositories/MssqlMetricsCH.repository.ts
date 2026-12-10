import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { IMssqlMetricsRepository, TimeSeriesQueryOptions } from "../../../domain/repositories/index";

const METRIC_TABLES = new Set([
  "db_mssql_metrics",
  "db_mssql_metrics_1m",
  "db_mssql_metrics_1h",
  "db_mssql_metrics_1d",
]);

@Injectable()
export class MssqlMetricsCHRepository implements IMssqlMetricsRepository {
  private readonly logger = new Logger(MssqlMetricsCHRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  async queryMetrics(options: TimeSeriesQueryOptions): Promise<any[]> {
    const { instanceId, organizationId, metricNames, from, to, table } = options;
    if (!METRIC_TABLES.has(table)) {
      throw new Error(`Unsupported MSSQL metrics table: ${table}`);
    }

    const params: Record<string, unknown> = {
      instanceId,
      organizationId,
      from: from.toISOString(),
      to: to.toISOString(),
    };

    let query = `
      SELECT
        timestamp,
        metric_name,
        ${table === "db_mssql_metrics" ? "value, labels" : "avg_value as value, '' as labels"}
      FROM ${this.clickhouse.qualifyTable(table)}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
    `;
    if (metricNames && metricNames.length > 0) {
      query += ` AND metric_name IN {metricNames:Array(String)}`;
      params.metricNames = metricNames;
    }
    query += ` ORDER BY timestamp ASC`;

    const result = await this.clickhouse.getClient().query({ query, query_params: params, format: "JSONEachRow" });
    return result.json() as Promise<any[]>;
  }

  async getLatestMetrics(instanceId: string, organizationId: string, metricNames: string[]): Promise<any[]> {
    const query = `
      SELECT metric_name, value, timestamp
      FROM ${this.clickhouse.qualifyTable("db_mssql_metrics")}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND metric_name IN {metricNames:Array(String)}
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { instanceId, organizationId, metricNames, limit: metricNames.length },
      format: "JSONEachRow",
    });
    return result.json() as Promise<any[]>;
  }

  async getAggregateStats(instanceId: string, organizationId: string): Promise<any> {
    const query = `
      SELECT
        metric_name,
        avg(value) as avg_value,
        min(value) as min_value,
        max(value) as max_value,
        count() as sample_count
      FROM ${this.clickhouse.qualifyTable("db_mssql_metrics")}
      WHERE instance_id = {instanceId:String}
        AND organization_id = {organizationId:String}
        AND timestamp >= now64(3) - INTERVAL 1 HOUR
      GROUP BY metric_name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { instanceId, organizationId },
      format: "JSONEachRow",
    });
    return result.json();
  }
}
