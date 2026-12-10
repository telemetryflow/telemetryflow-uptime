import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

export interface AuroraMetricDataPoint {
  timestamp: string;
  clusterIdentifier: string;
  instanceIdentifier: string;
  metricName: string;
  avgValue: number;
  minValue: number;
  maxValue: number;
  count: number;
}

export interface AuroraQueryRecord {
  timestamp: string;
  clusterIdentifier: string;
  instanceIdentifier: string;
  sqlDigest: string;
  sqlText: string;
  waitEvent: string;
  waitEventType: string;
  loadAas: number;
  callsPerSecond: number;
  avgLatencyMs: number;
  rowsExamined: number;
  rowsSent: number;
  dbUser: string;
}

export interface AuroraEventRecord {
  timestamp: string;
  clusterIdentifier: string;
  eventType: string;
  eventData: string;
  severity: string;
}

@Injectable()
export class AuroraClickHouseService {
  private readonly logger = new Logger(AuroraClickHouseService.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async insertMetrics(
    records: {
      timestamp: string;
      organization_id: string;
      workspace_id: string;
      cluster_identifier: string;
      instance_identifier: string;
      metric_name: string;
      metric_category: string;
      value: number;
      unit: string;
      dimensions: Record<string, string>;
    }[],
  ): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_aurora_metrics"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(`Failed to insert Aurora metrics: ${error.message}`, error.stack);
      throw error;
    }
  }

  async queryMetrics(params: {
    organizationId: string;
    clusterIdentifier: string;
    instanceIdentifier?: string;
    metricNames: string[];
    from: Date;
    to: Date;
    interval: "1m" | "1h" | "1d";
  }): Promise<AuroraMetricDataPoint[]> {
    const { organizationId, clusterIdentifier, instanceIdentifier, metricNames, from, to, interval } = params;

    const table = interval === "1d"
      ? "db_aurora_metrics_1d"
      : interval === "1h"
        ? "db_aurora_metrics_1h"
        : "db_aurora_metrics_1m";

    const instanceFilter = instanceIdentifier
      ? `AND instance_identifier = {instanceIdentifier:String}`
      : "";

    const tsCol = interval === "1d" ? "timestamp_1d" : interval === "1h" ? "timestamp_1h" : "timestamp_1m";

    const query = `
      SELECT
        ${tsCol} AS timestamp,
        cluster_identifier,
        instance_identifier,
        metric_name,
        avg_value,
        min_value,
        max_value,
        sample_count AS count
      FROM ${this.q(table)}
      WHERE organization_id = {organizationId:String}
        AND cluster_identifier = {clusterIdentifier:String}
        ${instanceFilter}
        AND metric_name IN {metricNames:Array(String)}
        AND ${tsCol} >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND ${tsCol} <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY metric_name, timestamp ASC
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      clusterIdentifier,
      metricNames,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
    };

    if (instanceIdentifier) {
      queryParams.instanceIdentifier = instanceIdentifier;
    }

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: queryParams,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      timestamp: String(r.timestamp),
      clusterIdentifier: String(r.cluster_identifier),
      instanceIdentifier: String(r.instance_identifier ?? ""),
      metricName: String(r.metric_name),
      avgValue: Number(r.avg_value),
      minValue: Number(r.min_value),
      maxValue: Number(r.max_value),
      count: Number(r.count),
    }));
  }

  async insertQueries(
    records: {
      timestamp: string;
      organization_id: string;
      workspace_id: string;
      cluster_identifier: string;
      instance_identifier: string;
      sql_digest: string;
      sql_text: string;
      sql_tokenized: string;
      wait_event: string;
      wait_event_type: string;
      load_aas: number;
      calls_per_second: number;
      avg_latency_ms: number;
      rows_examined: number;
      rows_sent: number;
      db_user: string;
      client_host: string;
    }[],
  ): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_aurora_queries"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(`Failed to insert Aurora queries: ${error.message}`, error.stack);
      throw error;
    }
  }

  async queryTopSQL(params: {
    organizationId: string;
    clusterIdentifier: string;
    instanceIdentifier?: string;
    from: Date;
    to: Date;
    limit?: number;
  }): Promise<AuroraQueryRecord[]> {
    const { organizationId, clusterIdentifier, instanceIdentifier, from, to, limit } = params;

    const instanceFilter = instanceIdentifier
      ? `AND instance_identifier = {instanceIdentifier:String}`
      : "";

    const query = `
      SELECT
        timestamp,
        cluster_identifier,
        instance_identifier,
        sql_digest,
        sql_text,
        wait_event,
        wait_event_type,
        load_aas,
        calls_per_second,
        avg_latency_ms,
        rows_examined,
        rows_sent,
        db_user
      FROM ${this.q("db_aurora_queries")}
      WHERE organization_id = {organizationId:String}
        AND cluster_identifier = {clusterIdentifier:String}
        ${instanceFilter}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY load_aas DESC
      LIMIT {limit:UInt32}
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      clusterIdentifier,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
      limit: limit ?? 25,
    };

    if (instanceIdentifier) {
      queryParams.instanceIdentifier = instanceIdentifier;
    }

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: queryParams,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      timestamp: String(r.timestamp),
      clusterIdentifier: String(r.cluster_identifier),
      instanceIdentifier: String(r.instance_identifier),
      sqlDigest: String(r.sql_digest),
      sqlText: String(r.sql_text),
      waitEvent: String(r.wait_event),
      waitEventType: String(r.wait_event_type),
      loadAas: Number(r.load_aas),
      callsPerSecond: Number(r.calls_per_second),
      avgLatencyMs: Number(r.avg_latency_ms),
      rowsExamined: Number(r.rows_examined),
      rowsSent: Number(r.rows_sent),
      dbUser: String(r.db_user),
    }));
  }

  async queryWaitEvents(params: {
    organizationId: string;
    clusterIdentifier: string;
    from: Date;
    to: Date;
  }): Promise<Array<{ waitEvent: string; waitEventType: string; totalLoad: number; pct: number }>> {
    const { organizationId, clusterIdentifier, from, to } = params;

    const query = `
      SELECT
        wait_event,
        wait_event_type,
        sum(load_aas) AS total_load,
        total_load / sum(total_load) OVER () * 100 AS pct
      FROM ${this.q("db_aurora_queries")}
      WHERE organization_id = {organizationId:String}
        AND cluster_identifier = {clusterIdentifier:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY wait_event, wait_event_type
      ORDER BY total_load DESC
      LIMIT 50
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        clusterIdentifier,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      waitEvent: String(r.wait_event),
      waitEventType: String(r.wait_event_type),
      totalLoad: Number(r.total_load),
      pct: Number(Number(r.pct).toFixed(2)),
    }));
  }

  async insertEvents(
    records: {
      timestamp: string;
      organization_id: string;
      cluster_identifier: string;
      event_type: string;
      event_data: string;
      severity: string;
    }[],
  ): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_aurora_events"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(`Failed to insert Aurora events: ${error.message}`, error.stack);
      throw error;
    }
  }

  async queryEvents(params: {
    organizationId: string;
    clusterIdentifier?: string;
    eventType?: string;
    from: Date;
    to: Date;
    page?: number;
    limit?: number;
  }): Promise<{ events: AuroraEventRecord[]; total: number }> {
    const { organizationId, clusterIdentifier, eventType, from, to, page, limit } = params;

    const clusterFilter = clusterIdentifier
      ? `AND cluster_identifier = {clusterIdentifier:String}`
      : "";
    const typeFilter = eventType
      ? `AND event_type = {eventType:String}`
      : "";

    const countQuery = `
      SELECT count() AS total
      FROM ${this.q("db_aurora_events")}
      WHERE organization_id = {organizationId:String}
        ${clusterFilter}
        ${typeFilter}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
    };
    if (clusterIdentifier) queryParams.clusterIdentifier = clusterIdentifier;
    if (eventType) queryParams.eventType = eventType;

    const countResult = await this.clickhouse.getClient().query({
      query: countQuery,
      query_params: queryParams,
      format: "JSONEachRow",
    });
    const countRows = (await countResult.json()) as Array<{ total: string }>;
    const total = Number(countRows[0]?.total ?? 0);

    const p = page ?? 1;
    const l = limit ?? 20;
    const offset = (p - 1) * l;

    const dataQuery = `
      SELECT timestamp, cluster_identifier, event_type, event_data, severity
      FROM ${this.q("db_aurora_events")}
      WHERE organization_id = {organizationId:String}
        ${clusterFilter}
        ${typeFilter}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}
      OFFSET {offset:UInt32}
    `;

    const dataResult = await this.clickhouse.getClient().query({
      query: dataQuery,
      query_params: { ...queryParams, limit: l, offset },
      format: "JSONEachRow",
    });

    const rows = (await dataResult.json()) as Array<Record<string, string>>;
    const events = rows.map((r) => ({
      timestamp: String(r.timestamp),
      clusterIdentifier: String(r.cluster_identifier),
      eventType: String(r.event_type),
      eventData: String(r.event_data),
      severity: String(r.severity),
    }));

    return { events, total };
  }
}
