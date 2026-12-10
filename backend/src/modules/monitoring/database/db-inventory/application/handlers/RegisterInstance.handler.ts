import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, BadRequestException, ConflictException } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { RegisterInstanceCommand } from "../commands/RegisterInstance.command";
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
import { TypeMetadataRegistryService } from "../services/TypeMetadataRegistry.service";
import { ConnectionConfigValidatorService } from "../services/ConnectionConfigValidator.service";
import { CredentialEncryptionService } from "../services/CredentialEncryption.service";

@CommandHandler(RegisterInstanceCommand)
export class RegisterInstanceHandler implements ICommandHandler<RegisterInstanceCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(INVENTORY_EVENT_REPOSITORY)
    private readonly eventRepo: IInventoryEventRepository,
    private readonly registry: TypeMetadataRegistryService,
    private readonly validator: ConnectionConfigValidatorService,
    private readonly encryption: CredentialEncryptionService,
    private readonly eventBus: EventBus,
  ) {}

  async execute(cmd: RegisterInstanceCommand) {
    if (!this.registry.getByType(cmd.type)) {
      throw new BadRequestException(`Unsupported database type: ${cmd.type}`);
    }

    const config = cmd.connectionConfig ?? {};
    const errors = this.validator.validate(cmd.type, config);
    if (errors.length > 0) {
      throw new BadRequestException({ errors });
    }

    const existing = await this.repo.findByHostPortDbType(
      cmd.organizationId,
      cmd.host,
      cmd.port,
      cmd.databaseName ?? "",
      cmd.type,
    );
    if (existing) {
      throw new ConflictException(
        "Instance with this host/port/database/type already exists",
      );
    }

    const encryptedConfig = this.encryptCredentials(config);
    const instance = DatabaseInstance.register({
      id: DatabaseInstanceId.create(uuidv4()),
      name: cmd.name,
      displayName: cmd.displayName,
      type: cmd.type as any,
      host: cmd.host,
      port: cmd.port,
      databaseName: cmd.databaseName,
      provider: (cmd.provider ?? "self-hosted") as any,
      region: cmd.region,
      environment: cmd.environment as any,
      connectionConfig: encryptedConfig as any,
      collectionConfig: cmd.collectionConfig as any,
      metadata: {},
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId,
      tenantId: cmd.tenantId,
    });

    if (cmd.tags?.length) {
      instance.replaceTags(cmd.tags);
    }

    try {
      await this.repo.save(instance);
    } catch (err: any) {
      // Catch DB unique constraint violations (soft-deleted rows still occupy the unique index)
      if (err?.code === '23505' || err?.message?.includes('duplicate key') || err?.message?.includes('unique constraint')) {
        throw new ConflictException(
          "Instance with this host/port/database/type already exists (possibly soft-deleted). Delete it permanently or use a different configuration.",
        );
      }
      throw err;
    }

    await this.eventRepo.insert({
      timestamp: new Date(),
      eventType: "registered",
      instanceId: instance.id.value,
      instanceType: instance.type,
      instanceName: instance.name,
      actor: "manual",
      newValue: instance.name,
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId,
    });

    this.eventBus.publish(
      new InstanceRegisteredEvent(
        instance.id.value,
        instance.type,
        instance.host,
        instance.port,
        "manual",
      ),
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
