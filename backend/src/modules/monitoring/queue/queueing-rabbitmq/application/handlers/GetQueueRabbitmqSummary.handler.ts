import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSummaryQuery } from '../queries/GetSummary.query';
import {
  QUEUE_RABBITMQ_INSTANCE_REPOSITORY,
  QUEUE_RABBITMQ_METRICS_REPOSITORY,
  IQueueRabbitmqInstanceRepository,
  IQueueRabbitmqMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';
import { QueueInstance } from '../../domain/aggregates/QueueInstance';

export interface QueueRabbitmqSummaryResult {
  instances: number;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
  nodes: number;
  queues: number;
  messagesReady: number;
  messagesUnacked: number;
  publishRate: number;
  deliverRate: number;
  consumers: number;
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
export class GetQueueRabbitmqSummaryHandler
  implements IQueryHandler<GetSummaryQuery, QueueRabbitmqSummaryResult>
{
  private readonly cache = getModuleCache('queueing-rabbitmq-summary');

  constructor(
    @Inject(QUEUE_RABBITMQ_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IQueueRabbitmqInstanceRepository,
    @Inject(QUEUE_RABBITMQ_METRICS_REPOSITORY)
    private readonly metricsRepo: IQueueRabbitmqMetricsRepository,
  ) {}

  async execute(query: GetSummaryQuery): Promise<QueueRabbitmqSummaryResult> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<QueueRabbitmqSummaryResult>(cacheKey);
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
        'db.rabbitmq.nodes_total',
        'db.rabbitmq.queues_total',
        'db.rabbitmq.messages_ready',
        'db.rabbitmq.messages_unacknowledged',
        'db.rabbitmq.publish_rate',
        'db.rabbitmq.deliver_rate',
        'db.rabbitmq.consumers',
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

    const result: QueueRabbitmqSummaryResult = {
      instances: instances.length,
      healthy,
      degraded,
      unreachable,
      unknown,

      nodes: Math.round(sums.get('db.rabbitmq.nodes_total') ?? 0),
      queues: Math.round(sums.get('db.rabbitmq.queues_total') ?? 0),
      messagesReady: Math.round(sums.get('db.rabbitmq.messages_ready') ?? 0),
      messagesUnacked: Math.round(sums.get('db.rabbitmq.messages_unacknowledged') ?? 0),
      publishRate: Math.round(sums.get('db.rabbitmq.publish_rate') ?? 0),
      deliverRate: Math.round(sums.get('db.rabbitmq.deliver_rate') ?? 0),
      consumers: Math.round(sums.get('db.rabbitmq.consumers') ?? 0),
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
