import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { DeregisterInstanceCommand } from "../commands/DeregisterInstance.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import {
  IInventoryEventRepository,
  INVENTORY_EVENT_REPOSITORY,
} from "../../domain/repositories/IInventoryEventRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";
import { InstanceDeregisteredEvent } from "../../domain/events/InstanceDeregistered.event";

@CommandHandler(DeregisterInstanceCommand)
export class DeregisterInstanceHandler implements ICommandHandler<DeregisterInstanceCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(INVENTORY_EVENT_REPOSITORY)
    private readonly eventRepo: IInventoryEventRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(cmd: DeregisterInstanceCommand) {
    const instance = await this.repo.findById(
      DatabaseInstanceId.create(cmd.instanceId),
    );
    if (!instance || instance.organizationId !== cmd.organizationId) {
      throw new NotFoundException("Instance not found");
    }

    await this.repo.softDelete(DatabaseInstanceId.create(cmd.instanceId));

    await this.eventRepo.insert({
      timestamp: new Date(),
      eventType: "deregistered",
      instanceId: instance.id.value,
      instanceType: instance.type,
      instanceName: instance.name,
      actor: "manual",
      organizationId: cmd.organizationId,
    });

    this.eventBus.publish(
      new InstanceDeregisteredEvent(instance.id.value, instance.type),
    );
  }
}
