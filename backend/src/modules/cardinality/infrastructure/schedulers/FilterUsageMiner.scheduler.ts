import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { FilterUsageMinerService } from '../../application/services/FilterUsageMiner.service';

/**
 * Cardinality Wave 2 — Filter-usage miner scheduler.
 *
 * Runs hourly to mine the previous fully-elapsed hour of `system.query_log`
 * into `filter_usage_stats` (column statistics only). Follows the repo's
 * scheduled-ClickHouse-job pattern (see RetentionEnforcementScheduler). Gated
 * by `CARDINALITY_MINER_ENABLED` (default true).
 */
@Injectable()
export class FilterUsageMinerScheduler {
  private readonly logger = new Logger(FilterUsageMinerScheduler.name);
  private readonly isEnabled: boolean;

  constructor(
    private readonly miner: FilterUsageMinerService,
    private readonly configService: ConfigService,
  ) {
    this.isEnabled = this.configService.get<boolean>('CARDINALITY_MINER_ENABLED', true);
  }

  @Cron(CronExpression.EVERY_HOUR)
  async handleHourlyMine(): Promise<void> {
    if (!this.isEnabled) {
      this.logger.debug('Filter-usage miner is disabled');
      return;
    }

    const startTime = Date.now();
    try {
      const result = await this.miner.minePreviousHour();
      if (result.skipped) {
        this.logger.debug(`Interval ${result.interval} already mined`);
        return;
      }
      this.logger.log(
        `Filter-usage mine complete: ${result.rowsWritten} rows for ${result.interval} ` +
          `in ${Date.now() - startTime}ms`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(`Filter-usage mine failed: ${message}`, stack);
    }
  }
}
