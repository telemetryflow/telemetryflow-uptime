import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { UpdateDeviceCommand } from '../commands/UpdateDevice.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';

@CommandHandler(UpdateDeviceCommand)
export class UpdateDeviceHandler implements ICommandHandler<UpdateDeviceCommand> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(cmd: UpdateDeviceCommand): Promise<void> {
    const device = await this.repo.findById(cmd.id, cmd.organizationId);
    if (!device) {
      throw new NotFoundException(`Network device ${cmd.id} not found`);
    }
    device.update(cmd.partial as any);
    await this.repo.save(device);
  }
}
