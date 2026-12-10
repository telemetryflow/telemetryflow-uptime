import { getDefaultOrgId } from "@/shared/utils/org-resolver";
import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { TsdbMetricsRepository } from "../infrastructure/persistence/repositories/TsdbMetricsRepository";
import { TsdbInstanceRepository } from "../infrastructure/persistence/repositories/TsdbInstanceRepository";

@Injectable()
export class TsdbAlertEvaluationScheduler {
  private readonly logger = new Logger(TsdbAlertEvaluationScheduler.name);

  constructor(
    private readonly metricsRepo: TsdbMetricsRepository,
    private readonly instanceRepo: TsdbInstanceRepository,
  ) {}

  @Cron(CronExpression.EVERY_10_MINUTES)
  async evaluateAlerts(): Promise<void> {
    this.logger.log("Evaluating TimescaleDB monitoring alert rules...");

    try {
      const { instances } = await this.instanceRepo.findAll(
        getDefaultOrgId(),
        { pageSize: 1000 },
      );

      for (const instance of instances) {
        if (instance.status === "offline") continue;

        // Check for compression backlog
        const compressionStats = await this.metricsRepo.queryCompressionStats(
          instance.id,
          instance.organizationId,
        );

        const uncompressedMetric = compressionStats.find((s) =>
          s.metricName?.includes("uncompressed_chunks"),
        );
        if (
          uncompressedMetric &&
          Number(uncompressedMetric.metricValue) > 100
        ) {
          this.logger.warn(
            `Compression backlog alert: ${uncompressedMetric.metricValue} uncompressed chunks on ${instance.name}`,
          );
        }

        // Check for failed jobs
        const jobs = await this.metricsRepo.queryJobs(
          instance.id,
          instance.organizationId,
        );
        for (const job of jobs) {
          if (job.lastRunStatus === "failed") {
            this.logger.warn(
              `Job failure alert: ${job.applicationName} failed on ${instance.name}`,
            );
          }
        }
      }
    } catch (error) {
      this.logger.error("Failed to evaluate alerts", error.stack);
    }
  }
}
