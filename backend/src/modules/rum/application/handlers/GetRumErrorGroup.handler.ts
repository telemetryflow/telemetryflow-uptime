import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetRumErrorGroupQuery } from '../queries';
import {
  RUM_QUERY_REPOSITORY,
  IRumQueryRepository,
  RumErrorGroupDetail,
} from '../../domain';

@QueryHandler(GetRumErrorGroupQuery)
export class GetRumErrorGroupHandler
  implements IQueryHandler<GetRumErrorGroupQuery>
{
  constructor(
    @Inject(RUM_QUERY_REPOSITORY)
    private readonly rumQueryRepository: IRumQueryRepository,
  ) {}

  async execute(query: GetRumErrorGroupQuery): Promise<RumErrorGroupDetail> {
    const group = await this.rumQueryRepository.getErrorGroup(
      query.organizationId,
      query.fingerprint,
      { from: query.from, to: query.to, appId: query.appId },
    );
    if (!group) {
      throw new NotFoundException(
        `RUM error group '${query.fingerprint}' not found`,
      );
    }
    return group;
  }
}
