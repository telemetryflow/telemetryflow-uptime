import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { DeleteSensorCommand } from '../commands/DeleteSensor.command';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@CommandHandler(DeleteSensorCommand)
export class DeleteSensorHandler implements ICommandHandler<DeleteSensorCommand> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(command: DeleteSensorCommand): Promise<{ id: string }> {
    const deleted = await this.repo.deleteSensor(command.id, command.organizationId);
    if (!deleted) {
      throw new NotFoundException(`Sensor ${command.id} not found`);
    }
    return { id: command.id };
  }
}
