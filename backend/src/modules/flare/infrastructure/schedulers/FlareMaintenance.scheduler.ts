import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { ConfigService } from "@nestjs/config";
import { FlareRetentionService } from "../../application/services/FlareRetentionService";
import { FlareScanService } from "../../application/services/FlareScanService";

/**
 * Background maintenance for flares (matches the RetentionEnforcementScheduler
 * pattern — `@nestjs/schedule` + a ConfigService enable flag):
 *  - daily retention sweep (soft-delete aged flares)
 *  - periodic async scan of pending (`received`) flares → scanned/quarantined
 *
 * Each job is independently toggle-able and fully error-isolated so a failure
 * never crashes the scheduler loop.
 */
@Injectable()
export class FlareMaintenanceScheduler {
  private readonly logger = new Logger(FlareMaintenanceScheduler.name);

  constructor(
    private readonly retention: FlareRetentionService,
    private readonly scan: FlareScanService,
    private readonly config: ConfigService,
  ) {}

  private enabled(key: string): boolean {
    const v = this.config.get(key);
    // Default ON; only an explicit "false" disables.
    return v === undefined || String(v).toLowerCase() !== "false";
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async handleRetention(): Promise<void> {
    if (!this.enabled("FLARE_RETENTION_SCHEDULER_ENABLED")) {
      return;
    }
    try {
      await this.retention.enforce();
    } catch (error) {
      this.logger.error(`flare retention failed: ${(error as Error).message}`);
    }
  }

  @Cron(CronExpression.EVERY_30_MINUTES)
  async handleScan(): Promise<void> {
    if (!this.enabled("FLARE_SCAN_SCHEDULER_ENABLED")) {
      return;
    }
    try {
      const r = await this.scan.scanPending(100);
      if (r.scanned > 0 || r.quarantined > 0) {
        this.logger.log(
          `flare scan: ${r.scanned} scanned, ${r.quarantined} quarantined`,
        );
      }
    } catch (error) {
      this.logger.error(`flare scan failed: ${(error as Error).message}`);
    }
  }
}
