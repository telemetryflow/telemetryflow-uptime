import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  IRDSPostgreSQLPIMetricsRepository,
  RDSPostgreSQLPIMetricInsert,
  RDSPostgreSQLPIMetricPoint,
} from "../../../domain/repositories/rds-postgresql-pi-metrics.repository.interface";

@Injectable()
export class RdsPostgresqlPiMetricsClickHouseRepository
  implements IRDSPostgreSQLPIMetricsRepository
{
  private readonly logger = new Logger(
    RdsPostgresqlPiMetricsClickHouseRepository.name,
  );

  private readonly BASE_TABLE = "db_rds_pg_pi_metrics";

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async insertBatch(metrics: RDSPostgreSQLPIMetricInsert[]): Promise<void> {
    if (metrics.length === 0) return;

    try {
      await this.clickhouse.getClient().insert({
        table: this.q(this.BASE_TABLE),
        values: metrics,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert RDS PostgreSQL PI metrics: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  async queryMetrics(params: {
    organizationId: string;
    instanceId: string;
    metricName?: string;
    dimensionGroup?: string;
    from: Date;
    to: Date;
    interval?: "raw" | "1m" | "1h" | "1d";
  }): Promise<RDSPostgreSQLPIMetricPoint[]> {
    const {
      organizationId,
      instanceId,
      metricName,
      dimensionGroup,
      from,
      to,
      interval,
    } = params;

    const table = this.selectRollupTable(interval, from, to);

    const conditions = [
      `organization_id = {organizationId:String}`,
      `instance_id = {instanceId:String}`,
      `timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)`,
      `timestamp <= parseDateTime64BestEffort({toTime:String}, 3)`,
    ];

    if (metricName) {
      conditions.push(`metric_name = {metricName:String}`);
    }
    if (dimensionGroup) {
      conditions.push(`dimension_group = {dimensionGroup:String}`);
    }

    const query = `
      SELECT
        timestamp,
        metric_name AS metricName,
        dimension_group AS dimensionGroup,
        dimension_value AS dimensionValue,
        value,
        dimensions
      FROM ${this.q(table)}
      WHERE ${conditions.join(" AND ")}
      ORDER BY timestamp ASC, dimension_group ASC
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      instanceId,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
    };

    if (metricName) queryParams.metricName = metricName;
    if (dimensionGroup) queryParams.dimensionGroup = dimensionGroup;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: queryParams,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      timestamp: String(r.timestamp),
      metricName: String(r.metricName ?? r.metric_name ?? ""),
      dimensionGroup: String(r.dimensionGroup ?? r.dimension_group ?? ""),
      dimensionValue: String(r.dimensionValue ?? r.dimension_value ?? ""),
      value: Number(r.value),
      dimensions:
        typeof r.dimensions === "object" && r.dimensions !== null
          ? (r.dimensions as Record<string, string>)
          : {},
    }));
  }

  async getTopSQL(params: {
    organizationId: string;
    instanceId: string;
    from: Date;
    to: Date;
    limit?: number;
  }): Promise<
    Array<{
      queryDigest: string;
      totalLoad: number;
      avgLoad: number;
      executions: number;
    }>
  > {
    const { organizationId, instanceId, from, to, limit } = params;

    const query = `
      SELECT
        dimension_value AS queryDigest,
        sum(value) AS totalLoad,
        avg(value) AS avgLoad,
        count() AS executions
      FROM ${this.q(this.BASE_TABLE)}
      WHERE organization_id = {organizationId:String}
        AND instance_id = {instanceId:String}
        AND dimension_group = 'db.sql'
        AND metric_name = 'db.load.avg'
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY dimension_value
      ORDER BY totalLoad DESC
      LIMIT {limit:UInt32}
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        instanceId,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
        limit: limit ?? 25,
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      queryDigest: String(r.queryDigest),
      totalLoad: Number(Number(r.totalLoad).toFixed(4)),
      avgLoad: Number(Number(r.avgLoad).toFixed(4)),
      executions: Number(r.executions),
    }));
  }

  async getWaitEvents(params: {
    organizationId: string;
    instanceId: string;
    from: Date;
    to: Date;
  }): Promise<
    Array<{
      waitEventType: string;
      waitEvent: string;
      totalLoad: number;
      percentage: number;
    }>
  > {
    const { organizationId, instanceId, from, to } = params;

    const query = `
      SELECT
        dimensions['db.wait_event_type'] AS waitEventType,
        dimensions['db.wait_event'] AS waitEvent,
        sum(value) AS totalLoad,
        totalLoad / sum(totalLoad) OVER () * 100 AS percentage
      FROM ${this.q(this.BASE_TABLE)}
      WHERE organization_id = {organizationId:String}
        AND instance_id = {instanceId:String}
        AND dimension_group = 'db.wait_event'
        AND metric_name = 'db.load.avg'
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY
        dimensions['db.wait_event_type'],
        dimensions['db.wait_event']
      ORDER BY totalLoad DESC
      LIMIT 50
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        instanceId,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      waitEventType: String(r.waitEventType),
      waitEvent: String(r.waitEvent),
      totalLoad: Number(Number(r.totalLoad).toFixed(4)),
      percentage: Number(Number(r.percentage).toFixed(2)),
    }));
  }

  async getLatestMetrics(
    instanceId: string,
    organizationId: string,
    metricNames?: string[],
  ): Promise<RDSPostgreSQLPIMetricPoint[]> {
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
        dimension_group AS dimensionGroup,
        dimension_value AS dimensionValue,
        value,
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
      dimensionGroup: String(r.dimensionGroup ?? r.dimension_group ?? ""),
      dimensionValue: String(r.dimensionValue ?? r.dimension_value ?? ""),
      value: Number(r.value),
      dimensions:
        typeof r.dimensions === "object" && r.dimensions !== null
          ? (r.dimensions as Record<string, string>)
          : {},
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

    if (!start || !end) return this.BASE_TABLE;
    const rangeHours = (end.getTime() - start.getTime()) / 3600000;
    if (rangeHours <= 6) return this.BASE_TABLE;
    if (rangeHours <= 24) return `${this.BASE_TABLE}_1m`;
    if (rangeHours <= 168) return `${this.BASE_TABLE}_1h`;
    return `${this.BASE_TABLE}_1d`;
  }
}
