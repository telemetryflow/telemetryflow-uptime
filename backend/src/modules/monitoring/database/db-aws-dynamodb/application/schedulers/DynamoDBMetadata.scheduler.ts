import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { SyncDynamoDBTablesCommand } from '../commands/SyncDynamoDBTables.command';

@Injectable()
export class DynamoDBMetadataScheduler {
  private readonly logger = new Logger(DynamoDBMetadataScheduler.name);

  constructor(private readonly commandBus: CommandBus) {}

  @Cron('*/300 * * * * *')
  async syncMetadata(): Promise<void> {
    this.logger.debug('DynamoDB metadata sync tick (placeholder - requires instance discovery)');
  }

  async syncForInstance(
    instanceId: string,
    organizationId: string,
    region: string,
    credentials?: { accessKeyId?: string; secretAccessKey?: string; roleArn?: string },
  ) {
    return this.commandBus.execute(
      new SyncDynamoDBTablesCommand(
        instanceId,
        organizationId,
        region,
        credentials?.accessKeyId,
        credentials?.secretAccessKey,
        credentials?.roleArn,
      ),
    );
  }
}
