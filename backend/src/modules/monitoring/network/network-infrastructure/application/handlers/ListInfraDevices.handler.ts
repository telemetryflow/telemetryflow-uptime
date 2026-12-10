import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListInfraDevicesQuery } from '../queries/ListInfraDevices.query';
import {
  NETWORK_INFRASTRUCTURE_REPOSITORY,
  INetworkInfrastructureRepository,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@QueryHandler(ListInfraDevicesQuery)
export class ListInfraDevicesHandler implements IQueryHandler<ListInfraDevicesQuery> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(query: ListInfraDevicesQuery) {
    return this.repo.listDevices(query.filters);
  }
}
