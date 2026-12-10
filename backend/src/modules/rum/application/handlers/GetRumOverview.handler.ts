import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetRumOverviewQuery } from '../queries';
import {
  RUM_QUERY_REPOSITORY,
  IRumQueryRepository,
  RumOverview,
} from '../../domain';

@QueryHandler(GetRumOverviewQuery)
export class GetRumOverviewHandler implements IQueryHandler<GetRumOverviewQuery> {
  constructor(
    @Inject(RUM_QUERY_REPOSITORY)
    private readonly rumQueryRepository: IRumQueryRepository,
  ) {}

  async execute(query: GetRumOverviewQuery): Promise<RumOverview> {
    return this.rumQueryRepository.getOverview(query.organizationId, {
      from: query.from,
      to: query.to,
      appId: query.appId,
    });
  }
}
