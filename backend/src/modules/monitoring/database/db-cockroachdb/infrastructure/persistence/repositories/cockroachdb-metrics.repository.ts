import { Injectable } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  ICockroachdbMetricsRepository,
  MetricSeries,
  TimeSeriesPoint,
} from "../../../domain/repositories/ICockroachdbMetricsRepository";

@Injectable()
export class CockroachdbMetricsRepository implements ICockroachdbMetricsRepository {
  private readonly database = process.env.CLICKHOUSE_DB || "telemetryflow_db";

  constructor(
    private readonly clickhouse: ClickHouseService,
  ) {}

  async queryTimeSeries(
    orgId: string,
    instanceId: string,
    metricNames: string[],
    from: Date,
    to: Date,
    step: number,
  ): Promise<MetricSeries[]> {
    const table = this.selectTable(step);

    if (metricNames.length === 0) {
      return [];
    }

    const namesList = metricNames;
    const intervalSeconds = this.stepToInterval(step);

    const query = `
      SELECT
        metric_name,
        toStartOfInterval(timestamp, INTERVAL ${intervalSeconds} second) AS bucket,
        ${table.includes("_1m") || table.includes("_1h") || table.includes("_1d") ? "avgMerge(avg_value)" : "avg(metric_value)"} AS value
      FROM ${this.database}.${table}
      WHERE organization_id = {orgId:String}
        AND instance_id = {instanceId:String}
        AND metric_name IN ({namesList:Array(String)})
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY metric_name, bucket
      ORDER BY metric_name, bucket
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      format: "JSONEachRow",
      query_params: {
        orgId,
        instanceId,
        namesList,
        from: from.toISOString(),
        to: to.toISOString(),
      },
    });

    const rows = (await result.json()) as Array<{
      metric_name: string;
      bucket: string;
      value: number;
    }>;

    const grouped = new Map<string, TimeSeriesPoint[]>();
    for (const row of rows) {
      if (!grouped.has(row.metric_name)) {
        grouped.set(row.metric_name, []);
      }
      grouped.get(row.metric_name)!.push({
        timestamp: row.bucket,
        value: Number(row.value),
      });
    }

    return Array.from(grouped.entries()).map(([name, points]) => ({
      metricName: name,
      labels: {},
      points,
    }));
  }

  async queryLatestByNode(
    orgId: string,
    instanceId: string,
  ): Promise<Record<string, Record<string, number>>> {
    const query = `
      SELECT
        node_id,
        metric_name,
        argMax(metric_value, timestamp) AS latest_value
      FROM ${this.database}.db_cockroachdb_metrics
      WHERE organization_id = {orgId:String}
        AND instance_id = {instanceId:String}
        AND timestamp >= now64(3) - INTERVAL 5 MINUTE
      GROUP BY node_id, metric_name
      ORDER BY node_id, metric_name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      format: "JSONEachRow",
      query_params: {
        orgId,
        instanceId,
      },
    });

    const rows = (await result.json()) as Array<{
      node_id: string;
      metric_name: string;
      latest_value: number;
    }>;

    const nodeMap: Record<string, Record<string, number>> = {};
    for (const row of rows) {
      if (!nodeMap[row.node_id]) nodeMap[row.node_id] = {};
      nodeMap[row.node_id][row.metric_name] = Number(row.latest_value);
    }

    return nodeMap;
  }

  async queryRangeHeatmap(
    orgId: string,
    instanceId: string,
  ): Promise<Record<string, Record<string, number>>> {
    const query = `
      SELECT
        labels['database'] AS db_name,
        node_id,
        count() AS range_count
      FROM ${this.database}.db_cockroachdb_metrics
      WHERE organization_id = {orgId:String}
        AND instance_id = {instanceId:String}
        AND metric_name = 'crdb.ranges'
        AND timestamp >= now64(3) - INTERVAL 5 MINUTE
      GROUP BY db_name, node_id
      ORDER BY db_name, node_id
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      format: "JSONEachRow",
      query_params: {
        orgId,
        instanceId,
      },
    });

    const rows = (await result.json()) as Array<{
      db_name: string;
      node_id: string;
      range_count: number;
    }>;

    const heatmap: Record<string, Record<string, number>> = {};
    for (const row of rows) {
      if (!heatmap[row.db_name]) heatmap[row.db_name] = {};
      heatmap[row.db_name][row.node_id] = Number(row.range_count);
    }

    return heatmap;
  }

  private selectTable(step: number): string {
    if (step >= 86400) return "db_cockroachdb_metrics_1d";
    if (step >= 3600) return "db_cockroachdb_metrics_1h";
    if (step >= 60) return "db_cockroachdb_metrics_1m";
    return "db_cockroachdb_metrics";
  }

  private stepToInterval(step: number): number {
    if (step >= 86400) return 86400;
    if (step >= 3600) return 3600;
    if (step >= 60) return 60;
    return step || 60;
  }
}
