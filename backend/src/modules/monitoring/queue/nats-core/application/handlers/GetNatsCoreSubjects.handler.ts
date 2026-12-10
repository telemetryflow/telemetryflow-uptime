import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSubjectsQuery } from '../queries/GetSubjects.query';
import {
  NATS_CORE_METRICS_REPOSITORY,
  INatsCoreMetricsRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface NatsCoreSubjectsRow {
  subject: string;
  messagesPerSec: number;
  subscribers: number;
  bytesPerSec: number;
}

interface LatestPoint {
  instanceId: string;
  metricName: string;
  value: number;
  timestamp: string;
  labels: Record<string, string>;
}

@QueryHandler(GetSubjectsQuery)
export class GetNatsCoreSubjectsHandler
  implements IQueryHandler<GetSubjectsQuery, NatsCoreSubjectsRow[]>
{
  private readonly cache = getModuleCache('nats-core-subjects');

  constructor(
    @Inject(NATS_CORE_METRICS_REPOSITORY)
    private readonly metricsRepo: INatsCoreMetricsRepository,
  ) {}

  async execute(query: GetSubjectsQuery): Promise<NatsCoreSubjectsRow[]> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<NatsCoreSubjectsRow[]>(cacheKey);
    if (cached) return cached;

    const points = await this.metricsRepo.getLatestValuesByOrg({
      organizationId: query.organizationId,
      metricNames: [
        'db.nats.subject.messages_per_sec',
        'db.nats.subject.subscribers',
        'db.nats.subject.bytes_per_sec',
      ],
      sinceMs: 24 * 3_600_000,
    });

    const entities = new Map<string, Map<string, LatestPoint>>();
    for (const p of points) {
      const entity = p.labels?.['subject'];
      if (!entity) continue;
      if (!entities.has(entity)) entities.set(entity, new Map());
      const m = entities.get(entity)!;
      const existing = m.get(p.metricName);
      if (!existing || existing.timestamp <= p.timestamp) {
        m.set(p.metricName, p);
      }
    }

    const rows: NatsCoreSubjectsRow[] = [];
    for (const metrics of entities.values()) {
      const seed = [...metrics.values()][0];
      if (!seed) continue;
      const labels = seed.labels ?? {};
      const metric = (name: string): number =>
        Math.round(metrics.get(name)?.value ?? 0);
      rows.push({
        subject: labels.subject ?? '',
        messagesPerSec: metric('db.nats.messages_per_sec'),
        subscribers: metric('db.nats.subscribers'),
        bytesPerSec: metric('db.nats.bytes_per_sec'),
      });
    }

    const result = rows.slice(0, 200);
    this.cache.set(cacheKey, result);
    return result;
  }
}
