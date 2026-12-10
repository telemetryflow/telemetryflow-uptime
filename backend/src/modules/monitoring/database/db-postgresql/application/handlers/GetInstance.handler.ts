import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetInstanceQuery } from '../queries/GetInstance.query';
import {
  DATABASE_INSTANCE_REPOSITORY,
  IDatabaseInstanceRepository,
  POSTGRES_METRICS_REPOSITORY,
  IPostgresMetricsRepository,
} from '../../domain/repositories';
import { DatabaseInstance } from '../../domain/aggregates/DatabaseInstance';

export interface InstanceWithMetrics {
  instance: DatabaseInstance;
  latestMetrics: Array<{
    timestamp: string;
    metricName: string;
    value: number;
    labels: Record<string, string>;
  }>;
}

@QueryHandler(GetInstanceQuery)
export class GetInstanceHandler
  implements IQueryHandler<GetInstanceQuery, InstanceWithMetrics>
{
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    @Inject(POSTGRES_METRICS_REPOSITORY)
    private readonly metricsRepo: IPostgresMetricsRepository,
  ) {}

  async execute(query: GetInstanceQuery): Promise<InstanceWithMetrics> {
    const instance = await this.instanceRepo.findById(
      query.instanceId,
      query.organizationId,
    );
    if (!instance) {
      throw new NotFoundException(
        `PostgreSQL instance '${query.instanceId}' not found`,
      );
    }

    // Fetch latest metric summary for the instance
    const latestMetrics = await this.metricsRepo.getLatestValues({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      limit: 50,
    });

    return { instance, latestMetrics };
  }
}
