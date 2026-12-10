import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetOverviewQuery } from '../queries/GetOverview.query';
import {
  QUEUE_RABBITMQ_INSTANCE_REPOSITORY,
  IQueueRabbitmqInstanceRepository,
} from '../../domain/repositories';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';

export interface OverviewInstanceSummary {
  id: string;
  name: string;
  status: string;
  host: string;
  port: number;
  lastSeenAt?: Date;
}

export interface OverviewResult {
  totalInstances: number;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
  instances: OverviewInstanceSummary[];
}

@QueryHandler(GetOverviewQuery)
export class GetOverviewHandler
  implements IQueryHandler<GetOverviewQuery, OverviewResult>
{
  private readonly cache = getModuleCache('queueing-rabbitmq-overview');

  constructor(
    @Inject(QUEUE_RABBITMQ_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IQueueRabbitmqInstanceRepository,
  ) {}

  async execute(query: GetOverviewQuery): Promise<OverviewResult> {
    const cacheKey = MetricsCache.buildKey({ org: query.organizationId });
    const cached = this.cache.get<OverviewResult>(cacheKey);
    if (cached) return cached;

    const allInstances = await this.instanceRepo.findByOrgId(
      query.organizationId,
    );

    let healthy = 0;
    let degraded = 0;
    let unreachable = 0;
    let unknown = 0;

    const instanceSummaries: OverviewInstanceSummary[] = [];

    for (const inst of allInstances) {
      switch (inst.status) {
        case 'healthy':
          healthy++;
          break;
        case 'degraded':
          degraded++;
          break;
        case 'unreachable':
          unreachable++;
          break;
        default:
          unknown++;
      }

      instanceSummaries.push({
        id: inst.id.toString(),
        name: inst.name,
        status: inst.status,
        host: inst.host,
        port: inst.port,
        lastSeenAt: inst.lastSeenAt,
      });
    }

    const result: OverviewResult = {
      totalInstances: allInstances.length,
      healthy,
      degraded,
      unreachable,
      unknown,
      instances: instanceSummaries,
    };

    this.cache.set(cacheKey, result);
    return result;
  }
}
