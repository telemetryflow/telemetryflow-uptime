import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListDeviceTemplatesQuery } from '../queries/ListDeviceTemplates.query';
import {
  NETWORK_INFRASTRUCTURE_REPOSITORY,
  INetworkInfrastructureRepository,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@QueryHandler(ListDeviceTemplatesQuery)
export class ListDeviceTemplatesHandler implements IQueryHandler<ListDeviceTemplatesQuery> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(query: ListDeviceTemplatesQuery) {
    return this.repo.listDeviceTemplates(query.organizationId);
  }
}
