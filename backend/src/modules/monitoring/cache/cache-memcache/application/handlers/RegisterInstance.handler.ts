import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, BadRequestException, Logger } from '@nestjs/common';
import { RegisterInstanceCommand } from '../commands/RegisterInstance.command';
import {
  CACHE_MEMCACHE_INSTANCE_REPOSITORY,
  ICacheMemcacheInstanceRepository,
} from '../../domain/repositories';
import { CacheInstance } from '../../domain/aggregates/CacheInstance';

@CommandHandler(RegisterInstanceCommand)
export class RegisterInstanceHandler
  implements ICommandHandler<RegisterInstanceCommand, CacheInstance>
{
  private readonly logger = new Logger(RegisterInstanceHandler.name);

  constructor(
    @Inject(CACHE_MEMCACHE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: ICacheMemcacheInstanceRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RegisterInstanceCommand): Promise<CacheInstance> {
    // 1. Validate uniqueness: no duplicate name within the organization
    const existing = await this.instanceRepo.findByName(
      command.organizationId,
      command.name,
    );
    if (existing) {
      throw new BadRequestException(
        `A Memcache instance with name '${command.name}' already exists in this organization`,
      );
    }

    // 2. Create aggregate via factory
    const instance = CacheInstance.register({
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
      `Registered Memcache instance '${command.name}' (id=${saved.id.toString()})`,
    );

    return saved;
  }
}
