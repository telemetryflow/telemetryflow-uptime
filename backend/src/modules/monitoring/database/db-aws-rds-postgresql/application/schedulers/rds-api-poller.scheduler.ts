import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RefreshInstanceMetadataCommand } from '../commands/refresh-instance-metadata.command';
import { IngestRdsEventsCommand } from '../commands/ingest-rds-events.command';

@Injectable()
export class RdsApiPollerScheduler {
  private readonly logger = new Logger(RdsApiPollerScheduler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
  ) {}

  /**
   * Every 5 minutes: refresh instance metadata and ingest RDS events.
   * Detects status transitions, storage autoscaling, pending maintenance,
   * version changes, and transaction ID wraparound risk.
   */
  @Cron('*/300 * * * * *')
  async pollRdsApi(): Promise<void> {
    try {
      // TODO: Add distributed lock via Redis
      const enabledInstances = await this.instanceRepo.findAllActive();

      if (enabledInstances.length === 0) {
        return;
      }

      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 300_000); // last 5 minutes

      for (const instance of enabledInstances) {
        // Refresh metadata from AWS RDS API
        try {
          const result = await this.commandBus.execute(
            new RefreshInstanceMetadataCommand(
              instance.id,
              instance.organizationId,
            ),
          );

          if (result.changesDetected?.length > 0) {
            this.logger.log(
              `Instance '${instance.dbInstanceIdentifier}' changes: ${result.changesDetected.join(', ')}`,
            );
          }
        } catch (error) {
          this.logger.warn(
            `RDS metadata refresh failed for '${instance.dbInstanceIdentifier}': ${error.message}`,
          );
        }

        // Ingest RDS events
        try {
          await this.commandBus.execute(
            new IngestRdsEventsCommand(
              instance.id,
              instance.organizationId,
              startTime,
              endTime,
            ),
          );
        } catch (error) {
          this.logger.warn(
            `RDS events poll failed for '${instance.dbInstanceIdentifier}': ${error.message}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(`RDS API poller error: ${error.message}`, error.stack);
    }
  }
}
