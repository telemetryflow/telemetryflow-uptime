import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UpdateInstanceCommand } from '../commands/UpdateInstance.command';
import { DatabaseInstanceRepository } from '../../infrastructure/persistence/repositories/DatabaseInstanceRepository';

@CommandHandler(UpdateInstanceCommand)
export class UpdateInstanceHandler implements ICommandHandler<UpdateInstanceCommand> {
  constructor(private readonly instanceRepo: DatabaseInstanceRepository) {}

  async execute(cmd: UpdateInstanceCommand): Promise<void> {
    const instance = await this.instanceRepo.findById(cmd.instanceId, cmd.organizationId);
    if (!instance) throw new Error('Instance not found');
    instance.update({
      name: cmd.name,
      displayName: cmd.displayName,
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
    });
    await this.instanceRepo.save(instance);
  }
}
