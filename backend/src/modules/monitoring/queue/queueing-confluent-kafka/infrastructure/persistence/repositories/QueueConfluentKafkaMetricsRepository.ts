import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import {
  IQueueConfluentKafkaMetricsRepository,
} from '../../../domain/repositories/IQueueConfluentKafkaMetricsRepository';

interface RawMetricsRow {
  timestamp: string;
  metricName: string;
  value: number;
  labels: string | Record<string, string> | null;
}

@Injectable()
export class QueueConfluentKafkaMetricsRepository implements IQueueConfluentKafkaMetricsRepository {
  private readonly logger = new Logger(QueueConfluentKafkaMetricsRepository.name);

  constructor(private readonly ch: ClickHouseService) {}

  async getTimeSeries(params: {
    instanceId: string;
    organizationId: string;
    metricNames?: string[];
    startTime: Date;
    endTime: Date;
    stepSeconds?: number;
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
    const stepSeconds =
      params.stepSeconds ?? this.recommendedStep(startMs, endMs);

    const conditions: string[] = [
      `instance_id = {instanceId:String}`,
      `organization_id = {organizationId:String}`,
      `timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})`,
      `timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})`,
    ];
    const queryParams: Record<string, string | number | string[]> = {
      instanceId: params.instanceId,
      organizationId: params.organizationId,
      startMs,
      endMs,
      stepSeconds,
    };

    if (params.metricNames && params.metricNames.length > 0) {
      conditions.push(`metric_name IN ({metricNames:Array(String)})`);
      queryParams.metricNames = params.metricNames;
    }

    const query = `
      SELECT
        toStartOfInterval(timestamp, INTERVAL {stepSeconds:UInt32} SECOND) AS ts,
        metric_name AS metricName,
        avg(value) AS value,
        any(labels) AS labels
      FROM ${db}.db_confluent_kafka_metrics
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
      const rows = (await result.json()) as RawMetricsRow[];
      return rows.map((r) => this.normalizeRow(r, 'ts'));
    } catch (error) {
      this.logger.error(
        `Failed to query Confluent Kafka metrics time series: ${(error as Error).message}`,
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
      `instance_id = {instanceId:String}`,
      `organization_id = {organizationId:String}`,
    ];
    const queryParams: Record<string, string | number | string[]> = {
      instanceId: params.instanceId,
      organizationId: params.organizationId,
      qLimit: params.limit ?? 100,
    };

    if (params.metricNames && params.metricNames.length > 0) {
      conditions.push(`metric_name IN ({metricNames:Array(String)})`);
      queryParams.metricNames = params.metricNames;
    }

    const query = `
      SELECT
        timestamp,
        metric_name AS metricName,
        value,
        labels
      FROM ${db}.db_confluent_kafka_metrics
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
      const rows = (await result.json()) as RawMetricsRow[];
      return rows.map((r) => this.normalizeRow(r, 'timestamp'));
    } catch (error) {
      this.logger.error(
        `Failed to query latest Confluent Kafka metrics: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }


  async getLatestValuesByOrg(params: {
    organizationId: string;
    metricNames?: string[];
    sinceMs?: number;
    limit?: number;
  }): Promise<
    Array<{
      instanceId: string;
      timestamp: string;
      metricName: string;
      value: number;
      labels: Record<string, string>;
    }>
  > {
    const db = this.ch.getDatabase();
    const conditions: string[] = [
      `organization_id = {organizationId:String}`,
      `timestamp >= now64(3) - INTERVAL {windowMinutes:UInt32} MINUTE`,
    ];
    const queryParams: Record<string, string | number | string[]> = {
      organizationId: params.organizationId,
      windowMinutes: Math.max(1, Math.round((params.sinceMs ?? 15 * 60_000) / 60_000)),
      qLimit: params.limit ?? 2000,
    };

    if (params.metricNames && params.metricNames.length > 0) {
      conditions.push(`metric_name IN ({metricNames:Array(String)})`);
      queryParams.metricNames = params.metricNames;
    }

    const query = `
      SELECT
        instance_id AS instanceId,
        timestamp,
        metric_name AS metricName,
        value,
        labels
      FROM {db}.{table}
      WHERE ${conditions.join(' AND ')}
      ORDER BY timestamp DESC
      LIMIT {qLimit:UInt32}
    `
      .replace('{db}', db)
      .replace('{table}', 'db_confluent_kafka_metrics');

    try {
      const result = await this.ch.getClient().query({
        query,
        query_params: queryParams,
        format: 'JSONEachRow',
      });
      const rows = (await result.json()) as RawMetricsRow[];
      return rows.map((r) => ({
        instanceId: (r as any).instanceId ?? '',
        timestamp: r.timestamp,
        metricName: r.metricName,
        value: Number(r.value),
        labels: typeof r.labels === 'string' ? this.parseLabels(r.labels) : (r.labels ?? {}),
      }));
    } catch (error) {
      this.logger.error(
        `Failed to query latest db_confluent_kafka_metrics metrics (org-wide): ${(error as Error).message}`,
        (error as Error).stack,
      );
      return [];
    }
  }

  private parseLabels(raw: string): Record<string, string> {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : { _raw: raw };
    } catch {
      return { _raw: raw };
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private normalizeRow(
    row: RawMetricsRow & { ts?: string },
    timestampKey: 'ts' | 'timestamp',
  ): {
    timestamp: string;
    metricName: string;
    value: number;
    labels: Record<string, string>;
  } {
    const rawLabels = row.labels;
    let labels: Record<string, string> = {};
    if (typeof rawLabels === 'string') {
      try {
        const parsed = JSON.parse(rawLabels);
        labels =
          parsed && typeof parsed === 'object' ? parsed : { _raw: rawLabels };
      } catch {
        labels = { _raw: rawLabels };
      }
    } else if (rawLabels && typeof rawLabels === 'object') {
      labels = rawLabels;
    }
    return {
      timestamp: (row[timestampKey] as string) ?? row.timestamp,
      metricName: row.metricName,
      value: Number(row.value),
      labels,
    };
  }

  private recommendedStep(startMs: number, endMs: number): number {
    const rangeSec = Math.max(1, Math.round((endMs - startMs) / 1000));
    // Aim for ~300 points across the range, clamped to common steps.
    const target = Math.max(15, Math.round(rangeSec / 300));
    return target;
  }
}
