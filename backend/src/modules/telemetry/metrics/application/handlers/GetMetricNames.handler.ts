import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';

import { IMetricsRepository, METRICS_REPOSITORY } from '../../domain/repositories/IMetricsRepository';
import { GetMetricNamesQuery } from '../queries/GetMetricNames.query';
import { MetricNamesResponseDto } from '../dto/MetricsQueryResponse.dto';

@Injectable()
@QueryHandler(GetMetricNamesQuery)
export class GetMetricNamesHandler implements IQueryHandler<GetMetricNamesQuery, MetricNamesResponseDto> {
  constructor(
    @Inject(METRICS_REPOSITORY)
    private readonly repo: IMetricsRepository,
  ) {}

  async execute(query: GetMetricNamesQuery): Promise<MetricNamesResponseDto> {
    const names = await this.repo.getMetricNames(query.organizationId);
    const filtered = query.prefix
      ? names.filter((n) => n.startsWith(query.prefix as string))
      : names;
    return new MetricNamesResponseDto(filtered);
  }
}
