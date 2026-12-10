import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetDiscoveryJobQuery } from '../queries/GetDiscoveryJob.query';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';
import { DiscoveryJobDetail } from '../../presentation/dto/response.dto';

@QueryHandler(GetDiscoveryJobQuery)
export class GetDiscoveryJobHandler
  implements IQueryHandler<GetDiscoveryJobQuery>
{
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(query: GetDiscoveryJobQuery): Promise<DiscoveryJobDetail> {
    const job = await this.repo.getDiscoveryJob(query.organizationId, query.id);
    if (!job) throw new NotFoundException('Discovery job not found');
    return job;
  }
}
