import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

export interface AtlasMetricRecord {
  timestamp: string;
  organization_id: string;
  workspace_id: string;
  connection_id: string;
  cluster_name: string;
  process_id: string;
  measurement_name: string;
  measurement_value: number;
  units: string;
  labels: Record<string, string>;
}

export interface AtlasMetricQueryResult {
  timestamp: string;
  measurement_name: string;
  avg_value: number;
  min_value: number;
  max_value: number;
  count: number;
}

@Injectable()
export class AtlasMetricsClickhouseRepository {
  private readonly logger = new Logger(AtlasMetricsClickhouseRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async insertMetricsBatch(records: AtlasMetricRecord[]): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_mongodb_atlas_metrics"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert Atlas metrics: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  async queryMetrics(params: {
    connectionId: string;
    organizationId: string;
    clusterName?: string;
    measurementNames: string[];
    from: Date;
    to: Date;
    table: string;
  }): Promise<AtlasMetricQueryResult[]> {
    const {
      connectionId,
      organizationId,
      clusterName,
      measurementNames,
      from,
      to,
      table,
    } = params;

    const isRaw = table === "db_mongodb_atlas_metrics";

    const selectCols = isRaw
      ? `timestamp, measurement_name, measurement_value AS avg_value, measurement_value AS min_value, measurement_value AS max_value, toUInt64(1) AS count`
      : `timestamp, measurement_name, avg_value, min_value, max_value, count`;

    const query = `
      SELECT ${selectCols}
      FROM ${this.q(table)}
      WHERE organization_id = {organizationId:String}
        AND connection_id = {connectionId:String}
        ${clusterName ? "AND cluster_name = {clusterName:String}" : ""}
        ${measurementNames.length > 0 ? "AND measurement_name IN {measurementNames:Array(String)}" : ""}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY measurement_name, timestamp ASC
    `;

    const qp: Record<string, unknown> = {
      organizationId,
      connectionId,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
    };
    if (clusterName) qp.clusterName = clusterName;
    if (measurementNames.length > 0) qp.measurementNames = measurementNames;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: qp,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];
    return rows.map((r) => ({
      timestamp: String(r.timestamp),
      measurement_name: String(r.measurement_name),
      avg_value: Number(r.avg_value),
      min_value: Number(r.min_value),
      max_value: Number(r.max_value),
      count: Number(r.count),
    }));
  }

  /**
   * Select the best rollup table based on the time range.
   * - < 6h  → raw table
   * - < 48h → _1m materialized view
   * - < 30d → _1h materialized view
   * - >= 30d → _1d materialized view
   */
  selectTableForRange(from: Date, to: Date): string {
    const rangeMs = to.getTime() - from.getTime();
    const hours = rangeMs / (1000 * 60 * 60);

    if (hours <= 6) return "db_mongodb_atlas_metrics";
    if (hours <= 48) return "db_mongodb_atlas_metrics_1m";
    if (hours <= 720) return "db_mongodb_atlas_metrics_1h"; // 30d
    return "db_mongodb_atlas_metrics_1d";
  }
}
