import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSummaryQuery } from '../queries/GetSummary.query';
import {
  QUEUE_CONFLUENT_KAFKA_INSTANCE_REPOSITORY,
  QUEUE_CONFLUENT_KAFKA_METRICS_REPOSITORY,
  IQueueConfluentKafkaInstanceRepository,
  IQueueConfluentKafkaMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';
import { QueueInstance } from '../../domain/aggregates/QueueInstance';

export interface QueueConfluentKafkaSummaryResult {
  instances: number;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
  brokers: number;
  topics: number;
  partitions: number;
  messagesInPerSec: number;
  messagesOutPerSec: number;
  totalConsumerLag: number;
  underReplicatedPartitions: number;
  consumerGroups: number;
  schemaRegistryCount: number;
  connectConnectors: number;
  connectTasks: number;
  ksqlQueries: number;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
}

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
export class GetQueueConfluentKafkaSummaryHandler
  implements IQueryHandler<GetSummaryQuery, QueueConfluentKafkaSummaryResult>
{
  private readonly cache = getModuleCache('queueing-confluent-kafka-summary');

  constructor(
    @Inject(QUEUE_CONFLUENT_KAFKA_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IQueueConfluentKafkaInstanceRepository,
    @Inject(QUEUE_CONFLUENT_KAFKA_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueConfluentKafkaMetricsRepository,
  ) {}

  async execute(query: GetSummaryQuery): Promise<QueueConfluentKafkaSummaryResult> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<QueueConfluentKafkaSummaryResult>(cacheKey);
    if (cached) return cached;

    const instances = await this.instanceRepo.findByOrgId(query.organizationId);

    let healthy = 0;
    let degraded = 0;
    let unreachable = 0;
    let unknown = 0;
    for (const inst of instances) {
      switch (inst.status) {
        case 'healthy': healthy++; break;
        case 'degraded': degraded++; break;
        case 'unreachable': unreachable++; break;
        default: unknown++;
      }
    }

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.confluent.brokers_online',
        'db.confluent.topics_total',
        'db.confluent.partitions_total',
        'db.confluent.messages_in_per_sec',
        'db.confluent.messages_out_per_sec',
        'db.confluent.total_consumer_lag',
        'db.confluent.under_replicated_partitions',
        'db.confluent.consumer_groups_total',
        'db.confluent.schema_registry_subjects',
        'db.confluent.connect_connectors',
        'db.confluent.connect_tasks',
        'db.confluent.ksqldb_queries',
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

    const result: QueueConfluentKafkaSummaryResult = {
      instances: instances.length,
      healthy,
      degraded,
      unreachable,
      unknown,

      brokers: Math.round(sums.get('db.confluent.brokers_online') ?? 0),
      topics: Math.round(sums.get('db.confluent.topics_total') ?? 0),
      partitions: Math.round(sums.get('db.confluent.partitions_total') ?? 0),
      messagesInPerSec: Math.round(sums.get('db.confluent.messages_in_per_sec') ?? 0),
      messagesOutPerSec: Math.round(sums.get('db.confluent.messages_out_per_sec') ?? 0),
      totalConsumerLag: Math.round(sums.get('db.confluent.total_consumer_lag') ?? 0),
      underReplicatedPartitions: Math.round(sums.get('db.confluent.under_replicated_partitions') ?? 0),
      consumerGroups: Math.round(sums.get('db.confluent.consumer_groups_total') ?? 0),
      schemaRegistryCount: Math.round(sums.get('db.confluent.schema_registry_subjects') ?? 0),
      connectConnectors: Math.round(sums.get('db.confluent.connect_connectors') ?? 0),
      connectTasks: Math.round(sums.get('db.confluent.connect_tasks') ?? 0),
      ksqlQueries: Math.round(sums.get('db.confluent.ksqldb_queries') ?? 0),
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
