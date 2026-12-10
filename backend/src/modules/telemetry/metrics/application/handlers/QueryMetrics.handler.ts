import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';

import { IMetricsRepository, METRICS_REPOSITORY } from '../../domain/repositories/IMetricsRepository';
import { QueryMetricsQuery } from '../queries/QueryMetrics.query';
import { MetricsQueryResponseDto } from '../dto/MetricsQueryResponse.dto';

@Injectable()
@QueryHandler(QueryMetricsQuery)
export class QueryMetricsHandler implements IQueryHandler<QueryMetricsQuery, MetricsQueryResponseDto> {
  constructor(
    @Inject(METRICS_REPOSITORY)
    private readonly repo: IMetricsRepository,
  ) {}

  async execute(query: QueryMetricsQuery): Promise<MetricsQueryResponseDto> {
    const result = await this.repo.query({
      metricName: query.metric,
      from: new Date(query.from),
      to: new Date(query.to),
      organizationId: query.organizationId,
      labels: query.filters,
    });
    return new MetricsQueryResponseDto(result.metrics, result.total);
  }
}
