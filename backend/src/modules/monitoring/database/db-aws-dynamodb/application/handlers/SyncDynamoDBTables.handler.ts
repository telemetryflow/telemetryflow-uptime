import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { SyncDynamoDBTablesCommand } from '../commands/SyncDynamoDBTables.command';
import { DYNAMODB_TABLE_REPOSITORY, IDynamoDBTableRepository } from '../../domain/repositories/IDynamoDBTableRepository';
import { DynamoDBApiClient } from '../../infrastructure/clients/dynamodb-api.client';
import { DynamoDBTable } from '../../domain/aggregates/DynamoDBTable';

@CommandHandler(SyncDynamoDBTablesCommand)
export class SyncDynamoDBTablesHandler implements ICommandHandler<SyncDynamoDBTablesCommand> {
  private readonly logger = new Logger(SyncDynamoDBTablesHandler.name);

  constructor(
    @Inject(DYNAMODB_TABLE_REPOSITORY) private readonly tableRepo: IDynamoDBTableRepository,
    private readonly dynamodbClient: DynamoDBApiClient,
  ) {}

  async execute(command: SyncDynamoDBTablesCommand): Promise<{ synced: number; added: number; removed: number }> {
    const config = {
      region: command.region,
      accessKeyId: command.accessKeyId,
      secretAccessKey: command.secretAccessKey,
      roleArn: command.roleArn,
    };

    const remoteTables = await this.dynamodbClient.listTables(config);
    const existingTables = await this.tableRepo.findByInstance(command.instanceId);
    const existingMap = new Map(existingTables.map((t) => [`${t.region}:${t.name}`, t]));

    let added = 0;
    let removed = 0;

    for (const tableName of remoteTables) {
      const key = `${command.region}:${tableName}`;
      if (!existingMap.has(key)) {
        const desc = await this.dynamodbClient.describeTable(config, tableName);
        const table = DynamoDBTable.register({
          name: tableName,
          instanceId: command.instanceId,
          region: command.region,
          tableArn: desc?.TableArn,
          tableStatus: desc?.TableStatus ?? 'ACTIVE',
          billingMode: desc?.BillingModeSummary?.BillingMode ?? 'PAY_PER_REQUEST',
          tableClass: (desc?.TableClassSummary?.TableClass as string) ?? 'STANDARD',
          itemCount: Number(desc?.ItemCount ?? 0),
          sizeBytes: Number(desc?.TableSizeBytes ?? 0),
          keySchema: (desc?.KeySchema ?? []) as unknown as Record<string, unknown>[],
          attributeDefinitions: (desc?.AttributeDefinitions ?? []) as unknown as Record<string, unknown>[],
          gsiConfig: (desc?.GlobalSecondaryIndexes ?? []) as Record<string, unknown>[],
          lsiConfig: (desc?.LocalSecondaryIndexes ?? []) as Record<string, unknown>[],
          replicaRegions: [],
          autoScalingConfig: {},
          streamEnabled: desc?.StreamSpecification?.StreamEnabled ?? false,
          streamArn: desc?.LatestStreamArn,
          streamViewType: desc?.StreamSpecification?.StreamViewType,
          sseEnabled: desc?.SSEDescription?.Status === 'ENABLED',
          pointInTimeRecovery: false,
          ttlEnabled: false,
          tags: {},
          provider: 'aws-dynamodb',
          organizationId: command.organizationId,
        });
        await this.tableRepo.save(table);
        added++;
      } else {
        existingMap.delete(key);
      }
    }

    for (const [, table] of existingMap) {
      if (table.region === command.region && !table.isDeregistered()) {
        await this.tableRepo.softDelete(table.id);
        removed++;
      }
    }

    this.logger.log(`Synced ${remoteTables.length} tables: ${added} added, ${removed} removed`);
    return { synced: remoteTables.length, added, removed };
  }
}
