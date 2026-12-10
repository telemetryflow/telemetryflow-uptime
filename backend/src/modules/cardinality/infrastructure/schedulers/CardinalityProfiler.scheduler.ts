import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { ConfigService } from "@nestjs/config";
import { CardinalityProfilerService } from "../../application/services/CardinalityProfiler.service";

/**
 * Cardinality Wave 1 — column-cardinality profiler scheduler.
 *
 * Runs the profiler every 6h to snapshot per-column uniqueness into
 * `cardinality_profiles` (the table the whole Explorer reads). Also runs ONCE
 * shortly after boot so a freshly deployed/seeded environment populates without
 * waiting up to 6h for the first cron. Gated by `CARDINALITY_PROFILER_ENABLED`
 * (default true). Mirrors FilterUsageMinerScheduler.
 */
@Injectable()
export class CardinalityProfilerScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(CardinalityProfilerScheduler.name);
  private readonly isEnabled: boolean;

  constructor(
    private readonly profiler: CardinalityProfilerService,
    private readonly configService: ConfigService,
  ) {
    this.isEnabled = this.configService.get<boolean>(
      "CARDINALITY_PROFILER_ENABLED",
      true,
    );
  }

  onApplicationBootstrap(): void {
    if (!this.isEnabled) return;
    // Best-effort, deferred + detached so it never blocks app startup.
    setTimeout(() => void this.run("bootstrap"), 15_000);
  }

  @Cron(CronExpression.EVERY_6_HOURS)
  async handleScheduledProfile(): Promise<void> {
    await this.run("cron");
  }

  private async run(trigger: string): Promise<void> {
    if (!this.isEnabled) {
      this.logger.debug("Cardinality profiler is disabled");
      return;
    }
    const startTime = Date.now();
    try {
      const result = await this.profiler.profileAll();
      this.logger.log(
        `Cardinality profile (${trigger}) complete: ${result.rowsWritten} rows ` +
          `(orgs=${result.orgs}, tables=${result.tables}) in ${Date.now() - startTime}ms`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(`Cardinality profile (${trigger}) failed: ${message}`, stack);
    }
  }
}
