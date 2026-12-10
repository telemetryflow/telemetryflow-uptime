import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetHealthMapQuery } from '../queries/GetHealthMap.query';
import {
  NETWORK_INFRASTRUCTURE_REPOSITORY,
  INetworkInfrastructureRepository,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@QueryHandler(GetHealthMapQuery)
export class GetHealthMapHandler implements IQueryHandler<GetHealthMapQuery> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(query: GetHealthMapQuery) {
    return this.repo.getHealthMap(query.organizationId);
  }
}
