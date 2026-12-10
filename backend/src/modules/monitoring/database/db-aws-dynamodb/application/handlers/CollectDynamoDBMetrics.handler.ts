import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { CollectDynamoDBMetricsCommand } from '../commands/CollectDynamoDBMetrics.command';
import { DYNAMODB_TABLE_REPOSITORY, IDynamoDBTableRepository } from '../../domain/repositories/IDynamoDBTableRepository';
import { DYNAMODB_METRICS_REPOSITORY, IDynamoDBMetricsRepository, DynamoDBMetricInsert } from '../../domain/repositories/IDynamoDBMetricsRepository';
import { CloudWatchDynamoDBClient } from '../../infrastructure/clients/cloudwatch-dynamodb.client';

@CommandHandler(CollectDynamoDBMetricsCommand)
export class CollectDynamoDBMetricsHandler implements ICommandHandler<CollectDynamoDBMetricsCommand> {
  private readonly logger = new Logger(CollectDynamoDBMetricsHandler.name);

  constructor(
    @Inject(DYNAMODB_TABLE_REPOSITORY) private readonly tableRepo: IDynamoDBTableRepository,
    @Inject(DYNAMODB_METRICS_REPOSITORY) private readonly metricsRepo: IDynamoDBMetricsRepository,
    private readonly cwClient: CloudWatchDynamoDBClient,
  ) {}

  async execute(command: CollectDynamoDBMetricsCommand): Promise<number> {
    const config = {
      region: command.region,
      accessKeyId: command.accessKeyId,
      secretAccessKey: command.secretAccessKey,
      roleArn: command.roleArn,
    };

    const tables = command.tableNames
      ? (await this.tableRepo.findByInstance(command.instanceId)).filter((t) => command.tableNames!.includes(t.name))
      : await this.tableRepo.findByInstance(command.instanceId);

    if (tables.length === 0) return 0;

    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 60000);
    const metrics = [
      'ConsumedReadCapacityUnits', 'ConsumedWriteCapacityUnits',
      'ProvisionedReadCapacityUnits', 'ProvisionedWriteCapacityUnits',
      'ReadThrottleEvents', 'WriteThrottleEvents',
      'SystemErrors', 'UserErrors',
      'SuccessfulRequestLatency', 'ReturnedItemCount',
    ];

    const cwData = await this.cwClient.getTableMetrics(
      config,
      tables.map((t) => t.name),
      metrics,
      startTime,
      endTime,
    );

    const inserts: DynamoDBMetricInsert[] = cwData.map((point) => ({
      timestamp: point.timestamp.toISOString(),
      tenantId: tables[0]?.tenantId ?? '',
      organizationId: command.organizationId,
      workspaceId: tables[0]?.workspaceId ?? '',
      instanceId: command.instanceId,
      region: command.region,
      tableName: point.tableName ?? '',
      metricName: `db.dynamodb.${this.toSnakeCase(point.metricName)}`,
      metricValue: point.value,
      metricStat: point.stat,
      collectedAt: point.timestamp.toISOString(),
    }));

    if (inserts.length > 0) {
      await this.metricsRepo.insertBatch(inserts);
    }

    this.logger.log(`Collected ${inserts.length} metric points for ${tables.length} tables`);
    return inserts.length;
  }

  private toSnakeCase(str: string): string {
    return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`).replace(/^_/, '');
  }
}
