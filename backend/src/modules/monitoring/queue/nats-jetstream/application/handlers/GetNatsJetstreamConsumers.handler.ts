import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetFleetConsumersQuery } from '../queries/GetFleetConsumers.query';
import {
  NATS_JETSTREAM_METRICS_REPOSITORY,
  INatsJetstreamMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface NatsJetstreamConsumersRow {
  name: string;
  stream: string;
  pending: number;
  ackPending: number;
  delivered: number;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

@QueryHandler(GetFleetConsumersQuery)
export class GetNatsJetstreamConsumersHandler
  implements IQueryHandler<GetFleetConsumersQuery, NatsJetstreamConsumersRow[]>
{
  private readonly cache = getModuleCache('nats-jetstream-:id/consumers');

  constructor(
    @Inject(NATS_JETSTREAM_METRICS_REPOSITORY)
    private readonly metricsRepo: INatsJetstreamMetricsRepository,
  ) {}

  async execute(query: GetFleetConsumersQuery): Promise<NatsJetstreamConsumersRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<NatsJetstreamConsumersRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.nats.js.consumer.pending',
        'db.nats.js.consumer.ack_pending',
        'db.nats.js.consumer.delivered',
      ],
      sinceMs: 24 * 3_600_000,
    });

    const entities = new Map<string, Map<string, LatestPoint>>();
    for (const p of points) {
      const entity = p.labels?.['consumer'];
      if (!entity) continue;
      if (!entities.has(entity)) entities.set(entity, new Map());
      const m = entities.get(entity)!;
      const existing = m.get(p.metricName);
      if (!existing || existing.timestamp <= p.timestamp) {
        m.set(p.metricName, p);
      }
    }

    const rows: NatsJetstreamConsumersRow[] = [];
    for (const metrics of entities.values()) {
      const seed = [...metrics.values()][0];
      if (!seed) continue;
      const labels = seed.labels ?? {};
      const metric = (name: string): number =>
        Math.round(metrics.get(name)?.value ?? 0);
      rows.push({
        name: labels.consumer ?? '',
        stream: labels.stream ?? '',
        pending: metric('db.nats.pending'),
        ackPending: metric('db.nats.ack_pending'),
        delivered: metric('db.nats.delivered'),
      });
    }

    const result = rows.slice(0, 200);
    this.cache.set(cacheKey, result);
    return result;
  }
}
