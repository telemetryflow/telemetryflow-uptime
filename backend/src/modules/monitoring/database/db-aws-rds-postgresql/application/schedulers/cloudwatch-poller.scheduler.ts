import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { IngestCloudwatchMetricsCommand } from '../commands/ingest-cloudwatch-metrics.command';

@Injectable()
export class CloudwatchPollerScheduler {
  private readonly logger = new Logger(CloudwatchPollerScheduler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
  ) {}

  @Cron('*/60 * * * * *')
  async pollCloudwatchMetrics(): Promise<void> {
    try {
      // TODO: Add distributed lock via Redis to prevent duplicate polling
      const enabledInstances = await this.instanceRepo.findAllActive();

      if (enabledInstances.length === 0) {
        return;
      }

      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 60_000); // last 60 seconds

      // Batch by credential to share AWS client
      const byCredential = new Map<string, typeof enabledInstances>();
      for (const instance of enabledInstances) {
        if (!byCredential.has(instance.credentialId)) {
          byCredential.set(instance.credentialId, []);
        }
        byCredential.get(instance.credentialId)!.push(instance);
      }

      for (const [credentialId, instances] of byCredential) {
        for (const instance of instances) {
          try {
            await this.commandBus.execute(
              new IngestCloudwatchMetricsCommand(
                instance.id,
                instance.organizationId,
                startTime,
                endTime,
              ),
            );
          } catch (error) {
            this.logger.warn(
              `CloudWatch poll failed for '${instance.dbInstanceIdentifier}': ${error.message}`,
            );
          }
        }
      }
    } catch (error) {
      this.logger.error(`CloudWatch poller error: ${error.message}`, error.stack);
    }
  }
}
