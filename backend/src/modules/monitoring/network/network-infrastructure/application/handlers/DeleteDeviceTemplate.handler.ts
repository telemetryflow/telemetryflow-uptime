import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { DeleteDeviceTemplateCommand } from '../commands/DeleteDeviceTemplate.command';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@CommandHandler(DeleteDeviceTemplateCommand)
export class DeleteDeviceTemplateHandler
  implements ICommandHandler<DeleteDeviceTemplateCommand>
{
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(command: DeleteDeviceTemplateCommand): Promise<{ success: boolean }> {
    const ok = await this.repo.deleteDeviceTemplate(
      command.id,
      command.organizationId,
    );
    if (!ok) throw new NotFoundException('Device template not found');
    return { success: true };
  }
}
