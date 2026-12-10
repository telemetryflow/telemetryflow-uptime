import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { DeregisterInstanceCommand } from '../commands/DeregisterInstance.command';
import { DatabaseInstanceRepository } from '../../infrastructure/persistence/repositories/DatabaseInstanceRepository';

@CommandHandler(DeregisterInstanceCommand)
export class DeregisterInstanceHandler implements ICommandHandler<DeregisterInstanceCommand> {
  constructor(private readonly instanceRepo: DatabaseInstanceRepository) {}

  async execute(cmd: DeregisterInstanceCommand): Promise<void> {
    await this.instanceRepo.softDelete(cmd.instanceId, cmd.organizationId);
  }
}
