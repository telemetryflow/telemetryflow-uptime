import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { SubmitDiscoveryResultsCommand } from '../commands/SubmitDiscoveryResults.command';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';
import { SubmitDiscoveryResultsResponse } from '../../presentation/dto/response.dto';

@CommandHandler(SubmitDiscoveryResultsCommand)
export class SubmitDiscoveryResultsHandler
  implements ICommandHandler<SubmitDiscoveryResultsCommand>
{
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(
    command: SubmitDiscoveryResultsCommand,
  ): Promise<SubmitDiscoveryResultsResponse> {
    const result = await this.repo.submitDiscoveryResults(
      command.organizationId,
      command.jobId,
      command.input,
    );
    if (!result) throw new NotFoundException('Discovery job not found');
    return result;
  }
}
