import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetInstanceMetricsQuery } from '../queries/GetInstanceMetrics.query';
import {
  NATS_JETSTREAM_METRICS_REPOSITORY,
  INatsJetstreamMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface TimeSeriesPoint {
  timestamp: string;
  metricName: string;
  value: number;
  labels: Record<string, string>;
}

@QueryHandler(GetInstanceMetricsQuery)
export class GetInstanceMetricsHandler
  implements IQueryHandler<GetInstanceMetricsQuery, TimeSeriesPoint[]>
{
  private readonly cache = getModuleCache('nats-jetstream');

  constructor(
    @Inject(NATS_JETSTREAM_METRICS_REPOSITORY)
    private readonly metricsRepo: INatsJetstreamMetricsRepository,
  ) {}

  async execute(query: GetInstanceMetricsQuery): Promise<TimeSeriesPoint[]> {
    const cacheKey = MetricsCache.buildKey({
      organizationId: query.organizationId,
      i: query.instanceId,
      m: query.metricNames,
      f: query.from?.getTime(),
      t: query.to?.getTime(),
      s: query.step,
    });

    const cached = this.cache.get<TimeSeriesPoint[]>(cacheKey);
    if (cached) return cached;

    const result = await this.metricsRepo.getTimeSeries({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      metricNames: query.metricNames,
      startTime: query.from,
      endTime: query.to,
      stepSeconds: query.step,
    });

    this.cache.set(cacheKey, result);
    return result;
  }
}
