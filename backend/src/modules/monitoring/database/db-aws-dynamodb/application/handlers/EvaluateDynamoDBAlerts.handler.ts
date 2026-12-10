import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { EvaluateDynamoDBAlertsCommand } from '../commands/EvaluateDynamoDBAlerts.command';
import { DYNAMODB_ALERT_RULE_REPOSITORY, IDynamoDBAlertRuleRepository } from '../../domain/repositories/IDynamoDBAlertRuleRepository';
import { DYNAMODB_METRICS_REPOSITORY, IDynamoDBMetricsRepository } from '../../domain/repositories/IDynamoDBMetricsRepository';
import { DYNAMODB_TABLE_REPOSITORY, IDynamoDBTableRepository } from '../../domain/repositories/IDynamoDBTableRepository';
import { DynamoDBAlertRule } from '../../domain/entities/DynamoDBAlertRule';

@CommandHandler(EvaluateDynamoDBAlertsCommand)
export class EvaluateDynamoDBAlertsHandler implements ICommandHandler<EvaluateDynamoDBAlertsCommand> {
  private readonly logger = new Logger(EvaluateDynamoDBAlertsHandler.name);

  constructor(
    @Inject(DYNAMODB_ALERT_RULE_REPOSITORY) private readonly alertRepo: IDynamoDBAlertRuleRepository,
    @Inject(DYNAMODB_METRICS_REPOSITORY) private readonly metricsRepo: IDynamoDBMetricsRepository,
    @Inject(DYNAMODB_TABLE_REPOSITORY) private readonly tableRepo: IDynamoDBTableRepository,
  ) {}

  async execute(command: EvaluateDynamoDBAlertsCommand): Promise<{ evaluated: number; triggered: number }> {
    const rules = await this.alertRepo.findActiveRules(command.organizationId);
    let triggered = 0;

    for (const rule of rules) {
      try {
        const table = await this.tableRepo.findById(rule.tableId, command.organizationId);
        if (!table) continue;

        const endTime = new Date();
        const startTime = new Date(endTime.getTime() - rule.durationSeconds * 1000);

        const metrics = await this.metricsRepo.getTimeSeries({
          organizationId: command.organizationId,
          tableName: table.name,
          metricNames: [rule.metricName],
          startTime,
          endTime,
        });

        if (metrics.length === 0) continue;

        const avgValue = metrics.reduce((sum, m) => sum + m.value, 0) / metrics.length;
        const wasBreached = rule.evaluate(avgValue);

        await this.alertRepo.save(rule);

        if (wasBreached) triggered++;
      } catch (error) {
        this.logger.warn(`Failed to evaluate rule ${rule.name}: ${error}`);
      }
    }

    this.logger.log(`Evaluated ${rules.length} rules, ${triggered} triggered`);
    return { evaluated: rules.length, triggered };
  }
}
