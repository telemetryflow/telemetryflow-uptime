import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { IngestEnhancedMonitoringCommand } from '../commands/ingest-enhanced-monitoring.command';

@Injectable()
export class EnhancedMonitoringPollerScheduler {
  private readonly logger = new Logger(EnhancedMonitoringPollerScheduler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
  ) {}

  /**
   * Poll Enhanced Monitoring at 60s interval.
   * The actual Enhanced Monitoring interval per instance may be 1, 5, 10, 15, 30, or 60 seconds.
   * We poll every 60s and the EnhancedMonitoringService reads the latest data point available.
   * Instances without EM enabled are skipped in the handler.
   */
  @Cron('*/60 * * * * *')
  async pollEnhancedMonitoring(): Promise<void> {
    try {
      // TODO: Add distributed lock via Redis
      const enabledInstances = await this.instanceRepo.findAllActive();

      const emInstances = enabledInstances.filter(
        (i) => i.enhancedMonitoringEnabled === true,
      );

      if (emInstances.length === 0) {
        return;
      }

      for (const instance of emInstances) {
        try {
          await this.commandBus.execute(
            new IngestEnhancedMonitoringCommand(
              instance.id,
              instance.organizationId,
            ),
          );
        } catch (error) {
          this.logger.warn(
            `Enhanced Monitoring poll failed for '${instance.dbInstanceIdentifier}': ${error.message}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(`Enhanced Monitoring poller error: ${error.message}`, error.stack);
    }
  }
}
