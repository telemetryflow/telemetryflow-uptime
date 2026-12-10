import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSubscriptionsQuery } from '../queries/GetSubscriptions.query';
import {
  QUEUE_PUBSUB_METRICS_REPOSITORY,
  IQueuePubsubMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface PubsubSubscriptionRow {
  subscription: string;
  topic: string;
  ackRate: number;
  unacked: number;
  deadLetter: boolean;
  oldestUnackedAt: string;
  status: string;
}

interface LatestBySubMetric {
  metricName: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

@QueryHandler(GetSubscriptionsQuery)
export class GetSubscriptionsHandler
  implements IQueryHandler<GetSubscriptionsQuery, PubsubSubscriptionRow[]>
{
  private readonly cache = getModuleCache('queueing-pubsub-subscriptions');

  constructor(
    @Inject(QUEUE_PUBSUB_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueuePubsubMetricsRepository,
  ) {}

  async execute(query: GetSubscriptionsQuery): Promise<PubsubSubscriptionRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<PubsubSubscriptionRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.pubsub.subscription.ack_rate',
        'db.pubsub.subscription.unacked',
      ],
      sinceMs: 24 * 3_600_000,
    });

    const bySub = new Map<string, Map<string, LatestBySubMetric>>();
    for (const p of points) {
      const sub = p.labels?.subscription;
      if (!sub) continue;
      let metrics = bySub.get(sub);
      if (!metrics) {
        metrics = new Map<string, LatestBySubMetric>();
        bySub.set(sub, metrics);
      }
      const existing = metrics.get(p.metricName);
      if (!existing || existing.timestamp <= p.timestamp) {
        metrics.set(p.metricName, {
          metricName: p.metricName,
          value: p.value,
          timestamp: p.timestamp,
          labels: p.labels,
        });
      }
    }

    const rows: PubsubSubscriptionRow[] = [];
    for (const [sub, metrics] of bySub) {
      const ack = metrics.get('db.pubsub.subscription.ack_rate');
      const unacked = metrics.get('db.pubsub.subscription.unacked');
      const labels = ack?.labels ?? unacked?.labels ?? {};
      rows.push({
        subscription: sub,
        topic: labels.topic ?? '',
        ackRate: Math.round(ack?.value ?? 0),
        unacked: Math.round(unacked?.value ?? 0),
        deadLetter: labels.dead_letter === 'true',
        oldestUnackedAt: unacked?.timestamp ?? ack?.timestamp ?? '',
        status: labels.status ?? 'active',
      });
    }

    rows.sort((a, b) => b.ackRate - a.ackRate);
    const result = rows.slice(0, 200);

    this.cache.set(cacheKey, result);
    return result;
  }
}
