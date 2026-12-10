import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetProbeTreeQuery } from '../queries/GetProbeTree.query';
import {
  NETWORK_INFRASTRUCTURE_REPOSITORY,
  INetworkInfrastructureRepository,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@QueryHandler(GetProbeTreeQuery)
export class GetProbeTreeHandler implements IQueryHandler<GetProbeTreeQuery> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(query: GetProbeTreeQuery) {
    return this.repo.getProbeTree(query.organizationId);
  }
}
