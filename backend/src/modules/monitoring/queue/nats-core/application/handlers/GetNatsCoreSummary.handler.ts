import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSummaryQuery } from '../queries/GetSummary.query';
import {
  NATS_CORE_INSTANCE_REPOSITORY,
  NATS_CORE_METRICS_REPOSITORY,
  INatsCoreInstanceRepository,
  INatsCoreMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';
import { NatsCoreInstance } from '../../domain/aggregates/NatsCoreInstance';

export interface NatsCoreSummaryResult {
  instances: number;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
  connections: number;
  messagesPerSec: number;
  slowConsumers: number;
  subscriptions: number;
  servers: number;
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
export class GetNatsCoreSummaryHandler
  implements IQueryHandler<GetSummaryQuery, NatsCoreSummaryResult>
{
  private readonly cache = getModuleCache('nats-core-summary');

  constructor(
    @Inject(NATS_CORE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: INatsCoreInstanceRepository,
    @Inject(NATS_CORE_METRICS_REPOSITORY)
    private readonly metricsRepo: INatsCoreMetricsRepository,
  ) {}

  async execute(query: GetSummaryQuery): Promise<NatsCoreSummaryResult> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<NatsCoreSummaryResult>(cacheKey);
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
        'db.nats.connections',
        'db.nats.msgs_in_per_sec',
        'db.nats.slow_consumers',
        'db.nats.subscriptions',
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

    const result: NatsCoreSummaryResult = {
      instances: instances.length,
      healthy,
      degraded,
      unreachable,
      unknown,
      servers: instances.length,
      connections: Math.round(sums.get('db.nats.connections') ?? 0),
      messagesPerSec: Math.round(sums.get('db.nats.msgs_in_per_sec') ?? 0),
      slowConsumers: Math.round(sums.get('db.nats.slow_consumers') ?? 0),
      subscriptions: Math.round(sums.get('db.nats.subscriptions') ?? 0),
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
