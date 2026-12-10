import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, NotFoundException, Logger } from '@nestjs/common';
import { UpdateInstanceCommand } from '../commands/UpdateInstance.command';
import {
  DATABASE_INSTANCE_REPOSITORY,
  IDatabaseInstanceRepository,
} from '../../domain/repositories';
import { DatabaseInstance } from '../../domain/aggregates/DatabaseInstance';
import { EncryptionAdapter } from '../../infrastructure/services/EncryptionAdapter';

@CommandHandler(UpdateInstanceCommand)
export class UpdateInstanceHandler
  implements ICommandHandler<UpdateInstanceCommand, DatabaseInstance>
{
  private readonly logger = new Logger(UpdateInstanceHandler.name);

  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    private readonly encryption: EncryptionAdapter,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateInstanceCommand): Promise<DatabaseInstance> {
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

    // 2. Validate ownership (findById already scopes by organizationId)

    // 3. Update simple fields
    if (command.name !== undefined) {
      instance.name = command.name;
    }
    if (command.displayName !== undefined) {
      instance.displayName = command.displayName;
    }
    if (command.provider !== undefined) {
      instance.provider = command.provider;
    }
    if (command.region !== undefined) {
      instance.region = command.region;
    }

    // 4. Rebuild connection config if any connection field is provided
    const hasConnectionChanges =
      command.host !== undefined ||
      command.port !== undefined ||
      command.user !== undefined ||
      command.password !== undefined ||
      command.dbname !== undefined ||
      command.sslmode !== undefined ||
      command.sslConfig !== undefined;

    if (hasConnectionChanges) {
      const currentConfig = instance.connectionConfig.toObject();
      const encryptedPassword = command.password
        ? this.encryption.encrypt(command.password)
        : currentConfig.encryptedPassword;

      instance.updateConfig({
        connectionConfig: {
          host: command.host ?? currentConfig.host,
          port: command.port ?? currentConfig.port,
          username: command.user ?? currentConfig.username,
          encryptedPassword,
          databaseName: command.dbname ?? currentConfig.databaseName,
          tlsEnabled:
            command.sslmode !== undefined
              ? command.sslmode !== 'disable'
              : currentConfig.tlsEnabled,
          sslMode:
            (command.sslmode as 'disable' | 'require' | 'verify-ca' | 'verify-full' | undefined) ??
            currentConfig.sslMode,
          tlsCaCert:
            command.sslConfig?.tlsCaCert ?? currentConfig.tlsCaCert,
          tlsClientCert:
            command.sslConfig?.tlsClientCert ?? currentConfig.tlsClientCert,
          tlsClientKey:
            command.sslConfig?.tlsClientKey ?? currentConfig.tlsClientKey,
          connectTimeoutSeconds: currentConfig.connectTimeoutSeconds,
          maxPoolSize: currentConfig.maxPoolSize,
        },
      });
    }

    // 5. Update collection config if provided
    if (command.collectionConfig !== undefined) {
      instance.updateConfig({
        collectionConfig: command.collectionConfig,
      });
    }

    // 6. Update metadata fields
    if (command.workspaceId !== undefined) {
      (instance as { workspaceId: string }).workspaceId = command.workspaceId;
    }
    if (command.tenantId !== undefined) {
      (instance as { tenantId: string }).tenantId = command.tenantId;
    }

    instance.updatedAt = new Date();

    // 7. Persist
    const saved = await this.instanceRepo.save(instance);

    // 8. Publish domain events
    const events = saved.getDomainEvents();
    for (const event of events) {
      this.eventBus.publish(event);
    }
    saved.clearDomainEvents();

    this.logger.log(
      `Updated PostgreSQL instance '${saved.name}' (id=${saved.id.toString()})`,
    );

    return saved;
  }
}
