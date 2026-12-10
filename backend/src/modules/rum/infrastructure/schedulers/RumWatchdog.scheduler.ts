import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { RumWatchdogService } from '../../application/services/RumWatchdog.service';

/**
 * RUM Wave 8 — Watchdog scheduler.
 *
 * Runs the RUM anomaly sweep on a fixed cadence over every active `rum_apps`
 * row (error-rate spike / vitals regression / traffic-drop + no-data), raising
 * alerts through the existing AlertTriggeredEvent pipeline. Follows the repo's
 * scheduled-ClickHouse-job pattern (FilterUsageMinerScheduler / the retention +
 * alert-evaluation schedulers). Gated by `RUM_WATCHDOG_ENABLED` (default false).
 */
@Injectable()
export class RumWatchdogScheduler {
  private readonly logger = new Logger(RumWatchdogScheduler.name);
  private readonly isEnabled: boolean;
  private isRunning = false;

  constructor(
    private readonly watchdog: RumWatchdogService,
    private readonly configService: ConfigService,
  ) {
    this.isEnabled = this.configService.get<boolean>(
      'RUM_WATCHDOG_ENABLED',
      false,
    );
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async handleSweep(): Promise<void> {
    if (!this.isEnabled) {
      this.logger.debug('RUM watchdog is disabled');
      return;
    }
    if (this.isRunning) {
      this.logger.warn('RUM watchdog sweep still running; skipping this tick');
      return;
    }

    this.isRunning = true;
    const startTime = Date.now();
    try {
      const result = await this.watchdog.runSweep();
      this.logger.log(
        `RUM watchdog sweep complete: ${result.alerts} alert(s) across ` +
          `${result.apps} active app(s) in ${Date.now() - startTime}ms`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(`RUM watchdog sweep failed: ${message}`, stack);
    } finally {
      this.isRunning = false;
    }
  }
}
