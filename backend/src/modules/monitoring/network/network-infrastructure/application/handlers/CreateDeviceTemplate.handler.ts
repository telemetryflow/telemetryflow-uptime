import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { CreateDeviceTemplateCommand } from '../commands/CreateDeviceTemplate.command';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@CommandHandler(CreateDeviceTemplateCommand)
export class CreateDeviceTemplateHandler
  implements ICommandHandler<CreateDeviceTemplateCommand>
{
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  execute(command: CreateDeviceTemplateCommand): Promise<{ id: string }> {
    return this.repo.createDeviceTemplate(command.input);
  }
}
