import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { ManageTagsCommand } from '../commands/ManageTags.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';

@CommandHandler(ManageTagsCommand)
export class ManageTagsHandler implements ICommandHandler<ManageTagsCommand> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(cmd: ManageTagsCommand): Promise<void> {
    const device = await this.repo.findById(cmd.id, cmd.organizationId);
    if (!device) {
      throw new NotFoundException(`Network device ${cmd.id} not found`);
    }
    device.replaceTags(cmd.tags);
    await this.repo.save(device);
  }
}
