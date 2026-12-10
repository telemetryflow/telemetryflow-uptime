import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetRumSessionQuery } from '../queries';
import {
  RUM_QUERY_REPOSITORY,
  IRumQueryRepository,
  RumSessionDetail,
} from '../../domain';

@QueryHandler(GetRumSessionQuery)
export class GetRumSessionHandler implements IQueryHandler<GetRumSessionQuery> {
  constructor(
    @Inject(RUM_QUERY_REPOSITORY)
    private readonly rumQueryRepository: IRumQueryRepository,
  ) {}

  async execute(query: GetRumSessionQuery): Promise<RumSessionDetail> {
    const session = await this.rumQueryRepository.getSession(
      query.organizationId,
      query.sessionId,
    );
    if (!session) {
      throw new NotFoundException(`RUM session '${query.sessionId}' not found`);
    }
    return session;
  }
}
