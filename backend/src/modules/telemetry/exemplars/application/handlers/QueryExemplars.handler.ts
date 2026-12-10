import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';

import { IExemplarsRepository, EXEMPLARS_REPOSITORY } from '../../domain/repositories/IExemplarsRepository';
import { QueryExemplarsQuery } from '../queries/QueryExemplars.query';
import { ExemplarsQueryResponseDto } from '../dto/ExemplarsQueryResponse.dto';

@Injectable()
@QueryHandler(QueryExemplarsQuery)
export class QueryExemplarsHandler implements IQueryHandler<QueryExemplarsQuery, ExemplarsQueryResponseDto> {
  constructor(
    @Inject(EXEMPLARS_REPOSITORY)
    private readonly repo: IExemplarsRepository,
  ) {}

  async execute(query: QueryExemplarsQuery): Promise<ExemplarsQueryResponseDto> {
    const result = await this.repo.query({
      from: new Date(query.from),
      to: new Date(query.to),
      organizationId: query.organizationId,
      metricName: query.metricName,
      traceId: query.traceId,
      serviceName: query.serviceName,
    });
    return new ExemplarsQueryResponseDto(result.exemplars, result.total);
  }
}
