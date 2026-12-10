import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { UpdateInstanceStatusCommand } from "../commands/UpdateInstanceStatus.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import {
  IInventoryEventRepository,
  INVENTORY_EVENT_REPOSITORY,
} from "../../domain/repositories/IInventoryEventRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";
import { InstanceStatusChangedEvent } from "../../domain/events/InstanceStatusChanged.event";
import { InstanceMaintenanceStartedEvent } from "../../domain/events/InstanceMaintenanceStarted.event";

@CommandHandler(UpdateInstanceStatusCommand)
export class UpdateInstanceStatusHandler implements ICommandHandler<UpdateInstanceStatusCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(INVENTORY_EVENT_REPOSITORY)
    private readonly eventRepo: IInventoryEventRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(cmd: UpdateInstanceStatusCommand) {
    const instance = await this.repo.findById(
      DatabaseInstanceId.create(cmd.instanceId),
    );
    if (!instance || instance.organizationId !== cmd.organizationId) {
      throw new NotFoundException("Instance not found");
    }

    const oldStatus = instance.status;

    if (cmd.status === "maintenance") {
      instance.startMaintenance(cmd.maintenanceUntil);
      this.eventBus.publish(
        new InstanceMaintenanceStartedEvent(
          instance.id.value,
          cmd.maintenanceUntil,
        ),
      );
    } else {
      instance.update({ status: cmd.status as any });
      this.eventBus.publish(
        new InstanceStatusChangedEvent(
          instance.id.value,
          instance.type,
          oldStatus,
          cmd.status,
          "manual",
        ),
      );
    }

    await this.repo.save(instance);

    await this.eventRepo.insert({
      timestamp: new Date(),
      eventType: "status_changed",
      instanceId: instance.id.value,
      instanceType: instance.type,
      instanceName: instance.name,
      actor: "manual",
      oldValue: oldStatus,
      newValue: cmd.status,
      organizationId: cmd.organizationId,
    });

    return { id: instance.id.value };
  }
}
