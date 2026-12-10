import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  IRDSPostgreSQLMetricsRepository,
  RDSPostgreSQLMetricInsert,
  RDSPostgreSQLMetricPoint,
} from "../../../domain/repositories/rds-postgresql-metrics.repository.interface";

@Injectable()
export class RdsPostgresqlMetricsClickHouseRepository
  implements IRDSPostgreSQLMetricsRepository
{
  private readonly logger = new Logger(
    RdsPostgresqlMetricsClickHouseRepository.name,
  );

  private readonly BASE_TABLE = "db_rds_pg_metrics";

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async insertBatch(metrics: RDSPostgreSQLMetricInsert[]): Promise<void> {
    if (metrics.length === 0) return;

    try {
      await this.clickhouse.getClient().insert({
        table: this.q(this.BASE_TABLE),
        values: metrics,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert RDS PostgreSQL metrics: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  async queryMetrics(params: {
    organizationId: string;
    instanceId?: string;
    dbInstanceIdentifier?: string;
    metricNames?: string[];
    metricCategory?: string;
    source?: string;
    from: Date;
    to: Date;
    interval?: "raw" | "1m" | "1h" | "1d";
  }): Promise<RDSPostgreSQLMetricPoint[]> {
    const {
      organizationId,
      instanceId,
      dbInstanceIdentifier,
      metricNames,
      metricCategory,
      source,
      from,
      to,
      interval,
    } = params;

    const table = this.selectRollupTable(interval, from, to);

    const conditions = [
      `organization_id = {organizationId:String}`,
      `timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)`,
      `timestamp <= parseDateTime64BestEffort({toTime:String}, 3)`,
    ];

    if (instanceId) {
      conditions.push(`instance_id = {instanceId:String}`);
    }
    if (dbInstanceIdentifier) {
      conditions.push(`db_instance_identifier = {dbInstanceIdentifier:String}`);
    }
    if (metricNames && metricNames.length > 0) {
      conditions.push(`metric_name IN {metricNames:Array(String)}`);
    }
    if (metricCategory) {
      conditions.push(`metric_category = {metricCategory:String}`);
    }
    if (source) {
      conditions.push(`source = {source:String}`);
    }

    const query = `
      SELECT
        timestamp,
        metric_name AS metricName,
        value,
        unit,
        source,
        dimensions
      FROM ${this.q(table)}
      WHERE ${conditions.join(" AND ")}
      ORDER BY metric_name, timestamp ASC
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
    };

    if (instanceId) queryParams.instanceId = instanceId;
    if (dbInstanceIdentifier) queryParams.dbInstanceIdentifier = dbInstanceIdentifier;
    if (metricNames) queryParams.metricNames = metricNames;
    if (metricCategory) queryParams.metricCategory = metricCategory;
    if (source) queryParams.source = source;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: queryParams,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      timestamp: String(r.timestamp),
      metricName: String(r.metricName ?? r.metric_name ?? ""),
      value: Number(r.value),
      unit: String(r.unit ?? ""),
      source: String(r.source ?? ""),
      dimensions:
        typeof r.dimensions === "object" && r.dimensions !== null
          ? (r.dimensions as Record<string, string>)
          : {},
    }));
  }

  async getLatestMetrics(
    instanceId: string,
    organizationId: string,
    metricNames?: string[],
  ): Promise<RDSPostgreSQLMetricPoint[]> {
    const conditions = [
      `organization_id = {organizationId:String}`,
      `instance_id = {instanceId:String}`,
    ];

    if (metricNames && metricNames.length > 0) {
      conditions.push(`metric_name IN {metricNames:Array(String)}`);
    }

    const query = `
      SELECT
        timestamp,
        metric_name AS metricName,
        value,
        unit,
        source,
        dimensions
      FROM ${this.q(this.BASE_TABLE)}
      WHERE ${conditions.join(" AND ")}
      ORDER BY timestamp DESC
      LIMIT 100
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      instanceId,
    };

    if (metricNames) queryParams.metricNames = metricNames;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: queryParams,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      timestamp: String(r.timestamp),
      metricName: String(r.metricName ?? r.metric_name ?? ""),
      value: Number(r.value),
      unit: String(r.unit ?? ""),
      source: String(r.source ?? ""),
      dimensions:
        typeof r.dimensions === "object" && r.dimensions !== null
          ? (r.dimensions as Record<string, string>)
          : {},
    }));
  }

  async getMetricStats(params: {
    instanceId: string;
    organizationId: string;
    metricName: string;
    from: Date;
    to: Date;
    intervalMinutes?: number;
  }): Promise<
    Array<{
      timestamp: string;
      avg: number;
      min: number;
      max: number;
      p95: number;
    }>
  > {
    const { instanceId, organizationId, metricName, from, to, intervalMinutes } =
      params;

    const intervalSeconds = (intervalMinutes ?? 5) * 60;

    const query = `
      SELECT
        toStartOfInterval(timestamp, INTERVAL ${intervalSeconds} second) AS bucket,
        avg(value) AS avg_val,
        min(value) AS min_val,
        max(value) AS max_val,
        quantile(0.95)(value) AS p95_val
      FROM ${this.q(this.BASE_TABLE)}
      WHERE organization_id = {organizationId:String}
        AND instance_id = {instanceId:String}
        AND metric_name = {metricName:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY bucket
      ORDER BY bucket ASC
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        instanceId,
        metricName,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      timestamp: String(r.bucket),
      avg: Number(Number(r.avg_val).toFixed(4)),
      min: Number(r.min_val),
      max: Number(r.max_val),
      p95: Number(Number(r.p95_val).toFixed(4)),
    }));
  }

  /**
   * Select the appropriate rollup table based on requested interval or time range.
   */
  private selectRollupTable(
    requested?: "raw" | "1m" | "1h" | "1d",
    start?: Date,
    end?: Date,
  ): string {
    if (requested === "raw" || requested === undefined) return this.BASE_TABLE;
    if (requested === "1m") return `${this.BASE_TABLE}_1m`;
    if (requested === "1h") return `${this.BASE_TABLE}_1h`;
    if (requested === "1d") return `${this.BASE_TABLE}_1d`;

    // Auto-select based on time range
    if (!start || !end) return this.BASE_TABLE;
    const rangeHours = (end.getTime() - start.getTime()) / 3600000;
    if (rangeHours <= 6) return this.BASE_TABLE;
    if (rangeHours <= 24) return `${this.BASE_TABLE}_1m`;
    if (rangeHours <= 168) return `${this.BASE_TABLE}_1h`;
    return `${this.BASE_TABLE}_1d`;
  }
}
