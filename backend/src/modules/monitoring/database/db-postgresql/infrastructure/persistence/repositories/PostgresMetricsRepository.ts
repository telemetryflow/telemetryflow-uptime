import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import {
  IPostgresMetricsRepository,
  POSTGRES_METRICS_REPOSITORY,
} from '../../../domain/repositories/IPostgresMetricsRepository';
import { PostgreSQLMetric } from '../../../shared/types';
import { MetricsMapper } from '../mappers/MetricsMapper';
import { ClickHouseQueryBuilder } from '../../services/ClickHouseQueryBuilder';

@Injectable()
export class PostgresMetricsRepository implements IPostgresMetricsRepository {
  private readonly logger = new Logger(PostgresMetricsRepository.name);

  constructor(private readonly ch: ClickHouseService) {}

  async insertBatch(metrics: PostgreSQLMetric[]): Promise<void> {
    if (metrics.length === 0) return;

    const rows = MetricsMapper.toRows(metrics);
    try {
      await this.ch.getClient().insert({
        table: this.ch.qualifyTable('db_postgresql_metrics'),
        values: rows,
        format: 'JSONEachRow',
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert metrics batch: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async getTimeSeries(params: {
    instanceId: string;
    organizationId: string;
    metricNames?: string[];
    startTime: Date;
    endTime: Date;
    stepSeconds?: number;
    dbname?: string;
  }): Promise<
    Array<{
      timestamp: string;
      metricName: string;
      value: number;
      labels: Record<string, string>;
    }>
  > {
    const db = this.ch.getDatabase();
    const startMs = params.startTime.getTime();
    const endMs = params.endTime.getTime();
    const stepSeconds = params.stepSeconds ?? ClickHouseQueryBuilder.recommendedStep(startMs, endMs);

    const resolution = ClickHouseQueryBuilder.resolveMetricsRollup(
      db,
      startMs,
      endMs,
      stepSeconds,
    );

    const conditions: string[] = [
      `instance_id = {instanceId:UUID}`,
      `organization_id = {organizationId:String}`,
    ];
    const queryParams: Record<string, string | number> = {
      instanceId: params.instanceId,
      organizationId: params.organizationId,
    };

    if (params.metricNames && params.metricNames.length > 0) {
      conditions.push(`metric_name IN ({metricNames:Array(String)})`);
      queryParams.metricNames = params.metricNames.join(',');
    }

    if (params.dbname) {
      conditions.push(`dbname = {dbname:String}`);
      queryParams.dbname = params.dbname;
    }

    conditions.push(
      `${resolution.timestampCol} >= fromUnixTimestamp64Milli({startMs:UInt64})`,
    );
    conditions.push(
      `${resolution.timestampCol} <= fromUnixTimestamp64Milli({endMs:UInt64})`,
    );
    queryParams.startMs = startMs;
    queryParams.endMs = endMs;

    const timeBucket = resolution.timeBucketExpression(stepSeconds, 'ts');
    const valueExpr = resolution.valueExpression('avg');

    const query = `
      SELECT
        ${timeBucket},
        metric_name AS metricName,
        ${valueExpr} AS value,
        any(labels) AS labels
      FROM ${resolution.table}
      WHERE ${conditions.join(' AND ')}
      GROUP BY ts, metric_name
      ORDER BY ts ASC
    `;

    try {
      const result = await this.ch.getClient().query({
        query,
        query_params: queryParams,
        format: 'JSONEachRow',
      });
      const rows = (await result.json()) as Record<string, unknown>[];
      return rows.map((r) => MetricsMapper.rowToTimeSeriesPoint(r));
    } catch (error) {
      this.logger.error(
        `Failed to query metrics time series: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async getLatestValues(params: {
    instanceId: string;
    organizationId: string;
    metricNames?: string[];
    limit?: number;
  }): Promise<
    Array<{
      timestamp: string;
      metricName: string;
      value: number;
      labels: Record<string, string>;
    }>
  > {
    const db = this.ch.getDatabase();
    const conditions: string[] = [
      `instance_id = {instanceId:UUID}`,
      `organization_id = {organizationId:String}`,
    ];
    const queryParams: Record<string, string | number> = {
      instanceId: params.instanceId,
      organizationId: params.organizationId,
      qLimit: params.limit ?? 100,
    };

    if (params.metricNames && params.metricNames.length > 0) {
      conditions.push(`metric_name IN ({metricNames:Array(String)})`);
      queryParams.metricNames = params.metricNames.join(',');
    }

    const query = `
      SELECT
        timestamp,
        metric_name AS metricName,
        value,
        labels
      FROM ${db}.db_postgresql_metrics
      WHERE ${conditions.join(' AND ')}
      ORDER BY timestamp DESC
      LIMIT {qLimit:UInt32}
    `;

    try {
      const result = await this.ch.getClient().query({
        query,
        query_params: queryParams,
        format: 'JSONEachRow',
      });
      const rows = (await result.json()) as Record<string, unknown>[];
      return rows.map((r) => MetricsMapper.rowToTimeSeriesPoint(r));
    } catch (error) {
      this.logger.error(
        `Failed to query latest metrics: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }
}
