import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListDiscoveryJobsQuery } from '../queries/ListDiscoveryJobs.query';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';
import { DiscoveryJobListResponse } from '../../presentation/dto/response.dto';

@QueryHandler(ListDiscoveryJobsQuery)
export class ListDiscoveryJobsHandler
  implements IQueryHandler<ListDiscoveryJobsQuery>
{
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  execute(query: ListDiscoveryJobsQuery): Promise<DiscoveryJobListResponse> {
    return this.repo.listDiscoveryJobs(query.filters);
  }
}
