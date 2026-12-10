import { getDefaultOrgId } from "@/shared/utils/org-resolver";
import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { TsdbInstanceRepository } from "../infrastructure/persistence/repositories/TsdbInstanceRepository";

@Injectable()
export class StaleTsdbInstanceDetectorScheduler {
  private readonly logger = new Logger(StaleTsdbInstanceDetectorScheduler.name);

  constructor(private readonly instanceRepo: TsdbInstanceRepository) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async detectStaleInstances(): Promise<void> {
    this.logger.log("Checking for stale TimescaleDB instances...");

    try {
      const { instances } = await this.instanceRepo.findAll(
        getDefaultOrgId(),
        { pageSize: 1000 },
      );

      const staleThreshold = new Date(Date.now() - 5 * 60 * 1000); // 5 min

      for (const instance of instances) {
        if (instance.status === "offline") continue;

        const lastSeen = instance.lastSeenAt ? new Date(instance.lastSeenAt) : null;
        if (!lastSeen || lastSeen < staleThreshold) {
          await this.instanceRepo.updateStatus(instance.id, "offline");
          this.logger.warn(`Marked instance ${instance.name} (${instance.id}) as offline`);
        }
      }
    } catch (error) {
      this.logger.error("Failed to check stale instances", error.stack);
    }
  }
}
