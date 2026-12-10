import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, BadRequestException, Logger } from '@nestjs/common';
import { RegisterInstanceCommand } from '../commands/RegisterInstance.command';
import {
  QUEUE_CONFLUENT_KAFKA_INSTANCE_REPOSITORY,
  IQueueConfluentKafkaInstanceRepository,
} from '../../domain/repositories';
import { QueueInstance } from '../../domain/aggregates/QueueInstance';

@CommandHandler(RegisterInstanceCommand)
export class RegisterInstanceHandler
  implements ICommandHandler<RegisterInstanceCommand, QueueInstance>
{
  private readonly logger = new Logger(RegisterInstanceHandler.name);

  constructor(
    @Inject(QUEUE_CONFLUENT_KAFKA_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IQueueConfluentKafkaInstanceRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RegisterInstanceCommand): Promise<QueueInstance> {
    // 1. Validate uniqueness: no duplicate name within the organization
    const existing = await this.instanceRepo.findByName(
      command.organizationId,
      command.name,
    );
    if (existing) {
      throw new BadRequestException(
        `A Confluent Kafka instance with name '${command.name}' already exists in this organization`,
      );
    }

    // 2. Create aggregate via factory
    const instance = QueueInstance.register({
      name: command.name,
      connectionConfig: command.connectionConfig,
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
      metadata: command.metadata,
    });

    // 3. Persist
    const saved = await this.instanceRepo.save(instance);

    // 4. Publish domain events
    const events = saved.getDomainEvents();
    for (const event of events) {
      this.eventBus.publish(event);
    }
    saved.clearDomainEvents();

    this.logger.log(
      `Registered Confluent Kafka instance '${command.name}' (id=${saved.id.toString()})`,
    );

    return saved;
  }
}
