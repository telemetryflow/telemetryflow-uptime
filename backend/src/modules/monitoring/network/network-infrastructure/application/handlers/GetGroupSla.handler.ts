import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetGroupSlaQuery } from '../queries/GetGroupSla.query';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';
import { GroupSlaResponse } from '../../presentation/dto/response.dto';

@QueryHandler(GetGroupSlaQuery)
export class GetGroupSlaHandler implements IQueryHandler<GetGroupSlaQuery> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  execute(query: GetGroupSlaQuery): Promise<GroupSlaResponse> {
    return this.repo.getGroupSla({
      organizationId: query.organizationId,
      groupId: query.groupId,
      from: query.from,
      to: query.to,
      slaTarget: query.slaTarget,
    });
  }
}
