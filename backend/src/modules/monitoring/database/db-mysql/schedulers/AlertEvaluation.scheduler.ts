import { Injectable } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { MonitoringRuleRepository } from "../infrastructure/persistence/repositories/MonitoringRuleRepository";
import { MySQLMetricsRepository } from "../infrastructure/persistence/repositories/MySQLMetricsRepository";

@Injectable()
export class AlertEvaluationScheduler {
  constructor(
    private readonly ruleRepo: MonitoringRuleRepository,
    private readonly metricsRepo: MySQLMetricsRepository,
  ) {}

  @Cron("*/30 * * * * *")
  async evaluateRules(): Promise<void> {
    try {
      const rules = await this.ruleRepo.findAllActive();
      for (const rule of rules) {
        try {
          const summaries = await this.metricsRepo.getLatestMetrics(
            rule.organizationId,
            rule.instanceId,
            [rule.metricName],
          );
          const current = summaries[0]?.value;
          if (current !== undefined && rule.evaluate(current)) {
            // Rule triggered - would emit event or enqueue alert
          }
        } catch {}
      }
    } catch {}
  }
}
