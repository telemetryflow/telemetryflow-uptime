import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSummaryQuery } from '../queries/GetSummary.query';
import {
  NATS_JETSTREAM_INSTANCE_REPOSITORY,
  NATS_JETSTREAM_METRICS_REPOSITORY,
  INatsJetstreamInstanceRepository,
  INatsJetstreamMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';
import { NatsJetstreamInstance } from '../../domain/aggregates/NatsJetstreamInstance';

export interface NatsJetstreamSummaryResult {
  instances: number;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
  streams: number;
  consumers: number;
  messages: number;
  storageBytes: number;
  slowConsumers: number;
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
export class GetNatsJetstreamSummaryHandler
  implements IQueryHandler<GetSummaryQuery, NatsJetstreamSummaryResult>
{
  private readonly cache = getModuleCache('nats-jetstream-summary');

  constructor(
    @Inject(NATS_JETSTREAM_INSTANCE_REPOSITORY)
    private readonly instanceRepo: INatsJetstreamInstanceRepository,
    @Inject(NATS_JETSTREAM_METRICS_REPOSITORY)
    private readonly metricsRepo: INatsJetstreamMetricsRepository,
  ) {}

  async execute(query: GetSummaryQuery): Promise<NatsJetstreamSummaryResult> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<NatsJetstreamSummaryResult>(cacheKey);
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
        'db.nats.js_streams',
        'db.nats.js_consumers',
        'db.nats.js_messages',
        'db.nats.js_bytes',
        'db.nats.js_slow_consumers',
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

    const result: NatsJetstreamSummaryResult = {
      instances: instances.length,
      healthy,
      degraded,
      unreachable,
      unknown,
      servers: instances.length,
      streams: Math.round(sums.get('db.nats.js_streams') ?? 0),
      consumers: Math.round(sums.get('db.nats.js_consumers') ?? 0),
      messages: Math.round(sums.get('db.nats.js_messages') ?? 0),
      storageBytes: Math.round(sums.get('db.nats.js_bytes') ?? 0),
      slowConsumers: Math.round(sums.get('db.nats.js_slow_consumers') ?? 0),
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
