import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, NotFoundException, Logger } from '@nestjs/common';
import { DeregisterInstanceCommand } from '../commands/DeregisterInstance.command';
import {
  DATABASE_INSTANCE_REPOSITORY,
  IDatabaseInstanceRepository,
} from '../../domain/repositories';

@CommandHandler(DeregisterInstanceCommand)
export class DeregisterInstanceHandler
  implements ICommandHandler<DeregisterInstanceCommand, void>
{
  private readonly logger = new Logger(DeregisterInstanceHandler.name);

  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: DeregisterInstanceCommand): Promise<void> {
    // 1. Find existing instance
    const instance = await this.instanceRepo.findById(
      command.instanceId,
      command.organizationId,
    );
    if (!instance) {
      throw new NotFoundException(
        `PostgreSQL instance '${command.instanceId}' not found`,
      );
    }

    // 2. Soft-delete via aggregate method (raises InstanceDeregistered event)
    instance.deregister();

    // 3. Persist the soft-deleted state
    await this.instanceRepo.save(instance);

    // 4. Publish domain events
    const events = instance.getDomainEvents();
    for (const event of events) {
      this.eventBus.publish(event);
    }
    instance.clearDomainEvents();

    this.logger.log(
      `Deregistered PostgreSQL instance '${instance.name}' (id=${command.instanceId})`,
    );
  }
}
