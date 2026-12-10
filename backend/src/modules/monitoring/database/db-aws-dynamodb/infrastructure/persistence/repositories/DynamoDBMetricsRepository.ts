import { Injectable } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { IDynamoDBMetricsRepository, DynamoDBMetricPoint, DynamoDBMetricInsert } from '../../../domain/repositories/IDynamoDBMetricsRepository';

@Injectable()
export class DynamoDBMetricsRepositoryImpl implements IDynamoDBMetricsRepository {
  private readonly chClient = this.clickhouse.getClient();

  constructor(private readonly clickhouse: ClickHouseService) {}

  async insertBatch(metrics: DynamoDBMetricInsert[]): Promise<void> {
    if (metrics.length === 0) return;

    const rows = metrics.map((m) => ({
      timestamp: m.timestamp,
      tenant_id: m.tenantId || '',
      organization_id: m.organizationId,
      workspace_id: m.workspaceId || '',
      instance_id: m.instanceId,
      region: m.region,
      table_name: m.tableName,
      index_name: m.indexName || '',
      metric_name: m.metricName,
      metric_value: m.metricValue,
      metric_stat: m.metricStat || 'sum',
      dimensions: m.dimensions || {},
      collected_at: m.collectedAt,
      inserted_at: new Date().toISOString(),
    }));

    await this.chClient.insert({
      table: 'db_dynamodb_metrics',
      values: rows,
      format: 'JSONEachRow',
    });
  }

  async getTimeSeries(params: {
    organizationId: string;
    instanceId?: string;
    tableName?: string;
    metricNames?: string[];
    startTime: Date;
    endTime: Date;
    stepSeconds?: number;
    rollup?: 'raw' | '1m' | '1h' | '1d';
  }): Promise<DynamoDBMetricPoint[]> {
    // SECURITY: every value is bound via ClickHouse query_params ({p:Type}) —
    // never string-interpolated — so user-controlled inputs (metricNames,
    // instanceId, tableName) cannot break out of the SQL and drop the
    // organization_id scope. `table` and `timeCol` are server-side constants.
    const table = this.selectRollupTable(params.rollup, params.startTime, params.endTime);
    const qp: Record<string, unknown> = { orgId: params.organizationId };
    const conditions = ['organization_id = {orgId:String}'];
    if (params.instanceId) {
      conditions.push('instance_id = {instanceId:String}');
      qp.instanceId = params.instanceId;
    }
    if (params.tableName) {
      conditions.push('table_name = {tableName:String}');
      qp.tableName = params.tableName;
    }
    if (params.metricNames?.length) {
      const placeholders = params.metricNames.map((_, i) => `{mn_${i}:String}`).join(',');
      conditions.push(`metric_name IN (${placeholders})`);
      params.metricNames.forEach((n, i) => {
        qp[`mn_${i}`] = n;
      });
    }

    const timeCol = table === 'db_dynamodb_metrics' ? 'collected_at' : 'window_start';
    conditions.push(`${timeCol} >= {startTime:String}`);
    conditions.push(`${timeCol} <= {endTime:String}`);
    qp.startTime = params.startTime.toISOString();
    qp.endTime = params.endTime.toISOString();

    const query = `SELECT * FROM ${table} WHERE ${conditions.join(' AND ')} ORDER BY ${timeCol} ASC`;
    const result = await this.chClient.query({ query, query_params: qp, format: 'JSONEachRow' });
    const data = (await result.json()) as Record<string, unknown>[];

    return data.map((row) => ({
      timestamp: String(row[table === 'db_dynamodb_metrics' ? 'collected_at' : 'window_start'] ?? row.timestamp ?? ''),
      metricName: String(row.metric_name ?? ''),
      value: Number(row.metric_value ?? row.sum_value ?? 0),
      labels: {
        table_name: String(row.table_name ?? ''),
        region: String(row.region ?? ''),
        index_name: String(row.index_name ?? ''),
        ...(row.dimensions && typeof row.dimensions === 'object' ? row.dimensions as Record<string, string> : {}),
      },
    }));
  }

  async getLatestValues(params: {
    organizationId: string;
    instanceId?: string;
    metricNames?: string[];
    limit?: number;
  }): Promise<DynamoDBMetricPoint[]> {
    const qp: Record<string, unknown> = {
      orgId: params.organizationId,
      lim: params.limit ?? 50,
    };
    const conditions = ['organization_id = {orgId:String}'];
    if (params.instanceId) {
      conditions.push('instance_id = {instanceId:String}');
      qp.instanceId = params.instanceId;
    }
    if (params.metricNames?.length) {
      const placeholders = params.metricNames.map((_, i) => `{mn_${i}:String}`).join(',');
      conditions.push(`metric_name IN (${placeholders})`);
      params.metricNames.forEach((n, i) => {
        qp[`mn_${i}`] = n;
      });
    }

    const query = `SELECT * FROM db_dynamodb_metrics WHERE ${conditions.join(' AND ')} ORDER BY collected_at DESC LIMIT {lim:UInt32}`;
    const result = await this.chClient.query({ query, query_params: qp, format: 'JSONEachRow' });
    const data = (await result.json()) as Record<string, unknown>[];

    return data.map((row) => ({
      timestamp: String(row.collected_at ?? ''),
      metricName: String(row.metric_name ?? ''),
      value: Number(row.metric_value ?? 0),
      labels: {
        table_name: String(row.table_name ?? ''),
        region: String(row.region ?? ''),
      },
    }));
  }

  async getTopTables(params: {
    organizationId: string;
    metricName: string;
    startTime: Date;
    endTime: Date;
    limit?: number;
  }): Promise<Array<{ tableName: string; value: number }>> {
    const query = `
      SELECT table_name, sum(metric_value) as total
      FROM db_dynamodb_metrics
      WHERE organization_id = {orgId:String}
        AND metric_name = {metricName:String}
        AND collected_at >= {startTime:String}
        AND collected_at <= {endTime:String}
      GROUP BY table_name
      ORDER BY total DESC
      LIMIT {lim:UInt32}
    `;
    const result = await this.chClient.query({
      query,
      query_params: {
        orgId: params.organizationId,
        metricName: params.metricName,
        startTime: params.startTime.toISOString(),
        endTime: params.endTime.toISOString(),
        lim: params.limit ?? 10,
      },
      format: 'JSONEachRow',
    });
    const data = (await result.json()) as Array<{ table_name: string; total: string }>;
    return data.map((row) => ({ tableName: row.table_name, value: Number(row.total) }));
  }

  private selectRollupTable(
    requested?: 'raw' | '1m' | '1h' | '1d',
    start?: Date,
    end?: Date,
  ): string {
    // SECURITY: the table name is interpolated into SQL, so it must only ever be
    // one of these server-controlled literals — never derived from raw input.
    const ROLLUP_TABLES: Record<string, string> = {
      raw: 'db_dynamodb_metrics',
      '1m': 'db_dynamodb_metrics_1m',
      '1h': 'db_dynamodb_metrics_1h',
      '1d': 'db_dynamodb_metrics_1d',
    };
    if (requested) return ROLLUP_TABLES[requested] ?? 'db_dynamodb_metrics';
    if (!start || !end) return 'db_dynamodb_metrics';
    const rangeHours = (end.getTime() - start.getTime()) / 3600000;
    if (rangeHours <= 6) return 'db_dynamodb_metrics';
    if (rangeHours <= 24) return 'db_dynamodb_metrics_1m';
    if (rangeHours <= 168) return 'db_dynamodb_metrics_1h';
    return 'db_dynamodb_metrics_1d';
  }
}
