import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetDeviceQuery } from '../queries/GetDevice.query';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../domain/aggregates/NetworkDevice';

@QueryHandler(GetDeviceQuery)
export class GetDeviceHandler implements IQueryHandler<GetDeviceQuery> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(query: GetDeviceQuery): Promise<NetworkDevice> {
    const device = await this.repo.findById(query.id, query.organizationId);
    if (!device) {
      throw new NotFoundException(`Network device ${query.id} not found`);
    }
    return device;
  }
}
