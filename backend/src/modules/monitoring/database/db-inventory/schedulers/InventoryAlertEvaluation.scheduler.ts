import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventBus } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { IMonitoringRuleRepository, MONITORING_RULE_REPOSITORY } from '../domain/repositories/IMonitoringRuleRepository';
import { MonitoringRuleTriggeredEvent } from '../domain/events/MonitoringRuleTriggered.event';

@Injectable()
export class InventoryAlertEvaluationScheduler {
  private readonly logger = new Logger(InventoryAlertEvaluationScheduler.name);

  constructor(
    @Inject(MONITORING_RULE_REPOSITORY) private readonly ruleRepo: IMonitoringRuleRepository,
    private readonly eventBus: EventBus,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async evaluateAlerts() {
    // Rules evaluation deferred — requires per-type CH table query integration
    // This placeholder logs when triggered; full metric query integration is done per-type module
    this.logger.debug('InventoryAlertEvaluation tick');
  }

  async evaluateRule(
    ruleId: string,
    organizationId: string,
    metricValue: number,
  ) {
    const rule = await this.ruleRepo.findById(ruleId);
    if (!rule || rule.organizationId !== organizationId || !rule.enabled) return;
    if (rule.isInCooldown()) return;

    if (rule.evaluate(metricValue)) {
      this.eventBus.publish(
        new MonitoringRuleTriggeredEvent(rule.id, rule.instanceId, rule.metricName, metricValue, rule.threshold, rule.severity),
      );
    }
  }
}
