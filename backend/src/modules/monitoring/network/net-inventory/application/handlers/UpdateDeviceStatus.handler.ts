import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { UpdateDeviceStatusCommand } from '../commands/UpdateDeviceStatus.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';
import { InstanceStatusEnum } from '../../domain/value-objects/InstanceStatus';

@CommandHandler(UpdateDeviceStatusCommand)
export class UpdateDeviceStatusHandler implements ICommandHandler<UpdateDeviceStatusCommand> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(cmd: UpdateDeviceStatusCommand): Promise<void> {
    const device = await this.repo.findById(cmd.id, cmd.organizationId);
    if (!device) {
      throw new NotFoundException(`Network device ${cmd.id} not found`);
    }

    switch (cmd.status) {
      case InstanceStatusEnum.ONLINE:
        device.markOnline();
        break;
      case InstanceStatusEnum.OFFLINE:
        device.markOffline();
        break;
      case InstanceStatusEnum.DEGRADED:
        device.markDegraded(cmd.error ?? 'Unknown error');
        break;
      case InstanceStatusEnum.MAINTENANCE:
        device.startMaintenance();
        break;
      default:
        device.update({ status: cmd.status as any });
    }

    await this.repo.save(device);
  }
}
