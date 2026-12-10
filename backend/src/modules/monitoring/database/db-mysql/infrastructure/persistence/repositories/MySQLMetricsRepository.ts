import { Injectable } from "@nestjs/common";
import { ClickHouseService } from "../../../../../../../shared/clickhouse/clickhouse.service";
import {
  IMySQLMetricsRepository,
  MetricTimeSeries,
  MetricSummary,
  DigestRow,
  SlowQueryRow,
  SchemaDatabase,
  SchemaTable,
  MetricDataPoint,
} from "../../../domain/repositories/IMySQLMetricsRepository";

@Injectable()
export class MySQLMetricsRepository implements IMySQLMetricsRepository {
  constructor(private readonly clickhouse: ClickHouseService) {}

  private getDb(): string {
    return this.clickhouse.getDatabase();
  }

  private selectTable(from: string, to: string): string {
    const rangeMs = new Date(to).getTime() - new Date(from).getTime();
    const hours = rangeMs / 3600000;
    if (hours <= 24) return `${this.getDb()}.db_mysql_metrics`;
    if (hours <= 168) return `${this.getDb()}.db_mysql_metrics_1m_target`;
    if (hours <= 2160) return `${this.getDb()}.db_mysql_metrics_1h`;
    return `${this.getDb()}.db_mysql_metrics_1d`;
  }

  async queryTimeSeries(
    organizationId: string,
    instanceId: string,
    metricNames: string[],
    from: string,
    to: string,
    step: string,
    timezone?: string,
  ): Promise<MetricTimeSeries[]> {
    const table = this.selectTable(from, to);
    const result = await this.clickhouse.getClient().query({
      query: `
        SELECT timestamp, metric_name, metric_value
        FROM ${table}
        WHERE organization_id = {organizationId:String}
          AND instance_id = {instanceId:String}
          AND metric_name IN ({metricNames:Array(String)})
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        ORDER BY metric_name, timestamp
      `,
      query_params: { organizationId, instanceId, metricNames, from, to },
      format: "JSONEachRow",
    });
    const rows: any = await result.json();
    const grouped: Record<string, MetricDataPoint[]> = {};
    for (const row of rows) {
      if (!grouped[row.metric_name]) grouped[row.metric_name] = [];
      grouped[row.metric_name].push({
        timestamp: row.timestamp,
        value: parseFloat(row.metric_value),
      });
    }
    return Object.entries(grouped).map(([name, data]) => ({
      metricName: name,
      instanceId,
      data,
    }));
  }

  async getLatestMetrics(
    organizationId: string,
    instanceId: string,
    metricNames: string[],
  ): Promise<MetricSummary[]> {
    const db = this.getDb();
    const result = await this.clickhouse.getClient().query({
      query: `
        SELECT metric_name, argMax(metric_value, timestamp) AS value, formatDateTime(max(timestamp), '%Y-%m-%dT%H:%M:%SZ') AS ts
        FROM ${db}.db_mysql_metrics
        WHERE organization_id = {organizationId:String} AND instance_id = {instanceId:String} AND metric_name IN ({metricNames:Array(String)})
        GROUP BY metric_name
      `,
      query_params: { organizationId, instanceId, metricNames },
      format: "JSONEachRow",
    });
    const rows: any = await result.json();
    return (rows as any[]).map((r) => ({
      metricName: r.metric_name,
      value: parseFloat(r.value),
      unit: "",
      timestamp: r.ts,
    }));
  }

  async getAggregateStats(
    organizationId: string,
  ): Promise<Record<string, number>> {
    const db = this.getDb();
    const result = await this.clickhouse.getClient().query({
      query: `
        SELECT count(DISTINCT instance_id) AS instance_count,
               countIf(metric_name = 'db.mysql.status') AS active_count
        FROM ${db}.db_mysql_metrics
        WHERE organization_id = {orgId:String} AND timestamp >= now64(3) - INTERVAL 5 MINUTE
      `,
      query_params: { orgId: organizationId },
      format: "JSONEachRow",
    });
    const rows: any = await result.json();
    const row = Array.isArray(rows) ? rows[0] : {};
    return {
      instanceCount: parseInt(row.instance_count ?? "0"),
      activeCount: parseInt(row.active_count ?? "0"),
    };
  }

  async queryDigests(
    organizationId: string,
    instanceId: string,
    from: string,
    to: string,
    sort: string,
    order: string,
    schema?: string,
    page?: number,
    pageSize?: number,
  ): Promise<{ rows: DigestRow[]; total: number }> {
    const table = this.selectQueryTable(from, to);
    const conditions = [
      "organization_id = {organizationId:String}",
      "instance_id = {instanceId:String}",
      "timestamp >= parseDateTime64BestEffort({from:String}, 3)",
      "timestamp <= parseDateTime64BestEffort({to:String}, 3)",
    ];
    const queryParams: Record<string, string> = { organizationId, instanceId, from, to };
    if (schema) {
      conditions.push("schema_name = {schema:String}");
      queryParams.schema = schema;
    }
    const whereClause = conditions.join(" AND ");
    const orderDir = order?.toUpperCase() === "ASC" ? "ASC" : "DESC";
    const sortCol =
      sort === "avg_time"
        ? "avg_time_us"
        : sort === "calls"
          ? "calls"
          : sort === "total_time"
            ? "total_time_us"
            : "avg_time_us";
    const p = page ?? 1;
    const ps = pageSize ?? 20;
    const offset = (p - 1) * ps;

    const totalResult = await this.clickhouse.getClient().query({
      query: `SELECT count() AS total FROM ${table} WHERE ${whereClause}`,
      query_params: queryParams,
      format: "JSONEachRow",
    });
    const totalRows: any = await totalResult.json();
    const total = parseInt(totalRows?.[0]?.total ?? "0");

    const result = await this.clickhouse.getClient().query({
      query: `SELECT * FROM ${table} WHERE ${whereClause} ORDER BY ${sortCol} ${orderDir} LIMIT ${ps} OFFSET ${offset}`,
      query_params: queryParams,
      format: "JSONEachRow",
    });
    const digestRows: any = await result.json();
    return { rows: digestRows as unknown as DigestRow[], total };
  }

  async getDigestDetail(
    organizationId: string,
    instanceId: string,
    digest: string,
    from: string,
    to: string,
  ): Promise<DigestRow | null> {
    const db = this.getDb();
    const result = await this.clickhouse.getClient().query({
      query: `SELECT * FROM ${db}.db_mysql_queries WHERE organization_id = {organizationId:String} AND instance_id = {instanceId:String} AND digest = {digest:String} AND timestamp >= parseDateTime64BestEffort({from:String}, 3) AND timestamp <= parseDateTime64BestEffort({to:String}, 3) ORDER BY timestamp DESC LIMIT 1`,
      query_params: { organizationId, instanceId, digest, from, to },
      format: "JSONEachRow",
    });
    const rows: any = await result.json();
    return Array.isArray(rows) && rows.length > 0
      ? (rows[0] as unknown as DigestRow)
      : null;
  }

  async getDigestTrend(
    organizationId: string,
    instanceId: string,
    digest: string,
    from: string,
    to: string,
  ): Promise<MetricDataPoint[]> {
    const db = this.getDb();
    const result = await this.clickhouse.getClient().query({
      query: `
        SELECT timestamp, avg_time_us AS value FROM ${db}.db_mysql_queries_1h
        WHERE organization_id = {organizationId:String} AND instance_id = {instanceId:String} AND digest = {digest:String}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3) AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        ORDER BY timestamp
      `,
      query_params: { organizationId, instanceId, digest, from, to },
      format: "JSONEachRow",
    });
    const rows: any = await result.json();
    return (rows as any[]).map((r) => ({
      timestamp: r.timestamp,
      value: parseFloat(r.value),
    }));
  }

  async getSlowQueries(
    organizationId: string,
    instanceId: string,
    from: string,
    to: string,
    threshold?: number,
  ): Promise<SlowQueryRow[]> {
    const db = this.getDb();
    const minAvg = threshold ?? 100000;
    const result = await this.clickhouse.getClient().query({
      query: `SELECT digest, digest_text, schema_name, avg_time_us, max_time_us, calls, last_seen FROM ${db}.db_mysql_queries WHERE organization_id = {organizationId:String} AND instance_id = {instanceId:String} AND timestamp >= parseDateTime64BestEffort({from:String}, 3) AND timestamp <= parseDateTime64BestEffort({to:String}, 3) AND avg_time_us > {minAvg:UInt64} ORDER BY avg_time_us DESC LIMIT 50`,
      query_params: { organizationId, instanceId, from, to, minAvg },
      format: "JSONEachRow",
    });
    const rows: any = await result.json();
    return rows as unknown as SlowQueryRow[];
  }

  async getSchemaStats(
    instanceId: string,
  ): Promise<{ databases: SchemaDatabase[]; tables: SchemaTable[] }> {
    return { databases: [], tables: [] };
  }

  async getTableDetails(
    instanceId: string,
    database: string,
    table: string,
  ): Promise<SchemaTable | null> {
    return null;
  }

  private selectQueryTable(from: string, to: string): string {
    const db = this.getDb();
    const hours = (new Date(to).getTime() - new Date(from).getTime()) / 3600000;
    return hours > 168 ? `${db}.db_mysql_queries_1h` : `${db}.db_mysql_queries`;
  }
}
