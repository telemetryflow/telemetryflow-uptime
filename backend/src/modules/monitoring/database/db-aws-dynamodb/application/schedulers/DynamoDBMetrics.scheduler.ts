import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { CollectDynamoDBMetricsCommand } from '../commands/CollectDynamoDBMetrics.command';

@Injectable()
export class DynamoDBMetricsScheduler {
  private readonly logger = new Logger(DynamoDBMetricsScheduler.name);

  constructor(private readonly commandBus: CommandBus) {}

  @Cron('*/60 * * * * *')
  async collectMetrics(): Promise<void> {
    this.logger.debug('DynamoDB metrics collection tick (placeholder - requires instance discovery)');
  }

  async collectForInstance(
    instanceId: string,
    organizationId: string,
    region: string,
    credentials?: { accessKeyId?: string; secretAccessKey?: string; roleArn?: string },
  ): Promise<number> {
    const result = await this.commandBus.execute(
      new CollectDynamoDBMetricsCommand(
        instanceId,
        organizationId,
        region,
        undefined,
        credentials?.accessKeyId,
        credentials?.secretAccessKey,
        credentials?.roleArn,
      ),
    );
    return result as number;
  }
}
