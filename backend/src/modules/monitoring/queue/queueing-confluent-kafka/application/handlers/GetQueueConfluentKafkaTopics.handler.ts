import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetTopicsQuery } from '../queries/GetTopics.query';
import {
  QUEUE_CONFLUENT_KAFKA_METRICS_REPOSITORY,
  IQueueConfluentKafkaMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface QueueConfluentKafkaTopicsRow {
  name: string;
  partitions: number;
  replicationFactor: number;
  messagesPerSec: number;
  sizeBytes: number;
  consumerLag: number;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

@QueryHandler(GetTopicsQuery)
export class GetQueueConfluentKafkaTopicsHandler
  implements IQueryHandler<GetTopicsQuery, QueueConfluentKafkaTopicsRow[]>
{
  private readonly cache = getModuleCache('queueing-confluent-kafka-topics');

  constructor(
    @Inject(QUEUE_CONFLUENT_KAFKA_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueConfluentKafkaMetricsRepository,
  ) {}

  async execute(query: GetTopicsQuery): Promise<QueueConfluentKafkaTopicsRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<QueueConfluentKafkaTopicsRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.confluent.topic.messages_per_sec',
        'db.confluent.topic.size_bytes',
        'db.confluent.topic.consumer_lag',
      ],
      sinceMs: 24 * 3_600_000,
    });

    const entities = new Map<string, Map<string, LatestPoint>>();
    for (const p of points) {
      const entity = p.labels?.['topic'];
      if (!entity) continue;
      if (!entities.has(entity)) entities.set(entity, new Map());
      const m = entities.get(entity)!;
      const existing = m.get(p.metricName);
      if (!existing || existing.timestamp <= p.timestamp) {
        m.set(p.metricName, p);
      }
    }

    const rows: QueueConfluentKafkaTopicsRow[] = [];
    for (const metrics of entities.values()) {
      const seed = [...metrics.values()][0];
      if (!seed) continue;
      const labels = seed.labels ?? {};
      const metric = (name: string): number =>
        Math.round(metrics.get(name)?.value ?? 0);
      rows.push({
        name: labels.topic ?? '',
        partitions: Number(labels.partitions ?? '0') || 0,
        replicationFactor: Number(labels.rf ?? '0') || 0,
        messagesPerSec: metric('db.confluent.messages_per_sec'),
        sizeBytes: metric('db.confluent.size_bytes'),
        consumerLag: metric('db.confluent.consumer_lag'),
      });
    }

    const result = rows.slice(0, 200);
    this.cache.set(cacheKey, result);
    return result;
  }
}
