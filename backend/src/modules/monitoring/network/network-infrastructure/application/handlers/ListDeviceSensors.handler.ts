import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListDeviceSensorsQuery } from '../queries/ListDeviceSensors.query';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';
import { DeviceSensorsResponse } from '../../presentation/dto/response.dto';

@QueryHandler(ListDeviceSensorsQuery)
export class ListDeviceSensorsHandler implements IQueryHandler<ListDeviceSensorsQuery> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  execute(query: ListDeviceSensorsQuery): Promise<DeviceSensorsResponse> {
    return this.repo.listDeviceSensors(query.organizationId, query.deviceId);
  }
}
