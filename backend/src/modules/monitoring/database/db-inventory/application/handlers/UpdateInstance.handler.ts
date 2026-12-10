import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { UpdateInstanceCommand } from "../commands/UpdateInstance.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import {
  IInventoryEventRepository,
  INVENTORY_EVENT_REPOSITORY,
} from "../../domain/repositories/IInventoryEventRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";
import { InstanceConfigUpdatedEvent } from "../../domain/events/InstanceConfigUpdated.event";
import { CredentialEncryptionService } from "../services/CredentialEncryption.service";

@CommandHandler(UpdateInstanceCommand)
export class UpdateInstanceHandler implements ICommandHandler<UpdateInstanceCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(INVENTORY_EVENT_REPOSITORY)
    private readonly eventRepo: IInventoryEventRepository,
    private readonly encryption: CredentialEncryptionService,
    private readonly eventBus: EventBus,
  ) {}

  async execute(cmd: UpdateInstanceCommand) {
    const instance = await this.repo.findById(
      DatabaseInstanceId.create(cmd.instanceId),
    );
    if (!instance || instance.organizationId !== cmd.organizationId) {
      throw new NotFoundException("Instance not found");
    }

    const changedFields: string[] = [];
    const updates: Record<string, unknown> = {};

    if (cmd.name !== undefined) {
      updates["name"] = cmd.name;
      changedFields.push("name");
    }
    if (cmd.displayName !== undefined) {
      updates["displayName"] = cmd.displayName;
      changedFields.push("displayName");
    }
    if (cmd.host !== undefined) {
      updates["host"] = cmd.host;
      changedFields.push("host");
    }
    if (cmd.port !== undefined) {
      updates["port"] = cmd.port;
      changedFields.push("port");
    }
    if (cmd.databaseName !== undefined) {
      updates["databaseName"] = cmd.databaseName;
      changedFields.push("databaseName");
    }
    if (cmd.provider !== undefined) {
      updates["provider"] = cmd.provider;
      changedFields.push("provider");
    }
    if (cmd.environment !== undefined) {
      updates["environment"] = cmd.environment;
      changedFields.push("environment");
    }
    if (cmd.region !== undefined) {
      updates["region"] = cmd.region;
      changedFields.push("region");
    }
    if (cmd.collectionConfig !== undefined) {
      updates["collectionConfig"] = cmd.collectionConfig;
      changedFields.push("collectionConfig");
    }
    if (cmd.connectionConfig !== undefined) {
      updates["connectionConfig"] = this.encryptCredentials(
        cmd.connectionConfig,
      );
      changedFields.push("connectionConfig");
    }

    instance.update(updates as any);
    await this.repo.save(instance);

    await this.eventRepo.insert({
      timestamp: new Date(),
      eventType: "config_updated",
      instanceId: instance.id.value,
      instanceType: instance.type,
      instanceName: instance.name,
      actor: "manual",
      details: changedFields.join(","),
      organizationId: cmd.organizationId,
    });

    this.eventBus.publish(
      new InstanceConfigUpdatedEvent(instance.id.value, changedFields),
    );
    return { id: instance.id.value };
  }

  private encryptCredentials(
    config: Record<string, unknown>,
  ): Record<string, unknown> {
    const result = { ...config };
    for (const field of [
      "password",
      "secretAccessKey",
      "apiSecret",
      "apiKey",
    ]) {
      if (
        result[field] &&
        typeof result[field] === "string" &&
        result[field] !== "***"
      ) {
        result[field] = this.encryption.encrypt(result[field] as string);
      }
    }
    return result;
  }
}
