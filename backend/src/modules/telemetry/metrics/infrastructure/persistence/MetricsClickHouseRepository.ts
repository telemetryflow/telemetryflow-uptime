import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";
import {
  IMetricsRepository,
  MetricDataPoint,
  MetricQueryFilter,
  MetricQueryResult,
} from "../../domain/repositories";

@Injectable()
export class MetricsClickHouseRepository implements IMetricsRepository {
  private readonly logger = new Logger(MetricsClickHouseRepository.name);
  private readonly cache = getModuleCache("telemetry-metrics");

  constructor(private readonly clickhouse: ClickHouseService) {}

  /** Qualify a table name with the configured database prefix */
  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async ingest(dataPoints: MetricDataPoint[]): Promise<void> {
    if (dataPoints.length === 0) return;

    const records = dataPoints.map((dp) => ({
      timestamp: dp.timestamp.toISOString(),
      metric_name: dp.metricName,
      metric_type: "gauge",
      value: dp.value,
      service_name: dp.serviceName,
      organization_id: dp.organizationId,
      workspace_id: dp.workspaceId || null,
      tenant_id: dp.tenantId || null,
      resource_attributes: {},
      metric_attributes: dp.labels,
      unit: "",
    }));

    await this.clickhouse.insertMetrics(
      records as import("@/shared/clickhouse/clickhouse.service").MetricRecord[],
    );
  }

  async query(
    filter: MetricQueryFilter,
    limit = TELEMETRYFLOW_SOFT_LIMIT,
  ): Promise<MetricQueryResult> {
    const cacheKey = MetricsCache.buildKey({
      method: "query",
      filter,
      limit,
    });

    const cached = this.cache.get<MetricQueryResult>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();
    const tables = await this.getMetricTables();

    const unions = tables
      .map((tbl) => {
        const isGeneric = tbl === this.q("metrics");
        const labelCol = isGeneric ? "metric_attributes" : "labels";
        return `SELECT
            timestamp,
            metric_name,
            value,
            ${labelCol} AS labels,
            ${isGeneric ? "service_name" : "instance_host"} AS service_name,
            organization_id,
            workspace_id,
            tenant_id
          FROM ${tbl}`;
      })
      .join("\n      UNION ALL\n      ");

    let query = `
      SELECT
        timestamp,
        metric_name AS metricName,
        value,
        labels,
        service_name AS serviceName,
        organization_id AS organizationId,
        workspace_id AS workspaceId,
        tenant_id AS tenantId
      FROM (${unions})
      WHERE organization_id = {organizationId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
    `;

    const params: Record<string, unknown> = {
      organizationId: filter.organizationId,
      from: filter.from.toISOString(),
      to: filter.to.toISOString(),
    };

    if (filter.metricName) {
      query += ` AND metric_name = {metricName:String}`;
      params.metricName = filter.metricName;
    }

    if (filter.serviceName) {
      query += ` AND service_name = {serviceName:String}`;
      params.serviceName = filter.serviceName;
    }

    if (filter.workspaceId) {
      query += ` AND workspace_id = {workspaceId:String}`;
      params.workspaceId = filter.workspaceId;
    }

    if (filter.tenantId) {
      query += ` AND tenant_id = {tenantId:String}`;
      params.tenantId = filter.tenantId;
    }

    query += ` ORDER BY timestamp DESC LIMIT {limit:UInt32}`;
    params.limit = limit;

    const result = await client.query({
      query,
      query_params: params,
      format: "JSONEachRow",
    });
    const metrics = (await result.json()) as MetricDataPoint[];

    const queryResult: MetricQueryResult = {
      metrics,
      total: metrics.length,
    };
    this.cache.set(cacheKey, queryResult);
    return queryResult;
  }

  /**
   * Cache of tables that contain a `metric_name` column, refreshed every 60s.
   * Avoids querying system.columns on every Metrics Explorer request.
   */
  private metricTableCache: string[] | null = null;
  private metricTableCacheAt = 0;
  private static readonly TABLE_CACHE_TTL_MS = 60_000;

  /** Dynamically discover all base tables in the configured DB that have a `metric_name` column. */
  private async getMetricTables(): Promise<string[]> {
    const now = Date.now();
    if (
      this.metricTableCache &&
      now - this.metricTableCacheAt <
        MetricsClickHouseRepository.TABLE_CACHE_TTL_MS
    ) {
      return this.metricTableCache;
    }

    const client = this.clickhouse.getClient();
    const db = this.clickhouse.getDatabase();

    try {
      const result = await client.query({
        query: `
          SELECT DISTINCT table
          FROM system.columns
          WHERE database = {db:String}
            AND name = 'metric_name'
            -- exclude rollup / aggregate / MV inner tables
            AND table NOT LIKE '.inner\\_%'
            AND table NOT LIKE 'mv\\_%'
            AND table NOT LIKE '%\\_1d'
            AND table NOT LIKE '%\\_1h'
            AND table NOT LIKE '%\\_1m'
            AND table NOT LIKE '%\\_5m'
            AND table NOT LIKE '%\\_15m'
            AND table NOT LIKE '%\\_6h'
            AND table NOT LIKE '%\\_target'
            AND table NOT LIKE '%\\_mv'
            -- exclude non-metric tables that happen to have a metric_name column
            AND table NOT IN ('exemplars', 'exemplars_15m', 'exemplars_1h', 'exemplars_5m',
                              'signal_correlations', 'anomaly_baselines', 'anomaly_events')
          ORDER BY table
        `,
        query_params: { db },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as Array<{ table: string }>;
      const tables = rows.map((r) => `${db}.${r.table}`);
      this.metricTableCache = tables;
      this.metricTableCacheAt = now;
      this.logger.debug(
        `Discovered ${tables.length} metric tables: ${tables.join(", ")}`,
      );
      return tables;
    } catch {
      this.logger.warn(
        "Failed to discover metric tables from system.columns, falling back to metrics table only",
      );
      return [this.q("metrics")];
    }
  }

  async getMetricNames(organizationId: string): Promise<string[]> {
    const cacheKey = MetricsCache.buildKey({
      method: "getMetricNames",
      organizationId,
    });

    const cached = this.cache.get<string[]>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();
    const tables = await this.getMetricTables();

    const unions = tables
      .map(
        (tbl) => `SELECT DISTINCT metric_name FROM ${tbl}
          WHERE organization_id = {organizationId:String}`,
      )
      .join("\n      UNION ALL\n      ");

    const query = `
      SELECT DISTINCT metric_name
      FROM (${unions})
      ORDER BY metric_name
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    const result = await client.query({
      query,
      query_params: { organizationId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{ metric_name: string }>;
    const metricNames = rows.map((r) => r.metric_name);
    this.cache.set(cacheKey, metricNames);
    return metricNames;
  }

  async getLabels(
    metricName: string,
    organizationId: string,
  ): Promise<Record<string, string[]>> {
    const cacheKey = MetricsCache.buildKey({
      method: "getLabels",
      metricName,
      organizationId,
    });

    const cached = this.cache.get<Record<string, string[]>>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();
    const tables = await this.getMetricTables();

    const unions = tables
      .map((tbl) => {
        const labelCol = tbl === this.q("metrics")
          ? "metric_attributes"
          : "labels";
        return `SELECT ${labelCol} AS attrs FROM ${tbl}
          WHERE organization_id = {organizationId:String}
            AND metric_name = {metricName:String}`;
      })
      .join("\n      UNION ALL\n      ");

    const query = `
      SELECT attrs
      FROM (${unions})
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    const result = await client.query({
      query,
      query_params: { organizationId, metricName },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      attrs: Record<string, string>;
    }>;
    const labels: Record<string, Set<string>> = {};

    for (const row of rows) {
      for (const [key, value] of Object.entries(row.attrs || {})) {
        if (!labels[key]) labels[key] = new Set();
        labels[key].add(value);
      }
    }

    const labelsResult = Object.fromEntries(
      Object.entries(labels).map(([k, v]) => [k, Array.from(v)]),
    );
    this.cache.set(cacheKey, labelsResult);
    return labelsResult;
  }

  async getServiceNames(organizationId: string): Promise<string[]> {
    const cacheKey = MetricsCache.buildKey({
      method: "getServiceNames",
      organizationId,
    });

    const cached = this.cache.get<string[]>(cacheKey);
    if (cached !== undefined) return cached;

    const client = this.clickhouse.getClient();

    const query = `
      SELECT DISTINCT service_name
      FROM ${this.q("metrics")}
      WHERE organization_id = {organizationId:String}
      ORDER BY service_name
      LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
    `;

    const result = await client.query({
      query,
      query_params: { organizationId },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{ service_name: string }>;
    const serviceNames = rows.map((r) => r.service_name);
    this.cache.set(cacheKey, serviceNames);
    return serviceNames;
  }
}
