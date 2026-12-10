import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetQueuesQuery } from '../queries/GetQueues.query';
import {
  QUEUE_RABBITMQ_METRICS_REPOSITORY,
  IQueueRabbitmqMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface QueueRabbitmqQueuesRow {
  name: string;
  vhost: string;
  messagesReady: number;
  messagesUnacked: number;
  consumers: number;
  messageRate: number;
  state: string;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

@QueryHandler(GetQueuesQuery)
export class GetQueueRabbitmqQueuesHandler
  implements IQueryHandler<GetQueuesQuery, QueueRabbitmqQueuesRow[]>
{
  private readonly cache = getModuleCache('queueing-rabbitmq-queues');

  constructor(
    @Inject(QUEUE_RABBITMQ_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueRabbitmqMetricsRepository,
  ) {}

  async execute(query: GetQueuesQuery): Promise<QueueRabbitmqQueuesRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<QueueRabbitmqQueuesRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.rabbitmq.queue.messages_ready',
        'db.rabbitmq.queue.messages_unacknowledged',
        'db.rabbitmq.queue.consumers',
        'db.rabbitmq.queue.message_rate',
      ],
      sinceMs: 24 * 3_600_000,
    });

    const entities = new Map<string, Map<string, LatestPoint>>();
    for (const p of points) {
      const entity = p.labels?.['queue'];
      if (!entity) continue;
      if (!entities.has(entity)) entities.set(entity, new Map());
      const m = entities.get(entity)!;
      const existing = m.get(p.metricName);
      if (!existing || existing.timestamp <= p.timestamp) {
        m.set(p.metricName, p);
      }
    }

    const rows: QueueRabbitmqQueuesRow[] = [];
    for (const metrics of entities.values()) {
      const seed = [...metrics.values()][0];
      if (!seed) continue;
      const labels = seed.labels ?? {};
      const metric = (name: string): number =>
        Math.round(metrics.get(name)?.value ?? 0);
      rows.push({
        name: labels.queue ?? '',
        vhost: labels.vhost ?? '',
        messagesReady: metric('db.rabbitmq.messages_ready'),
        messagesUnacked: metric('db.rabbitmq.messages_unacknowledged'),
        consumers: metric('db.rabbitmq.consumers'),
        messageRate: metric('db.rabbitmq.message_rate'),
        state: labels.state ?? 'running',
      });
    }

    const result = rows.slice(0, 200);
    this.cache.set(cacheKey, result);
    return result;
  }
}
