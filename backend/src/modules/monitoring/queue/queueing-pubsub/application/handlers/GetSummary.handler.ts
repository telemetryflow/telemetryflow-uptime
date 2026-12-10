import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSummaryQuery } from '../queries/GetSummary.query';
import {
  QUEUE_PUBSUB_INSTANCE_REPOSITORY,
  QUEUE_PUBSUB_METRICS_REPOSITORY,
  IQueuePubsubInstanceRepository,
  IQueuePubsubMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface PubsubSummaryResult {
  instances: number;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
  topics: number;
  subscriptions: number;
  publishRate: number;
  subscribeRate: number;
  unackedMessages: number;
  deadLetterTopics: number;
  avgMessageSize: number;
  totalStorage: number;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
}

/**
 * Per (instance, metric) the LAST observed value, then summed across the
 * fleet. Latest-per-pair prevents double counting scraped gauges.
 */
function sumLatestPerInstanceMetric(points: LatestPoint[]): Map<string, number> {
  const latest = new Map<string, number>();
  for (const p of points) {
    const key = `${p.instanceId}|${p.metricName}`;
    latest.set(key, p.value);
  }
  const sums = new Map<string, number>();
  for (const [key, value] of latest) {
    const metric = key.split('|')[1];
    sums.set(metric, (sums.get(metric) ?? 0) + value);
  }
  return sums;
}

@QueryHandler(GetSummaryQuery)
export class GetSummaryHandler
  implements IQueryHandler<GetSummaryQuery, PubsubSummaryResult>
{
  private readonly cache = getModuleCache('queueing-pubsub-summary');

  constructor(
    @Inject(QUEUE_PUBSUB_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IQueuePubsubInstanceRepository,
    @Inject(QUEUE_PUBSUB_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueuePubsubMetricsRepository,
  ) {}

  async execute(query: GetSummaryQuery): Promise<PubsubSummaryResult> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<PubsubSummaryResult>(cacheKey);
    if (cached) return cached;

    const instances = await this.instanceRepo.findByOrgId(
      query.organizationId,
    );

    let healthy = 0;
    let degraded = 0;
    let unreachable = 0;
    let unknown = 0;
    for (const inst of instances) {
      switch (inst.status) {
        case 'healthy':
          healthy++;
          break;
        case 'degraded':
          degraded++;
          break;
        case 'unreachable':
          unreachable++;
          break;
        default:
          unknown++;
      }
    }

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.pubsub.topics_total',
        'db.pubsub.subscriptions_total',
        'db.pubsub.publish_rate',
        'db.pubsub.subscribe_rate',
        'db.pubsub.unacked_messages',
        'db.pubsub.dead_letter_topics',
        'db.pubsub.avg_message_size_bytes',
        'db.pubsub.total_storage_bytes',
      ],
      sinceMs: 15 * 60_000,
    });

    const sums = sumLatestPerInstanceMetric(
      points.map((p) => ({
        instanceId: p.instanceId,
        metricName: p.metricName,
        value: p.value,
      })),
    );

    const totalStorage = sums.get('db.pubsub.total_storage_bytes') ?? 0;
    const avgMessageSize = sums.get('db.pubsub.avg_message_size_bytes') ?? 0;

    const result: PubsubSummaryResult = {
      instances: instances.length,
      healthy,
      degraded,
      unreachable,
      unknown,
      topics: Math.round(sums.get('db.pubsub.topics_total') ?? 0),
      subscriptions: Math.round(
        sums.get('db.pubsub.subscriptions_total') ?? 0,
      ),
      publishRate: Math.round(sums.get('db.pubsub.publish_rate') ?? 0),
      subscribeRate: Math.round(sums.get('db.pubsub.subscribe_rate') ?? 0),
      unackedMessages: Math.round(
        sums.get('db.pubsub.unacked_messages') ?? 0,
      ),
      deadLetterTopics: Math.round(
        sums.get('db.pubsub.dead_letter_topics') ?? 0,
      ),
      avgMessageSize: Math.round(avgMessageSize),
      totalStorage: Math.round(totalStorage),
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
