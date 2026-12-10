import { Injectable, Logger, Inject } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { createHash } from "crypto";
import { COST_BUDGET_REPOSITORY, type ICostBudgetRepository } from "../../domain/repositories/ICostBudgetRepository";
import { COST_DATA_REPOSITORY, type ICostDataRepository } from "../../domain/repositories/ICostDataRepository";
import { ALERT_INSTANCE_REPOSITORY, type IAlertInstanceRepository } from "@/modules/alerting/domain/repositories/IAlertInstanceRepository";
import { AlertInstance } from "@/modules/alerting/domain/aggregates/AlertInstance";
import { AlertSeverity } from "@/modules/alerting/domain/value-objects";
import { BudgetTrackingService } from "../../application/services/BudgetTracking.service";
import type { CostBudget } from "../../domain/aggregates/CostBudget";

@Injectable()
export class BudgetEvaluationScheduler {
  private readonly logger = new Logger(BudgetEvaluationScheduler.name);
  private running = false;

  constructor(
    @Inject(COST_BUDGET_REPOSITORY) private readonly budgetRepo: ICostBudgetRepository,
    @Inject(COST_DATA_REPOSITORY) private readonly costDataRepo: ICostDataRepository,
    @Inject(ALERT_INSTANCE_REPOSITORY) private readonly alertRepo: IAlertInstanceRepository,
    private readonly budgetTracking: BudgetTrackingService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async evaluateAll(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const budgets = await this.budgetRepo.findActive();
      this.logger.debug(`BudgetEvaluation: evaluating ${budgets.length} active budgets`);

      for (const budget of budgets) {
        await this.evaluateBudget(budget);
      }

      await this.detectCostSpikes();
    } finally {
      this.running = false;
    }
  }

  private async evaluateBudget(budget: CostBudget): Promise<void> {
    try {
      const { spend, percentage, status } = await this.budgetTracking.evaluateBudget(budget);

      if (status === "ok") return;

      const dayFloor = Math.floor(Date.now() / 86400000);
      const fingerprint = this.budgetFingerprint(budget.organizationId, budget.id, status, dayFloor);
      const existing = await this.alertRepo.findByFingerprint(fingerprint);
      if (existing) return;

      const severity = status === "exceeded" || status === "critical" ? AlertSeverity.CRITICAL : AlertSeverity.WARNING;
      const alert = AlertInstance.create({
        alertRuleId: `budget-threshold-${budget.id}`,
        organizationId: budget.organizationId,
        severity,
        title: `Budget Alert: ${budget.name} (${percentage.toFixed(0)}% used)`,
        description: `Budget "${budget.name}" has reached ${percentage.toFixed(1)}% of its ${budget.currency} ${budget.amount.toFixed(2)} limit for the ${budget.period} period.`,
        currentValue: spend,
        threshold: budget.amount,
        labels: {
          provider: (budget.scope.providers ?? []).join(",") || "all",
          budget_period: budget.period,
          signal_type: "cost",
          threshold_type: status,
        },
        annotations: {
          budget_id: budget.id,
          currency: budget.currency,
          remaining_budget: (budget.amount - spend).toFixed(2),
        },
      });

      await this.alertRepo.save(alert);
      this.logger.log(`Budget alert created: ${budget.name} at ${percentage.toFixed(0)}% (${status})`);
    } catch (err: any) {
      this.logger.warn(`Budget evaluation failed for ${budget.id}: ${err.message}`);
    }
  }

  private async detectCostSpikes(): Promise<void> {
    try {
      const budgets = await this.budgetRepo.findActive();
      const seenOrgs = new Set<string>();

      for (const budget of budgets) {
        if (seenOrgs.has(budget.organizationId)) continue;
        seenOrgs.add(budget.organizationId);

        const providers = (budget.scope.providers ?? []) as string[];
        const targetProviders = providers.length ? providers : ["aws", "gcp", "azure", "alibaba", "huawei", "digitalocean"];

        for (const provider of targetProviders) {
          await this.detectProviderSpike(budget.organizationId, provider);
        }
      }
    } catch (err: any) {
      this.logger.warn(`Cost spike detection error: ${err.message}`);
    }
  }

  private async detectProviderSpike(organizationId: string, provider: string): Promise<void> {
    const history = await this.costDataRepo.queryDailySpend(organizationId, provider, 31);
    if (history.length < 7) return;

    const baseline = history.slice(0, -1);
    const mean = baseline.reduce((s, d) => s + d.totalCostUsd, 0) / baseline.length;
    const variance = baseline.reduce((s, d) => s + Math.pow(d.totalCostUsd - mean, 2), 0) / baseline.length;
    const stddev = Math.sqrt(variance);
    if (stddev === 0) return;

    const today = history[history.length - 1];
    if (!today) return;
    const zScore = (today.totalCostUsd - mean) / stddev;

    let severity: AlertSeverity | null = null;
    if (zScore > 3.5) severity = AlertSeverity.CRITICAL;
    else if (zScore > 2.0) severity = AlertSeverity.WARNING;
    if (!severity) return;

    const dayFloor = Math.floor(Date.now() / 86400000);
    const fingerprint = `cost-spike:${organizationId}:${provider}:${dayFloor}`;
    const existing = await this.alertRepo.findByFingerprint(fingerprint);
    if (existing) return;

    const alert = AlertInstance.create({
      alertRuleId: `cost-spike-${provider}`,
      organizationId,
      severity,
      title: `Cost Spike Detected: ${provider} (Z=${zScore.toFixed(1)})`,
      description: `Today's ${provider} cost ($${today.totalCostUsd.toFixed(2)}) is ${zScore.toFixed(1)} standard deviations above the 30-day baseline ($${mean.toFixed(2)}).`,
      currentValue: today.totalCostUsd,
      threshold: mean + 2 * stddev,
      labels: { provider, signal_type: "cost", spike_type: severity === AlertSeverity.CRITICAL ? "critical" : "warning" },
      annotations: { z_score: zScore.toFixed(2), baseline_mean: mean.toFixed(2), baseline_stddev: stddev.toFixed(2) },
    });

    await this.alertRepo.save(alert);
  }

  private budgetFingerprint(orgId: string, budgetId: string, thresholdType: string, dayFloor: number): string {
    return createHash("sha256")
      .update(`${orgId}:${budgetId}:${thresholdType}:${dayFloor}`)
      .digest("hex");
  }
}
