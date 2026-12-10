import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetConsumerGroupsQuery } from '../queries/GetConsumerGroups.query';
import {
  QUEUE_CONFLUENT_KAFKA_METRICS_REPOSITORY,
  IQueueConfluentKafkaMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface QueueConfluentKafkaConsumerGroupsRow {
  groupId: string;
  state: string;
  members: number;
  topics: number;
  totalLag: number;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

@QueryHandler(GetConsumerGroupsQuery)
export class GetQueueConfluentKafkaConsumerGroupsHandler
  implements IQueryHandler<GetConsumerGroupsQuery, QueueConfluentKafkaConsumerGroupsRow[]>
{
  private readonly cache = getModuleCache('queueing-confluent-kafka-consumer-groups');

  constructor(
    @Inject(QUEUE_CONFLUENT_KAFKA_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueConfluentKafkaMetricsRepository,
  ) {}

  async execute(query: GetConsumerGroupsQuery): Promise<QueueConfluentKafkaConsumerGroupsRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<QueueConfluentKafkaConsumerGroupsRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.confluent.group.total_lag',
        'db.confluent.group.members',
      ],
      sinceMs: 24 * 3_600_000,
    });

    const entities = new Map<string, Map<string, LatestPoint>>();
    for (const p of points) {
      const entity = p.labels?.['group_id'];
      if (!entity) continue;
      if (!entities.has(entity)) entities.set(entity, new Map());
      const m = entities.get(entity)!;
      const existing = m.get(p.metricName);
      if (!existing || existing.timestamp <= p.timestamp) {
        m.set(p.metricName, p);
      }
    }

    const rows: QueueConfluentKafkaConsumerGroupsRow[] = [];
    for (const metrics of entities.values()) {
      const seed = [...metrics.values()][0];
      if (!seed) continue;
      const labels = seed.labels ?? {};
      const metric = (name: string): number =>
        Math.round(metrics.get(name)?.value ?? 0);
      rows.push({
        groupId: labels.group_id ?? '',
        state: labels.state ?? 'active',
        members: Number(labels.members ?? '0') || 0,
        topics: Number(labels.topics ?? '0') || 0,
        totalLag: metric('db.confluent.total_lag'),
      });
    }

    const result = rows.slice(0, 200);
    this.cache.set(cacheKey, result);
    return result;
  }
}
