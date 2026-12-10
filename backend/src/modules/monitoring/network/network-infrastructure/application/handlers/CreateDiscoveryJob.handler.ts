import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { CreateDiscoveryJobCommand } from '../commands/CreateDiscoveryJob.command';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';
import { DiscoveryJobItem } from '../../presentation/dto/response.dto';

@CommandHandler(CreateDiscoveryJobCommand)
export class CreateDiscoveryJobHandler
  implements ICommandHandler<CreateDiscoveryJobCommand>
{
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  execute(command: CreateDiscoveryJobCommand): Promise<DiscoveryJobItem> {
    return this.repo.createDiscoveryJob(command.input);
  }
}
