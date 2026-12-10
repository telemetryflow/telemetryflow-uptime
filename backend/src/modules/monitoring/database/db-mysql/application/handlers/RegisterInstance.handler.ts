import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { v4 as uuidv4 } from 'uuid';
import { RegisterInstanceCommand } from '../commands/RegisterInstance.command';
import { DatabaseInstanceRepository } from '../../infrastructure/persistence/repositories/DatabaseInstanceRepository';
import { PasswordEncryptionService } from '../services/PasswordEncryption.service';
import { DatabaseInstance } from '../../domain/aggregates/DatabaseInstance';
import { DatabaseType } from '../../domain/value-objects/DatabaseType';

@CommandHandler(RegisterInstanceCommand)
export class RegisterInstanceHandler implements ICommandHandler<RegisterInstanceCommand> {
  constructor(
    private readonly instanceRepo: DatabaseInstanceRepository,
    private readonly encryptionService: PasswordEncryptionService,
  ) {}

  async execute(cmd: RegisterInstanceCommand): Promise<DatabaseInstance> {
    const instance = DatabaseInstance.register({
      id: uuidv4(),
      name: cmd.name,
      displayName: cmd.displayName,
      type: cmd.type as DatabaseType,
      host: cmd.host,
      port: cmd.port,
      username: cmd.username,
      tlsEnabled: cmd.tlsEnabled,
      databaseName: cmd.databaseName,
      tags: cmd.tags,
      collectionIntervalSeconds: cmd.collectionIntervalSeconds,
      queryAnalyticsEnabled: cmd.queryAnalyticsEnabled,
      schemaMonitoringEnabled: cmd.schemaMonitoringEnabled,
      includeDatabases: cmd.includeDatabases,
      excludeDatabases: cmd.excludeDatabases,
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId,
      tenantId: cmd.tenantId,
    });
    return this.instanceRepo.save(instance);
  }
}
