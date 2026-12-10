import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { AgentRegisterInstanceCommand } from "../commands/AgentRegisterInstance.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import {
  IInventoryEventRepository,
  INVENTORY_EVENT_REPOSITORY,
} from "../../domain/repositories/IInventoryEventRepository";
import { DatabaseInstance } from "../../domain/aggregates/DatabaseInstance";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";
import { InstanceRegisteredEvent } from "../../domain/events/InstanceRegistered.event";
import { defaultCollectionConfig } from "../../domain/value-objects/CollectionConfig";

@CommandHandler(AgentRegisterInstanceCommand)
export class AgentRegisterInstanceHandler implements ICommandHandler<AgentRegisterInstanceCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(INVENTORY_EVENT_REPOSITORY)
    private readonly eventRepo: IInventoryEventRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(cmd: AgentRegisterInstanceCommand) {
    const existing = await this.repo.findByHostPortDbType(
      cmd.organizationId,
      cmd.host,
      cmd.port,
      cmd.databaseName ?? "",
      cmd.type,
    );

    if (existing) {
      existing.markOnline(cmd.version, cmd.metadata);
      if (cmd.agentId) existing.update({ agentId: cmd.agentId });
      await this.repo.save(existing);
      return { id: existing.id.value, created: false };
    }

    const instance = DatabaseInstance.register({
      id: DatabaseInstanceId.create(uuidv4()),
      name: `${cmd.type}-${cmd.host}-${cmd.port}`,
      type: cmd.type as any,
      host: cmd.host,
      port: cmd.port,
      databaseName: cmd.databaseName,
      version: cmd.version,
      provider: (cmd.provider ?? "self-hosted") as any,
      connectionConfig: {} as any,
      collectionConfig: defaultCollectionConfig(),
      metadata: cmd.metadata ?? {},
      agentId: cmd.agentId,
      organizationId: cmd.organizationId,
    });
    instance.markOnline(cmd.version, cmd.metadata);
    if (cmd.tags?.length) instance.replaceTags(cmd.tags);

    await this.repo.save(instance);

    await this.eventRepo.insert({
      timestamp: new Date(),
      eventType: "registered",
      instanceId: instance.id.value,
      instanceType: instance.type,
      instanceName: instance.name,
      actor: `agent:${cmd.agentId}`,
      organizationId: cmd.organizationId,
    });

    this.eventBus.publish(
      new InstanceRegisteredEvent(
        instance.id.value,
        instance.type,
        instance.host,
        instance.port,
        "agent",
      ),
    );
    return { id: instance.id.value, created: true };
  }
}
