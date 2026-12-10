import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { BulkOperateDevicesCommand } from '../commands/BulkOperateDevices.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';

@CommandHandler(BulkOperateDevicesCommand)
export class BulkOperateDevicesHandler implements ICommandHandler<BulkOperateDevicesCommand> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(cmd: BulkOperateDevicesCommand): Promise<{ processed: number; failed: number }> {
    let processed = 0;
    let failed = 0;

    for (const id of cmd.ids) {
      try {
        const device = await this.repo.findById(id, cmd.organizationId);
        if (!device) {
          failed++;
          continue;
        }

        if (cmd.operation === 'delete') {
          await this.repo.delete(id, cmd.organizationId);
        } else if (cmd.operation === 'maintenance') {
          device.startMaintenance();
          await this.repo.save(device);
        } else if (cmd.operation === 'resume') {
          device.endMaintenance();
          await this.repo.save(device);
        }
        processed++;
      } catch {
        failed++;
      }
    }

    return { processed, failed };
  }
}
