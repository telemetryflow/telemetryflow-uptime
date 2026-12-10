import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetDynamoDBAlertsQuery } from '../queries/GetDynamoDBAlerts.query';
import { DYNAMODB_ALERT_RULE_REPOSITORY, IDynamoDBAlertRuleRepository } from '../../domain/repositories/IDynamoDBAlertRuleRepository';

@QueryHandler(GetDynamoDBAlertsQuery)
export class GetDynamoDBAlertsHandler implements IQueryHandler<GetDynamoDBAlertsQuery> {
  constructor(
    @Inject(DYNAMODB_ALERT_RULE_REPOSITORY) private readonly alertRepo: IDynamoDBAlertRuleRepository,
  ) {}

  async execute(query: GetDynamoDBAlertsQuery): Promise<any[]> {
    const rules = await this.alertRepo.findByTable(query.tableId, query.organizationId);
    return rules.map((rule) => ({
      id: rule.id,
      name: rule.name,
      description: rule.description,
      ruleType: rule.ruleType,
      metricName: rule.metricName,
      operator: rule.operator,
      threshold: rule.threshold,
      durationSeconds: rule.durationSeconds,
      state: rule.state,
      severity: rule.severity,
      enabled: rule.enabled,
      lastTriggeredAt: rule.lastTriggeredAt,
      evaluationCount: rule.evaluationCount,
      triggerCount: rule.triggerCount,
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
    }));
  }
}
