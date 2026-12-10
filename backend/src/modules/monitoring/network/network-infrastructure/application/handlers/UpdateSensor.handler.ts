import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { UpdateSensorCommand } from '../commands/UpdateSensor.command';
import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';

@CommandHandler(UpdateSensorCommand)
export class UpdateSensorHandler implements ICommandHandler<UpdateSensorCommand> {
  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  async execute(command: UpdateSensorCommand): Promise<{ id: string }> {
    const result = await this.repo.updateSensor(
      command.id,
      command.organizationId,
      command.patch,
    );
    if (!result) {
      throw new NotFoundException(`Sensor ${command.id} not found`);
    }
    return result;
  }
}
