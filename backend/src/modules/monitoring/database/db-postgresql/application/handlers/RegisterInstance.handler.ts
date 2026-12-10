import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, BadRequestException, Logger } from '@nestjs/common';
import { RegisterInstanceCommand } from '../commands/RegisterInstance.command';
import {
  DATABASE_INSTANCE_REPOSITORY,
  IDatabaseInstanceRepository,
} from '../../domain/repositories';
import { DatabaseInstance } from '../../domain/aggregates/DatabaseInstance';
import { EncryptionAdapter } from '../../infrastructure/services/EncryptionAdapter';
import { InstanceRegisteredEvent } from '../../domain/events';

@CommandHandler(RegisterInstanceCommand)
export class RegisterInstanceHandler
  implements ICommandHandler<RegisterInstanceCommand, DatabaseInstance>
{
  private readonly logger = new Logger(RegisterInstanceHandler.name);

  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    private readonly encryption: EncryptionAdapter,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RegisterInstanceCommand): Promise<DatabaseInstance> {
    // 1. Validate uniqueness: no duplicate name within the organization
    const existing = await this.instanceRepo.findByName(
      command.organizationId,
      command.name,
    );
    if (existing) {
      throw new BadRequestException(
        `A PostgreSQL instance with name '${command.name}' already exists in this organization`,
      );
    }

    // 2. Encrypt the plaintext password
    const encryptedPassword = command.password
      ? this.encryption.encrypt(command.password)
      : undefined;

    // 3. Build connection config props
    const connectionConfigProps = {
      host: command.host,
      port: command.port,
      username: command.user,
      encryptedPassword,
      databaseName: command.dbname,
      tlsEnabled: !!command.sslmode && command.sslmode !== 'disable',
      sslMode: command.sslmode as
        | 'disable'
        | 'require'
        | 'verify-ca'
        | 'verify-full'
        | undefined,
      tlsCaCert: command.sslConfig?.tlsCaCert,
      tlsClientCert: command.sslConfig?.tlsClientCert,
      tlsClientKey: command.sslConfig?.tlsClientKey,
    };

    // 4. Create aggregate via factory
    const instance = DatabaseInstance.register({
      name: command.name,
      displayName: command.displayName,
      connectionConfig: connectionConfigProps,
      collectionConfig: command.collectionConfig,
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
      provider: command.provider,
      region: command.region,
    });

    // 5. Persist
    const saved = await this.instanceRepo.save(instance);

    // 6. Publish domain events
    const events = saved.getDomainEvents();
    for (const event of events) {
      this.eventBus.publish(event);
    }
    saved.clearDomainEvents();

    this.logger.log(
      `Registered PostgreSQL instance '${command.name}' (id=${saved.id.toString()})`,
    );

    return saved;
  }
}
