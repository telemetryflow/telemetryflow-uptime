import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetExchangesQuery } from '../queries/GetExchanges.query';
import {
  QUEUE_RABBITMQ_METRICS_REPOSITORY,
  IQueueRabbitmqMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface QueueRabbitmqExchangesRow {
  name: string;
  type: string;
  durable: boolean;
  messageRate: number;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

@QueryHandler(GetExchangesQuery)
export class GetQueueRabbitmqExchangesHandler
  implements IQueryHandler<GetExchangesQuery, QueueRabbitmqExchangesRow[]>
{
  private readonly cache = getModuleCache('queueing-rabbitmq-exchanges');

  constructor(
    @Inject(QUEUE_RABBITMQ_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueRabbitmqMetricsRepository,
  ) {}

  async execute(query: GetExchangesQuery): Promise<QueueRabbitmqExchangesRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<QueueRabbitmqExchangesRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.rabbitmq.exchange.message_rate',
      ],
      sinceMs: 24 * 3_600_000,
    });

    const entities = new Map<string, Map<string, LatestPoint>>();
    for (const p of points) {
      const entity = p.labels?.['exchange'];
      if (!entity) continue;
      if (!entities.has(entity)) entities.set(entity, new Map());
      const m = entities.get(entity)!;
      const existing = m.get(p.metricName);
      if (!existing || existing.timestamp <= p.timestamp) {
        m.set(p.metricName, p);
      }
    }

    const rows: QueueRabbitmqExchangesRow[] = [];
    for (const metrics of entities.values()) {
      const seed = [...metrics.values()][0];
      if (!seed) continue;
      const labels = seed.labels ?? {};
      const metric = (name: string): number =>
        Math.round(metrics.get(name)?.value ?? 0);
      rows.push({
        name: labels.exchange ?? '',
        type: labels.type ?? 'direct',
        durable: labels.durable === 'true',
        messageRate: metric('db.rabbitmq.message_rate'),
      });
    }

    const result = rows.slice(0, 200);
    this.cache.set(cacheKey, result);
    return result;
  }
}
