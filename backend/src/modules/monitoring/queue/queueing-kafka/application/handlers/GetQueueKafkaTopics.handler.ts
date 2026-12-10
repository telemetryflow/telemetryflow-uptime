import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetTopicsQuery } from '../queries/GetTopics.query';
import {
  QUEUE_KAFKA_METRICS_REPOSITORY,
  IQueueKafkaMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface QueueKafkaTopicsRow {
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
export class GetQueueKafkaTopicsHandler
  implements IQueryHandler<GetTopicsQuery, QueueKafkaTopicsRow[]>
{
  private readonly cache = getModuleCache('queueing-kafka-topics');

  constructor(
    @Inject(QUEUE_KAFKA_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueKafkaMetricsRepository,
  ) {}

  async execute(query: GetTopicsQuery): Promise<QueueKafkaTopicsRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<QueueKafkaTopicsRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.kafka.topic.messages_per_sec',
        'db.kafka.topic.size_bytes',
        'db.kafka.topic.consumer_lag',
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

    const rows: QueueKafkaTopicsRow[] = [];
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
        messagesPerSec: metric('db.kafka.messages_per_sec'),
        sizeBytes: metric('db.kafka.size_bytes'),
        consumerLag: metric('db.kafka.consumer_lag'),
      });
    }

    const result = rows.slice(0, 200);
    this.cache.set(cacheKey, result);
    return result;
  }
}
