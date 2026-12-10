import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetConsumersQuery } from '../queries/GetConsumers.query';
import {
  NATS_JETSTREAM_METRICS_REPOSITORY,
  INatsJetstreamMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

const CONSUMER_METRIC_NAMES = [
  'db.nats.js_consumers',
  'db.nats.js_msgs_in_per_sec',
  'db.nats.js_bytes_in_per_sec',
  'db.nats.js_api_total',
  'db.nats.js_api_errors',
];

@QueryHandler(GetConsumersQuery)
export class GetConsumersHandler implements IQueryHandler<GetConsumersQuery> {
  private readonly cache = getModuleCache('nats-jetstream-consumers');

  constructor(
    @Inject(NATS_JETSTREAM_METRICS_REPOSITORY)
    private readonly metricsRepo: INatsJetstreamMetricsRepository,
  ) {}

  async execute(query: GetConsumersQuery): Promise<any> {
    const cacheKey = MetricsCache.buildKey({
      organizationId: query.organizationId,
      i: query.instanceId,
      f: query.from?.getTime(),
      t: query.to?.getTime(),
    });

    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    const result = await this.metricsRepo.getTimeSeries({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      metricNames: CONSUMER_METRIC_NAMES,
      startTime: query.from,
      endTime: query.to,
      stepSeconds: query.step,
    });

    this.cache.set(cacheKey, result);
    return result;
  }
}
