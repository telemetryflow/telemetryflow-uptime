import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetOverviewQuery } from '../queries/GetOverview.query';
import {
  DATABASE_INSTANCE_REPOSITORY,
  IDatabaseInstanceRepository,
  POSTGRES_METRICS_REPOSITORY,
  IPostgresMetricsRepository,
} from '../../domain/repositories';
import { InstanceStatusEnum } from '../../domain/value-objects/InstanceStatus';
import { MetricsCache, getModuleCache } from '../../../shared/MetricsCache';

export interface OverviewInstanceSummary {
  id: string;
  name: string;
  displayName?: string;
  status: string;
  provider?: string;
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
  private readonly cache = getModuleCache('db-postgresql-overview');

  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    @Inject(POSTGRES_METRICS_REPOSITORY)
    private readonly metricsRepo: IPostgresMetricsRepository,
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
      const status = inst.status.toString();
      switch (status) {
        case InstanceStatusEnum.HEALTHY:
          healthy++;
          break;
        case InstanceStatusEnum.DEGRADED:
          degraded++;
          break;
        case InstanceStatusEnum.UNREACHABLE:
          unreachable++;
          break;
        default:
          unknown++;
      }

      instanceSummaries.push({
        id: inst.id.toString(),
        name: inst.name,
        displayName: inst.displayName,
        status,
        provider: inst.provider,
        lastSeenAt: inst.lastSeenAt,
      });
    }

    const result = {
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
