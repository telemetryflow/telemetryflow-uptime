import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

@Injectable()
export class RdsMysqlClickHouseService {
  private readonly logger = new Logger(RdsMysqlClickHouseService.name);

  constructor(private readonly ch: ClickHouseService) {}

  async insertMetrics(rows: any[]): Promise<void> {
    if (!rows.length) return;
    const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    await this.ch.getClient().insert({
      table: `${db}.db_rds_mysql_metrics`,
      values: rows,
      format: "JSONEachRow",
    });
  }

  async insertQueries(rows: any[]): Promise<void> {
    if (!rows.length) return;
    const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    await this.ch.getClient().insert({
      table: `${db}.db_rds_mysql_queries`,
      values: rows,
      format: "JSONEachRow",
    });
  }

  async insertEvents(rows: any[]): Promise<void> {
    if (!rows.length) return;
    const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    await this.ch.getClient().insert({
      table: `${db}.db_rds_mysql_events`,
      values: rows,
      format: "JSONEachRow",
    });
  }

  async insertPiMetrics(rows: any[]): Promise<void> {
    if (!rows.length) return;
    const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    await this.ch.getClient().insert({
      table: `${db}.db_rds_mysql_pi_metrics`,
      values: rows,
      format: "JSONEachRow",
    });
  }

  async queryMetrics(orgId: string, instanceId: string, metricNames: string[], start: Date, end: Date, step: string, source?: string): Promise<any[]> {
    const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    const suffix = step === "1m" ? "_1m" : step === "1h" ? "_1h" : step === "1d" ? "_1d" : "";
    // Rollup tables (_1m/_1h/_1d) are AggregatingMergeTree: read avg via
    // avgMerge(...) + GROUP BY. Raw table keeps the plain `value` column.
    const valueCol = suffix ? "avgMerge(avg_value)" : "value";

    let query = `SELECT timestamp, metric_name, ${valueCol} as value FROM ${db}.db_rds_mysql_metrics${suffix} WHERE organization_id = {orgId:String} AND instance_id = {instanceId:String}`;
    const params: any = { orgId, instanceId };

    if (metricNames.length) {
      query += ` AND metric_name IN ({metricNames:Array(String)})`;
      params.metricNames = metricNames;
    }
    if (source) {
      query += ` AND source = {source:String}`;
      params.source = source;
    }
    query += ` AND timestamp >= parseDateTime64BestEffort({start:String}, 3) AND timestamp <= parseDateTime64BestEffort({end:String}, 3)`;
    if (suffix) query += ` GROUP BY timestamp, metric_name`;
    query += ` ORDER BY timestamp`;
    params.start = start.toISOString();
    params.end = end.toISOString();

    const result = await this.ch.getClient().query({ query, format: "JSONEachRow", query_params: params });
    return result.json() as Promise<any[]>;
  }

  async queryTopQueries(orgId: string, instanceId: string, start: Date, end: Date, page = 1, limit = 20): Promise<{ items: any[]; total: number }> {
    const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    const params: any = { orgId, instanceId, start: start.toISOString(), end: end.toISOString(), offset: (page - 1) * limit, limit };

    const countResult = await this.ch.getClient().query({
      query: `SELECT count(DISTINCT query_digest) as total FROM ${db}.db_rds_mysql_queries WHERE organization_id = {orgId:String} AND instance_id = {instanceId:String} AND timestamp >= parseDateTime64BestEffort({start:String}, 3) AND timestamp <= parseDateTime64BestEffort({end:String}, 3)`,
      format: "JSONEachRow",
      query_params: params,
    });
    const [{ total }] = await countResult.json() as any[];

    const result = await this.ch.getClient().query({
      query: `SELECT query_digest, any(query_text) as query_text, sum(exec_count) as exec_count, sum(total_latency_ms) as total_latency_ms, avg(avg_latency_ms) as avg_latency_ms, sum(rows_examined) as rows_examined, sum(rows_sent) as rows_sent FROM ${db}.db_rds_mysql_queries WHERE organization_id = {orgId:String} AND instance_id = {instanceId:String} AND timestamp >= parseDateTime64BestEffort({start:String}, 3) AND timestamp <= parseDateTime64BestEffort({end:String}, 3) GROUP BY query_digest ORDER BY total_latency_ms DESC LIMIT {limit:UInt32} OFFSET {offset:UInt32}`,
      format: "JSONEachRow",
      query_params: params,
    });
    const items = await result.json() as any[];
    return { items, total: Number(total) };
  }

  async queryEvents(orgId: string, instanceId: string, start: Date, end: Date, category?: string, page = 1, limit = 20): Promise<{ items: any[]; total: number }> {
    const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    const params: any = { orgId, instanceId, start: start.toISOString(), end: end.toISOString(), offset: (page - 1) * limit, limit };

    let whereExtra = "";
    if (category) {
      whereExtra += ` AND event_category = {category:String}`;
      params.category = category;
    }

    const countResult = await this.ch.getClient().query({
      query: `SELECT count() as total FROM ${db}.db_rds_mysql_events WHERE organization_id = {orgId:String} AND instance_id = {instanceId:String} AND timestamp >= parseDateTime64BestEffort({start:String}, 3) AND timestamp <= parseDateTime64BestEffort({end:String}, 3)${whereExtra}`,
      format: "JSONEachRow",
      query_params: params,
    });
    const [{ total }] = await countResult.json() as any[];

    const result = await this.ch.getClient().query({
      query: `SELECT * FROM ${db}.db_rds_mysql_events WHERE organization_id = {orgId:String} AND instance_id = {instanceId:String} AND timestamp >= parseDateTime64BestEffort({start:String}, 3) AND timestamp <= parseDateTime64BestEffort({end:String}, 3)${whereExtra} ORDER BY timestamp DESC LIMIT {limit:UInt32} OFFSET {offset:UInt32}`,
      format: "JSONEachRow",
      query_params: params,
    });
    const items = await result.json() as any[];
    return { items, total: Number(total) };
  }

  async queryPiMetrics(orgId: string, instanceId: string, start: Date, end: Date, dimensionGroup?: string): Promise<any[]> {
    const db = process.env.CLICKHOUSE_DB || "telemetryflow_db";
    const params: any = { orgId, instanceId, start: start.toISOString(), end: end.toISOString() };

    let query = `SELECT * FROM ${db}.db_rds_mysql_pi_metrics WHERE organization_id = {orgId:String} AND instance_id = {instanceId:String} AND timestamp >= parseDateTime64BestEffort({start:String}, 3) AND timestamp <= parseDateTime64BestEffort({end:String}, 3)`;
    if (dimensionGroup) {
      query += ` AND dimension_group = {dimensionGroup:String}`;
      params.dimensionGroup = dimensionGroup;
    }
    query += ` ORDER BY timestamp`;

    const result = await this.ch.getClient().query({ query, format: "JSONEachRow", query_params: params });
    return result.json() as Promise<any[]>;
  }
}
