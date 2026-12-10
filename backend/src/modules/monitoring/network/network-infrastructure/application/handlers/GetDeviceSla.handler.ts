import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetDeviceSlaQuery } from '../queries/GetDeviceSla.query';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';
import { DeviceSlaResponse } from '../../presentation/dto/response.dto';

@QueryHandler(GetDeviceSlaQuery)
export class GetDeviceSlaHandler implements IQueryHandler<GetDeviceSlaQuery> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  execute(query: GetDeviceSlaQuery): Promise<DeviceSlaResponse> {
    return this.repo.getDeviceSla({
      organizationId: query.organizationId,
      deviceId: query.deviceId,
      from: query.from,
      to: query.to,
      slaTarget: query.slaTarget,
    });
  }
}
