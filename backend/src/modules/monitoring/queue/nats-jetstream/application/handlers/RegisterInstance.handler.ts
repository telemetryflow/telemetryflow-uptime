import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, BadRequestException, Logger } from '@nestjs/common';
import { RegisterInstanceCommand } from '../commands/RegisterInstance.command';
import {
  NATS_JETSTREAM_INSTANCE_REPOSITORY,
  INatsJetstreamInstanceRepository,
} from '../../domain/repositories';
import { NatsJetstreamInstance } from '../../domain/aggregates/NatsJetstreamInstance';

@CommandHandler(RegisterInstanceCommand)
export class RegisterInstanceHandler
  implements ICommandHandler<RegisterInstanceCommand, NatsJetstreamInstance>
{
  private readonly logger = new Logger(RegisterInstanceHandler.name);

  constructor(
    @Inject(NATS_JETSTREAM_INSTANCE_REPOSITORY)
    private readonly instanceRepo: INatsJetstreamInstanceRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RegisterInstanceCommand): Promise<NatsJetstreamInstance> {
    const existing = await this.instanceRepo.findByName(
      command.organizationId,
      command.name,
    );
    if (existing) {
      throw new BadRequestException(
        `A NATS JetStream instance with name '${command.name}' already exists in this organization`,
      );
    }

    const instance = NatsJetstreamInstance.register({
      name: command.name,
      connectionConfig: command.connectionConfig,
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
      metadata: command.metadata,
    });

    const saved = await this.instanceRepo.save(instance);

    for (const event of saved.getDomainEvents()) {
      this.eventBus.publish(event);
    }
    saved.clearDomainEvents();

    this.logger.log(
      `Registered NATS JetStream instance '${command.name}' (id=${saved.id.toString()})`,
    );

    return saved;
  }
}
