import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { CreateDynamoDBAlertRuleCommand } from '../commands/CreateDynamoDBAlertRule.command';
import { DYNAMODB_ALERT_RULE_REPOSITORY, IDynamoDBAlertRuleRepository } from '../../domain/repositories/IDynamoDBAlertRuleRepository';
import { DynamoDBAlertRule, AlertRuleType, AlertOperator, AlertSeverity } from '../../domain/entities/DynamoDBAlertRule';

@CommandHandler(CreateDynamoDBAlertRuleCommand)
export class CreateDynamoDBAlertRuleHandler implements ICommandHandler<CreateDynamoDBAlertRuleCommand> {
  constructor(
    @Inject(DYNAMODB_ALERT_RULE_REPOSITORY) private readonly alertRepo: IDynamoDBAlertRuleRepository,
  ) {}

  async execute(command: CreateDynamoDBAlertRuleCommand): Promise<DynamoDBAlertRule> {
    const rule = DynamoDBAlertRule.create({
      name: command.name,
      description: command.description,
      tableId: command.tableId,
      ruleType: command.ruleType as AlertRuleType,
      metricName: command.metricName,
      operator: command.operator as AlertOperator,
      threshold: command.threshold,
      durationSeconds: command.durationSeconds,
      severity: command.severity as AlertSeverity,
      notificationChannels: command.notificationChannels,
      labels: command.labels,
      annotations: command.annotations,
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
      enabled: true,
    });

    return this.alertRepo.save(rule);
  }
}
