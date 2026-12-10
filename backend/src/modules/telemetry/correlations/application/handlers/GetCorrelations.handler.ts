import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';

import { ICorrelationsRepository, CORRELATIONS_REPOSITORY } from '../../domain/repositories/ICorrelationsRepository';
import { GetCorrelationsQuery } from '../queries/GetCorrelations.query';
import { CorrelationsResponseDto } from '../dto/CorrelationsResponse.dto';

@Injectable()
@QueryHandler(GetCorrelationsQuery)
export class GetCorrelationsHandler implements IQueryHandler<GetCorrelationsQuery, CorrelationsResponseDto> {
  constructor(
    @Inject(CORRELATIONS_REPOSITORY)
    private readonly repo: ICorrelationsRepository,
  ) {}

  async execute(query: GetCorrelationsQuery): Promise<CorrelationsResponseDto> {
    const result = await this.repo.query({
      from: new Date(query.from),
      to: new Date(query.to),
      organizationId: query.organizationId,
      traceId: query.traceId,
    });
    return new CorrelationsResponseDto(result.correlations, result.total);
  }
}
