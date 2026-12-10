import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { TsdbMetricsQueryParams } from "../../../domain/repositories";

export interface MetricDataPoint {
  timestamp: string;
  metricName: string;
  avgValue: number;
  minValue: number;
  maxValue: number;
  count: number;
}

@Injectable()
export class TsdbMetricsRepository {
  private readonly logger = new Logger(TsdbMetricsRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  /**
   * Resolve the best table to query based on requested time range.
   */
  private resolveTable(from: Date, to: Date): string {
    const rangeMs = to.getTime() - from.getTime();
    const oneDay = 86_400_000;
    const sevenDays = 7 * oneDay;
    const thirtyDays = 30 * oneDay;

    if (rangeMs <= oneDay) return "db_timescaledb_metrics";
    if (rangeMs <= sevenDays) return "db_timescaledb_metrics_1m";
    if (rangeMs <= thirtyDays) return "db_timescaledb_metrics_1h";
    return "db_timescaledb_metrics_1d";
  }

  async queryMetrics(params: TsdbMetricsQueryParams): Promise<MetricDataPoint[]> {
    const { instanceId, organizationId, metricNames, from, to, table } = params;
    const targetTable = table || this.resolveTable(from, to);

    const isRaw = targetTable === "db_timescaledb_metrics";

    const selectCols = isRaw
      ? `
          timestamp,
          metric_name,
          metric_value   AS avg_value,
          metric_value   AS min_value,
          metric_value   AS max_value,
          1              AS count
        `
      : `
          timestamp,
          metric_name,
          avg_value,
          min_value,
          max_value,
          count
        `;

    const query = `
      SELECT ${selectCols}
      FROM ${this.q(targetTable)}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        ${metricNames && metricNames.length > 0 ? "AND metric_name IN {metricNames:Array(String)}" : ""}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY metric_name, timestamp ASC
    `;

    const qp: Record<string, unknown> = {
      organizationId,
      instanceId,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
    };
    if (metricNames && metricNames.length > 0) {
      qp.metricNames = metricNames;
    }

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: qp,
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

  async queryHypertables(instanceId: string, organizationId: string): Promise<any[]> {
    const query = `
      SELECT
        metric_name,
        metric_value,
        host
      FROM ${this.q("db_timescaledb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.timescaledb.hypertable.%'
        AND timestamp >= now64(3) - INTERVAL 10 MINUTE
      ORDER BY metric_name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      metric_name: string;
      metric_value: number;
      host: string;
    }>;

    // Group by hypertable name
    const map = new Map<string, Record<string, unknown>>();
    for (const r of rows) {
      const parts = r.metric_name.split(".");
      // db.timescaledb.hypertable.<schema>.<name>.<field>
      const schema = parts[3] ?? "public";
      const name = parts[4] ?? "";
      const key = `${schema}.${name}`;
      if (!map.has(key)) {
        map.set(key, { hypertableSchema: schema, hypertableName: name });
      }
      const entry = map.get(key)!;
      const field = parts.slice(5).join("_");
      (entry as Record<string, unknown>)[field] = r.metric_value;
    }

    return Array.from(map.values());
  }

  async queryChunks(instanceId: string, organizationId: string, hypertableName?: string): Promise<any[]> {
    const htFilter = hypertableName
      ? `AND splitByChar('.', metric_name)[4] = {hypertableName:String}`
      : "";

    const query = `
      SELECT
        metric_name,
        metric_value
      FROM ${this.q("db_timescaledb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.timescaledb.chunk.%'
        ${htFilter}
        AND timestamp >= now64(3) - INTERVAL 10 MINUTE
      ORDER BY metric_name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
          organizationId,
          instanceId,
          ...(hypertableName ? { hypertableName } : {}),
        },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      metric_name: string;
      metric_value: number;
    }>;

    return rows.map((r) => ({
      metricName: r.metric_name,
      metricValue: r.metric_value,
    }));
  }

  async queryContinuousAggregates(instanceId: string, organizationId: string): Promise<any[]> {
    const query = `
      SELECT
        metric_name,
        metric_value
      FROM ${this.q("db_timescaledb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.timescaledb.cagg.%'
        AND timestamp >= now64(3) - INTERVAL 10 MINUTE
      ORDER BY metric_name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      metric_name: string;
      metric_value: number;
    }>;

    const map = new Map<string, Record<string, unknown>>();
    for (const r of rows) {
      const parts = r.metric_name.split(".");
      // db.timescaledb.cagg.<schema>.<name>.<field>
      const schema = parts[3] ?? "public";
      const name = parts[4] ?? "";
      const key = `${schema}.${name}`;
      if (!map.has(key)) {
        map.set(key, { caggSchema: schema, caggName: name });
      }
      const entry = map.get(key)!;
      const field = parts.slice(5).join("_");
      (entry as Record<string, unknown>)[field] = r.metric_value;
    }

    return Array.from(map.values());
  }

  async queryCompressionStats(instanceId: string, organizationId: string): Promise<any[]> {
    const query = `
      SELECT
        metric_name,
        metric_value
      FROM ${this.q("db_timescaledb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.timescaledb.compression.%'
        AND timestamp >= now64(3) - INTERVAL 10 MINUTE
      ORDER BY metric_name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      metric_name: string;
      metric_value: number;
    }>;

    return rows.map((r) => ({
      metricName: r.metric_name,
      metricValue: r.metric_value,
    }));
  }

  async queryRetentionPolicies(instanceId: string, organizationId: string): Promise<any[]> {
    const query = `
      SELECT
        metric_name,
        metric_value
      FROM ${this.q("db_timescaledb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.timescaledb.retention.%'
        AND timestamp >= now64(3) - INTERVAL 10 MINUTE
      ORDER BY metric_name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      metric_name: string;
      metric_value: number;
    }>;

    return rows.map((r) => ({
      metricName: r.metric_name,
      metricValue: r.metric_value,
    }));
  }

  async queryJobs(instanceId: string, organizationId: string): Promise<any[]> {
    const query = `
      SELECT
        metric_name,
        metric_value
      FROM ${this.q("db_timescaledb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.timescaledb.job.%'
        AND timestamp >= now64(3) - INTERVAL 10 MINUTE
      ORDER BY metric_name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      metric_name: string;
      metric_value: number;
    }>;

    const map = new Map<string, Record<string, unknown>>();
    for (const r of rows) {
      const parts = r.metric_name.split(".");
      // db.timescaledb.job.<application_name>.<field>
      const appName = parts[3] ?? "unknown";
      if (!map.has(appName)) {
        map.set(appName, { applicationName: appName });
      }
      const entry = map.get(appName)!;
      const field = parts.slice(4).join("_");
      (entry as Record<string, unknown>)[field] = r.metric_value;
    }

    return Array.from(map.values());
  }

  async queryJobHistory(instanceId: string, organizationId: string, jobName?: string, limit?: number): Promise<any[]> {
    const jobFilter = jobName ? `AND splitByChar('.', metric_name)[3] = {jobName:String}` : "";

    const query = `
      SELECT
        metric_name,
        metric_value,
        timestamp
      FROM ${this.q("db_timescaledb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.timescaledb.job_history.%'
        ${jobFilter}
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}
    `;

    const qp: Record<string, unknown> = {
      organizationId,
      instanceId,
      limit: limit ?? 100,
    };
    if (jobName) qp.jobName = jobName;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: qp,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      metric_name: string;
      metric_value: number;
      timestamp: string;
    }>;

    return rows.map((r) => ({
      metricName: r.metric_name,
      metricValue: r.metric_value,
      timestamp: r.timestamp,
    }));
  }

  async queryDataNodes(instanceId: string, organizationId: string): Promise<any[]> {
    const query = `
      SELECT
        metric_name,
        metric_value
      FROM ${this.q("db_timescaledb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.timescaledb.data_node.%'
        AND timestamp >= now64(3) - INTERVAL 10 MINUTE
      ORDER BY metric_name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      metric_name: string;
      metric_value: number;
    }>;

    const map = new Map<string, Record<string, unknown>>();
    for (const r of rows) {
      const parts = r.metric_name.split(".");
      // db.timescaledb.data_node.<node_name>.<field>
      const nodeName = parts[3] ?? "unknown";
      if (!map.has(nodeName)) {
        map.set(nodeName, { nodeName });
      }
      const entry = map.get(nodeName)!;
      const field = parts.slice(4).join("_");
      (entry as Record<string, unknown>)[field] = r.metric_value;
    }

    return Array.from(map.values());
  }

  async insertMetrics(records: {
    timestamp: string;
    organization_id: string;
    workspace_id: string;
    instance_id: string;
    host: string;
    metric_name: string;
    metric_value: number;
    metric_type: string;
  }[]): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_timescaledb_metrics"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(`Failed to insert TimescaleDB metrics: ${error.message}`, error.stack);
      throw error;
    }
  }
}
