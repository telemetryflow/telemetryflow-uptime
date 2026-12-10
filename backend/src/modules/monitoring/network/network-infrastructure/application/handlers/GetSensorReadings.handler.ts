import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetSensorReadingsQuery } from '../queries/GetSensorReadings.query';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';
import { SensorReadingsResponse } from '../../presentation/dto/response.dto';

@QueryHandler(GetSensorReadingsQuery)
export class GetSensorReadingsHandler implements IQueryHandler<GetSensorReadingsQuery> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  execute(query: GetSensorReadingsQuery): Promise<SensorReadingsResponse> {
    return this.repo.getSensorReadings({
      organizationId: query.organizationId,
      sensorId: query.sensorId,
      from: query.from,
      to: query.to,
    });
  }
}
