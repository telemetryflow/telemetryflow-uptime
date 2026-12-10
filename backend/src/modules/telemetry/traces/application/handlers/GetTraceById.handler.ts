import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';

import { ITracesRepository, TRACES_REPOSITORY } from '../../domain/repositories/ITracesRepository';
import { GetTraceByIdQuery } from '../queries/GetTraceById.query';
import { TraceDetailResponseDto } from '../dto/TracesQueryResponse.dto';

@Injectable()
@QueryHandler(GetTraceByIdQuery)
export class GetTraceByIdHandler implements IQueryHandler<GetTraceByIdQuery, TraceDetailResponseDto> {
  constructor(
    @Inject(TRACES_REPOSITORY)
    private readonly repo: ITracesRepository,
  ) {}

  async execute(query: GetTraceByIdQuery): Promise<TraceDetailResponseDto> {
    const spans = await this.repo.getTrace(query.traceId, query.organizationId);
    return new TraceDetailResponseDto(spans);
  }
}
