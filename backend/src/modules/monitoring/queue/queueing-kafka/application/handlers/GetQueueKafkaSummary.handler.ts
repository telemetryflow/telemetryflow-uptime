import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSummaryQuery } from '../queries/GetSummary.query';
import {
  QUEUE_KAFKA_INSTANCE_REPOSITORY,
  QUEUE_KAFKA_METRICS_REPOSITORY,
  IQueueKafkaInstanceRepository,
  IQueueKafkaMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';
import { QueueInstance } from '../../domain/aggregates/QueueInstance';

export interface QueueKafkaSummaryResult {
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
export class GetQueueKafkaSummaryHandler
  implements IQueryHandler<GetSummaryQuery, QueueKafkaSummaryResult>
{
  private readonly cache = getModuleCache('queueing-kafka-summary');

  constructor(
    @Inject(QUEUE_KAFKA_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IQueueKafkaInstanceRepository,
    @Inject(QUEUE_KAFKA_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueKafkaMetricsRepository,
  ) {}

  async execute(query: GetSummaryQuery): Promise<QueueKafkaSummaryResult> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<QueueKafkaSummaryResult>(cacheKey);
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
        'db.kafka.brokers_online',
        'db.kafka.topics_total',
        'db.kafka.partitions_total',
        'db.kafka.messages_in_per_sec',
        'db.kafka.messages_out_per_sec',
        'db.kafka.total_consumer_lag',
        'db.kafka.under_replicated_partitions',
        'db.kafka.consumer_groups_total',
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

    const result: QueueKafkaSummaryResult = {
      instances: instances.length,
      healthy,
      degraded,
      unreachable,
      unknown,

      brokers: Math.round(sums.get('db.kafka.brokers_online') ?? 0),
      topics: Math.round(sums.get('db.kafka.topics_total') ?? 0),
      partitions: Math.round(sums.get('db.kafka.partitions_total') ?? 0),
      messagesInPerSec: Math.round(sums.get('db.kafka.messages_in_per_sec') ?? 0),
      messagesOutPerSec: Math.round(sums.get('db.kafka.messages_out_per_sec') ?? 0),
      totalConsumerLag: Math.round(sums.get('db.kafka.total_consumer_lag') ?? 0),
      underReplicatedPartitions: Math.round(sums.get('db.kafka.under_replicated_partitions') ?? 0),
      consumerGroups: Math.round(sums.get('db.kafka.consumer_groups_total') ?? 0),
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
