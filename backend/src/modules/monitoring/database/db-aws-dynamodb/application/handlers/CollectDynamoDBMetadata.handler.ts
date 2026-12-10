import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { CollectDynamoDBMetadataCommand } from '../commands/CollectDynamoDBMetadata.command';
import { DYNAMODB_TABLE_REPOSITORY, IDynamoDBTableRepository } from '../../domain/repositories/IDynamoDBTableRepository';
import { DYNAMODB_METADATA_REPOSITORY, IDynamoDBMetadataRepository } from '../../domain/repositories/IDynamoDBMetadataRepository';
import { DynamoDBApiClient } from '../../infrastructure/clients/dynamodb-api.client';
import { v4 as uuidv4 } from 'uuid';

@CommandHandler(CollectDynamoDBMetadataCommand)
export class CollectDynamoDBMetadataHandler implements ICommandHandler<CollectDynamoDBMetadataCommand> {
  private readonly logger = new Logger(CollectDynamoDBMetadataHandler.name);

  constructor(
    @Inject(DYNAMODB_TABLE_REPOSITORY) private readonly tableRepo: IDynamoDBTableRepository,
    @Inject(DYNAMODB_METADATA_REPOSITORY) private readonly metadataRepo: IDynamoDBMetadataRepository,
    private readonly dynamodbClient: DynamoDBApiClient,
  ) {}

  async execute(command: CollectDynamoDBMetadataCommand): Promise<void> {
    const config = {
      region: command.region,
      accessKeyId: command.accessKeyId,
      secretAccessKey: command.secretAccessKey,
      roleArn: command.roleArn,
    };

    const desc = await this.dynamodbClient.describeTable(config, command.tableName);
    if (!desc) return;

    const backups = await this.dynamodbClient.describeContinuousBackups(config, command.tableName);
    const ttl = await this.dynamodbClient.describeTimeToLive(config, command.tableName);
    const autoScaling = await this.dynamodbClient.describeTableReplicaAutoScaling(config, command.tableName);
    const tags = await this.dynamodbClient.listTags(config, desc.TableArn ?? '');

    const existing = await this.tableRepo.findByInstanceAndName(command.instanceId, command.region, command.tableName);
    if (existing) {
      existing.updateFromAws({
        tableStatus: desc.TableStatus ?? existing.tableStatus,
        billingMode: desc.BillingModeSummary?.BillingMode ?? existing.billingMode,
        itemCount: Number(desc.ItemCount ?? existing.itemCount),
        sizeBytes: Number(desc.TableSizeBytes ?? existing.sizeBytes),
        keySchema: (desc.KeySchema ?? []) as unknown as Record<string, unknown>[],
        attributeDefinitions: (desc.AttributeDefinitions ?? []) as unknown as Record<string, unknown>[],
        gsiConfig: (desc.GlobalSecondaryIndexes ?? []) as Record<string, unknown>[],
        replicaRegions: (desc.Replicas ?? []) as Record<string, unknown>[],
        streamEnabled: desc.StreamSpecification?.StreamEnabled ?? existing.streamEnabled,
        streamArn: desc.LatestStreamArn ?? existing.streamArn,
        pointInTimeRecovery: backups?.PointInTimeRecoveryDescription?.PointInTimeRecoveryStatus === 'ENABLED',
        ttlEnabled: ttl?.TimeToLiveStatus === 'ENABLED',
        ttlAttribute: ttl?.AttributeName ?? existing.ttlAttribute,
        tags: Object.fromEntries((tags ?? []).map((t) => [t.Key, t.Value])) as Record<string, string>,
      });
      await this.tableRepo.save(existing);
    }

    await this.metadataRepo.insertSnapshot({
      snapshotId: uuidv4(),
      timestamp: new Date(),
      tenantId: existing?.tenantId ?? '',
      organizationId: command.organizationId,
      workspaceId: existing?.workspaceId ?? '',
      instanceId: command.instanceId,
      region: command.region,
      tableName: command.tableName,
      tableArn: desc.TableArn ?? '',
      tableStatus: desc.TableStatus ?? '',
      billingMode: desc.BillingModeSummary?.BillingMode ?? '',
      tableClass: desc.TableClassSummary?.TableClass ?? '',
      itemCount: Number(desc.ItemCount ?? 0),
      sizeBytes: Number(desc.TableSizeBytes ?? 0),
      keySchema: JSON.stringify(desc.KeySchema ?? []),
      attributeDefinitions: JSON.stringify(desc.AttributeDefinitions ?? []),
      gsiConfig: JSON.stringify(desc.GlobalSecondaryIndexes ?? []),
      lsiConfig: JSON.stringify(desc.LocalSecondaryIndexes ?? []),
      replicaRegions: JSON.stringify(desc.Replicas ?? []),
      autoScalingConfig: JSON.stringify(autoScaling ?? {}),
      streamEnabled: desc.StreamSpecification?.StreamEnabled ?? false,
      streamArn: desc.LatestStreamArn ?? '',
      streamViewType: desc.StreamSpecification?.StreamViewType ?? '',
      sseEnabled: desc.SSEDescription?.Status === 'ENABLED',
      pointInTimeRecovery: backups?.PointInTimeRecoveryDescription?.PointInTimeRecoveryStatus === 'ENABLED',
      ttlEnabled: ttl?.TimeToLiveStatus === 'ENABLED',
      ttlAttribute: ttl?.AttributeName ?? '',
      tags: JSON.stringify(Object.fromEntries((tags ?? []).map((t) => [t.Key, t.Value]))),
      version: Date.now(),
    });

    this.logger.log(`Collected metadata for ${command.tableName}`);
  }
}
