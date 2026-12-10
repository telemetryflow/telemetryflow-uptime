/**
 * BaselineRefresh Scheduler
 * Runs every hour to recompute baselines for stale/pending detection rules
 */
import { Injectable, Logger, Inject } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';
import { BaselineComputationService } from '../../application/services/BaselineComputation.service';

@Injectable()
export class BaselineRefreshScheduler {
  private readonly logger = new Logger(BaselineRefreshScheduler.name);
  private running = false;

  constructor(
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
    private readonly baselineService: BaselineComputationService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async refresh(): Promise<void> {
    if (this.running) return;
    this.running = true;

    try {
      const staleRules = await this.ruleRepo.findStaleBaselines();
      if (staleRules.length === 0) return;

      this.logger.log(`Refreshing baselines for ${staleRules.length} rules`);

      for (const rule of staleRules) {
        try {
          await this.baselineService.computeBaseline(rule);
          rule.updateBaseline('ready');
          await this.ruleRepo.update(rule);
          this.logger.debug(`Baseline refreshed for rule ${rule.id}`);
        } catch (err) {
          this.logger.warn(
            `Failed to refresh baseline for rule ${rule.id}: ${err instanceof Error ? err.message : String(err)}`,
          );
          rule.markError(err instanceof Error ? err.message : 'Baseline refresh error');
          await this.ruleRepo.update(rule);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
