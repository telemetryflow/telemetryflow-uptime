import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

export interface Sqlite3MetricDataPoint {
  timestamp: string;
  metricName: string;
  avgValue: number;
  minValue: number;
  maxValue: number;
  count: number;
}

export interface Sqlite3IntegrityRecord {
  timestamp: string;
  checkType: string;
  status: string;
  message: string;
  errorCount: number;
  details: Record<string, string>;
}

export interface Sqlite3ProcessInfo {
  pid: number;
  command: string;
  database: string;
  startTime: string;
  durationMs: number;
  state: string;
}

@Injectable()
export class Sqlite3ClickHouseService {
  private readonly logger = new Logger(Sqlite3ClickHouseService.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  /**
   * Query time-series metrics for an instance
   */
  async queryMetrics(params: {
    instanceId: string;
    organizationId: string;
    metricNames: string[];
    from: Date;
    to: Date;
    table: string;
  }): Promise<Sqlite3MetricDataPoint[]> {
    const { instanceId, organizationId, metricNames, from, to, table } = params;

    const isRaw = table === "db_sqlite3_metrics";
    const selectCols = isRaw
      ? `timestamp, metric_name, metric_value AS avg_value, metric_value AS min_value, metric_value AS max_value, 1 AS count`
      : `timestamp, metric_name, avg_value, min_value, max_value, count`;

    const query = `
      SELECT ${selectCols}
      FROM ${this.q(table)}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     IN {metricNames:Array(String)}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY metric_name, timestamp ASC
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        instanceId,
        metricNames,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      timestamp: string;
      metric_name: string;
      avg_value: number | string;
      min_value: number | string;
      max_value: number | string;
      count: number | string;
    }>;

    return rows.map((r) => ({
      timestamp: r.timestamp,
      metricName: r.metric_name,
      avgValue: Number(r.avg_value),
      minValue: Number(r.min_value),
      maxValue: Number(r.max_value),
      count: Number(r.count),
    }));
  }

  /**
   * Query integrity check history for an instance
   */
  async queryIntegrityChecks(params: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
  }): Promise<Sqlite3IntegrityRecord[]> {
    const { instanceId, organizationId, from, to } = params;

    const query = `
      SELECT
        timestamp,
        check_type,
        status,
        message,
        error_count,
        details
      FROM ${this.q("db_sqlite3_integrity")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY timestamp DESC
      LIMIT 100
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

    const rows = (await result.json()) as Array<{
      timestamp: string;
      check_type: string;
      status: string;
      message: string;
      error_count: number;
      details: Record<string, string>;
    }>;

    return rows.map((r) => ({
      timestamp: r.timestamp,
      checkType: r.check_type,
      status: r.status,
      message: r.message,
      errorCount: Number(r.error_count),
      details: r.details ?? {},
    }));
  }

  /**
   * Insert metric records
   */
  async insertMetrics(records: {
    timestamp: string;
    organization_id: string;
    workspace_id: string;
    instance_id: string;
    metric_name: string;
    metric_value: number;
    labels: Record<string, string>;
  }[]): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_sqlite3_metrics"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(`Failed to insert SQLite3 metrics: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Insert integrity check records
   */
  async insertIntegrityChecks(records: {
    timestamp: string;
    organization_id: string;
    workspace_id: string;
    instance_id: string;
    check_type: string;
    status: string;
    message: string;
    error_count: number;
    details: Record<string, string>;
  }[]): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_sqlite3_integrity"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(`Failed to insert SQLite3 integrity checks: ${error.message}`, error.stack);
      throw error;
    }
  }
}
