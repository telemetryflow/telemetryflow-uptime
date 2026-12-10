import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { DeregisterDeviceCommand } from '../commands/DeregisterDevice.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';

@CommandHandler(DeregisterDeviceCommand)
export class DeregisterDeviceHandler implements ICommandHandler<DeregisterDeviceCommand> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(cmd: DeregisterDeviceCommand): Promise<void> {
    const device = await this.repo.findById(cmd.id, cmd.organizationId);
    if (!device) {
      throw new NotFoundException(`Network device ${cmd.id} not found`);
    }
    await this.repo.delete(cmd.id, cmd.organizationId);
  }
}
