import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { GetMetricsQuery } from '../get-metrics.query';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlMetricsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-metrics.clickhouse-repository';
import { MetricsCache, getModuleCache } from '../../../../shared/MetricsCache';

@QueryHandler(GetMetricsQuery)
export class GetMetricsHandler implements IQueryHandler<GetMetricsQuery> {
  private readonly cache = getModuleCache('db-aws-rds-postgresql');

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly metricsRepo: RdsPostgresqlMetricsClickHouseRepository,
  ) {}

  async execute(query: GetMetricsQuery) {
    const cacheKey = MetricsCache.buildKey({
      organizationId: query.organizationId,
      i: query.instanceId, m: query.metricNames, f: query.from?.getTime(), t: query.to?.getTime(), s: query.source,
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached) return cached;

    const instance = await this.instanceRepo.findById(query.instanceId);

    if (!instance || instance.organizationId !== query.organizationId) {
      throw new NotFoundException(
        `Instance '${query.instanceId}' not found for this organization`,
      );
    }

    const rows = await this.metricsRepo.queryMetrics({
      organizationId: query.organizationId,
      instanceId: query.instanceId,
      metricNames: query.metricNames,
      from: query.from,
      to: query.to,
      source: query.source,
    });

    const seriesMap = new Map<string, Array<{ timestamp: string; value: number }>>();
    for (const r of rows) {
      if (!seriesMap.has(r.metricName)) seriesMap.set(r.metricName, []);
      seriesMap.get(r.metricName)!.push({
        timestamp: r.timestamp,
        value: r.value,
      });
    }

    const series = Array.from(seriesMap.entries()).map(([name, data]) => ({
      metric_name: name,
      data,
    }));

    const result = {
      instance_id: query.instanceId,
      db_instance_identifier: instance.dbInstanceIdentifier,
      from: query.from.toISOString(),
      to: query.to.toISOString(),
      source: query.source ?? 'all',
      series,
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
