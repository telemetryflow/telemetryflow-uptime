import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { UpdateDeviceTemplateCommand } from '../commands/UpdateDeviceTemplate.command';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@CommandHandler(UpdateDeviceTemplateCommand)
export class UpdateDeviceTemplateHandler
  implements ICommandHandler<UpdateDeviceTemplateCommand>
{
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(command: UpdateDeviceTemplateCommand): Promise<{ id: string }> {
    const result = await this.repo.updateDeviceTemplate(
      command.id,
      command.organizationId,
      command.patch,
    );
    if (!result) throw new NotFoundException('Device template not found');
    return result;
  }
}
