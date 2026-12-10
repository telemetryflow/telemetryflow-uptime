import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { IngestPgLogCommand } from '../commands/ingest-pg-log.command';

@Injectable()
export class PgLogPollerScheduler {
  private readonly logger = new Logger(PgLogPollerScheduler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
  ) {}

  /**
   * Every 5 minutes: download and parse PostgreSQL log files.
   * Tracks last-read marker per instance in Redis to avoid re-processing.
   */
  @Cron('*/300 * * * * *')
  async pollPgLogs(): Promise<void> {
    try {
      // TODO: Add distributed lock via Redis
      const enabledInstances = await this.instanceRepo.findAllActive();

      if (enabledInstances.length === 0) {
        return;
      }

      for (const instance of enabledInstances) {
        try {
          const result = await this.commandBus.execute(
            new IngestPgLogCommand(
              instance.id,
              instance.organizationId,
            ),
          );

          if (result.inserted > 0) {
            this.logger.log(
              `PG log poll for '${instance.dbInstanceIdentifier}': ${result.inserted} entries, ${result.slowQueriesDetected} slow queries`,
            );
          }
        } catch (error) {
          this.logger.warn(
            `PG log poll failed for '${instance.dbInstanceIdentifier}': ${error.message}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(`PG log poller error: ${error.message}`, error.stack);
    }
  }
}
