import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetFleetStreamsQuery } from '../queries/GetFleetStreams.query';
import {
  NATS_JETSTREAM_METRICS_REPOSITORY,
  INatsJetstreamMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface NatsJetstreamStreamsRow {
  name: string;
  subjects: number;
  messages: number;
  bytes: number;
  consumers: number;
  storage: string;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

@QueryHandler(GetFleetStreamsQuery)
export class GetNatsJetstreamStreamsHandler
  implements IQueryHandler<GetFleetStreamsQuery, NatsJetstreamStreamsRow[]>
{
  private readonly cache = getModuleCache('nats-jetstream-:id/streams');

  constructor(
    @Inject(NATS_JETSTREAM_METRICS_REPOSITORY)
    private readonly metricsRepo: INatsJetstreamMetricsRepository,
  ) {}

  async execute(query: GetFleetStreamsQuery): Promise<NatsJetstreamStreamsRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<NatsJetstreamStreamsRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.nats.js.stream.messages',
        'db.nats.js.stream.bytes',
        'db.nats.js.stream.consumers',
      ],
      sinceMs: 24 * 3_600_000,
    });

    const entities = new Map<string, Map<string, LatestPoint>>();
    for (const p of points) {
      const entity = p.labels?.['stream'];
      if (!entity) continue;
      if (!entities.has(entity)) entities.set(entity, new Map());
      const m = entities.get(entity)!;
      const existing = m.get(p.metricName);
      if (!existing || existing.timestamp <= p.timestamp) {
        m.set(p.metricName, p);
      }
    }

    const rows: NatsJetstreamStreamsRow[] = [];
    for (const metrics of entities.values()) {
      const seed = [...metrics.values()][0];
      if (!seed) continue;
      const labels = seed.labels ?? {};
      const metric = (name: string): number =>
        Math.round(metrics.get(name)?.value ?? 0);
      rows.push({
        name: labels.stream ?? '',
        subjects: Number(labels.subjects ?? '0') || 0,
        messages: metric('db.nats.messages'),
        bytes: metric('db.nats.bytes'),
        consumers: metric('db.nats.consumers'),
        storage: labels.storage ?? 'file',
      });
    }

    const result = rows.slice(0, 200);
    this.cache.set(cacheKey, result);
    return result;
  }
}
