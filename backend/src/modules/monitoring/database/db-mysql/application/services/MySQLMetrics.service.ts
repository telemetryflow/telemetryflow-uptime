import { Injectable } from '@nestjs/common';
import { MySQLMetricsRepository } from '../../infrastructure/persistence/repositories/MySQLMetricsRepository';
import { MetricTimeSeries, MetricSummary } from '../../domain/repositories/IMySQLMetricsRepository';

@Injectable()
export class MySQLMetricsService {
  constructor(private readonly metricsRepo: MySQLMetricsRepository) {}

  async getMetrics(organizationId: string, instanceId: string, metricNames: string[], from: string, to: string, step: string, timezone?: string): Promise<MetricTimeSeries[]> {
    return this.metricsRepo.queryTimeSeries(organizationId, instanceId, metricNames, from, to, step, timezone);
  }

  async getMetricsSummary(organizationId: string, instanceId: string): Promise<MetricSummary[]> {
    const keyMetrics = [
      'db.mysql.connections.active', 'db.mysql.connections.max',
      'db.mysql.qps', 'db.mysql.tps',
      'db.mysql.buffer_pool_hit_ratio', 'db.mysql.connection_utilization',
      'db.mysql.replication_lag_seconds', 'db.mysql.threads_running',
    ];
    return this.metricsRepo.getLatestMetrics(organizationId, instanceId, keyMetrics);
  }

  async getAggregateStats(organizationId: string): Promise<Record<string, number>> {
    return this.metricsRepo.getAggregateStats(organizationId);
  }
}
