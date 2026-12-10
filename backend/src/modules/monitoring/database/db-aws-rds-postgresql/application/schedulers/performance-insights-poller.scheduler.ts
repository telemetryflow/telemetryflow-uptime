import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { IngestPerformanceInsightsCommand } from '../commands/ingest-performance-insights.command';

@Injectable()
export class PerformanceInsightsPollerScheduler {
  private readonly logger = new Logger(PerformanceInsightsPollerScheduler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
  ) {}

  @Cron('*/60 * * * * *')
  async pollPerformanceInsights(): Promise<void> {
    try {
      // TODO: Add distributed lock via Redis
      const enabledInstances = await this.instanceRepo.findAllActive();

      const piInstances = enabledInstances.filter(
        (i) => i.performanceInsightsEnabled === true,
      );

      if (piInstances.length === 0) {
        return;
      }

      for (const instance of piInstances) {
        try {
          await this.commandBus.execute(
            new IngestPerformanceInsightsCommand(
              instance.id,
              instance.organizationId,
            ),
          );
        } catch (error) {
          this.logger.warn(
            `Performance Insights poll failed for '${instance.dbInstanceIdentifier}': ${error.message}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(`Performance Insights poller error: ${error.message}`, error.stack);
    }
  }
}
