import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';

import { ITracesRepository, TRACES_REPOSITORY } from '../../domain/repositories/ITracesRepository';
import { QueryTracesQuery } from '../queries/QueryTraces.query';
import { TracesQueryResponseDto } from '../dto/TracesQueryResponse.dto';

@Injectable()
@QueryHandler(QueryTracesQuery)
export class QueryTracesHandler implements IQueryHandler<QueryTracesQuery, TracesQueryResponseDto> {
  constructor(
    @Inject(TRACES_REPOSITORY)
    private readonly repo: ITracesRepository,
  ) {}

  async execute(query: QueryTracesQuery): Promise<TracesQueryResponseDto> {
    const result = await this.repo.query({
      from: new Date(query.from),
      to: new Date(query.to),
      organizationId: query.organizationId,
      serviceName: query.service,
      spanName: query.operation,
      traceId: query.traceId,
    });
    return new TracesQueryResponseDto(result.traces, result.total);
  }
}
