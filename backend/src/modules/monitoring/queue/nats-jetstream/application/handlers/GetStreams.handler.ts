import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetStreamsQuery } from '../queries/GetStreams.query';
import {
  NATS_JETSTREAM_METRICS_REPOSITORY,
  INatsJetstreamMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

const STREAM_METRIC_NAMES = [
  'db.nats.js_streams',
  'db.nats.js_messages',
  'db.nats.js_bytes',
  'db.nats.js_msgs_pending',
  'db.nats.js_bytes_pending',
];

@QueryHandler(GetStreamsQuery)
export class GetStreamsHandler implements IQueryHandler<GetStreamsQuery> {
  private readonly cache = getModuleCache('nats-jetstream-streams');

  constructor(
    @Inject(NATS_JETSTREAM_METRICS_REPOSITORY)
    private readonly metricsRepo: INatsJetstreamMetricsRepository,
  ) {}

  async execute(query: GetStreamsQuery): Promise<any> {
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
      metricNames: STREAM_METRIC_NAMES,
      startTime: query.from,
      endTime: query.to,
      stepSeconds: query.step,
    });

    this.cache.set(cacheKey, result);
    return result;
  }
}
