import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { CreateSensorCommand } from '../commands/CreateSensor.command';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@CommandHandler(CreateSensorCommand)
export class CreateSensorHandler implements ICommandHandler<CreateSensorCommand> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  execute(command: CreateSensorCommand): Promise<{ id: string }> {
    return this.repo.createSensor(command.input);
  }
}
