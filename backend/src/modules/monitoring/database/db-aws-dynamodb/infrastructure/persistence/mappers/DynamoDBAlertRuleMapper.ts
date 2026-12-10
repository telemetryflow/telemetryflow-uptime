import { DynamoDBAlertRule, DynamoDBAlertRuleProps, AlertRuleState, AlertRuleType, AlertOperator, AlertSeverity } from '../../../domain/entities/DynamoDBAlertRule';
import { DynamoDBAlertRuleEntity } from '../entities/DynamoDBAlertRule.entity';

export class DynamoDBAlertRuleMapper {
  static toDomain(entity: DynamoDBAlertRuleEntity): DynamoDBAlertRule {
    return DynamoDBAlertRule.reconstitute({
      id: entity.id,
      name: entity.name,
      description: entity.description ?? undefined,
      tableId: entity.tableId,
      ruleType: entity.ruleType as AlertRuleType,
      metricName: entity.metricName,
      operator: entity.operator as AlertOperator,
      threshold: entity.threshold,
      durationSeconds: entity.durationSeconds,
      state: entity.state as AlertRuleState,
      lastEvaluatedAt: entity.lastEvaluatedAt ?? undefined,
      lastTriggeredAt: entity.lastTriggeredAt ?? undefined,
      evaluationCount: entity.evaluationCount,
      triggerCount: entity.triggerCount,
      enabled: entity.enabled,
      severity: entity.severity as AlertSeverity,
      notificationChannels: entity.notificationChannels ?? [],
      labels: entity.labels ?? {},
      annotations: entity.annotations ?? {},
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId ?? undefined,
      tenantId: entity.tenantId ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt ?? undefined,
    });
  }

  static toEntity(rule: DynamoDBAlertRule): Partial<DynamoDBAlertRuleEntity> {
    return {
      id: rule.id,
      name: rule.name,
      description: rule.description,
      tableId: rule.tableId,
      ruleType: rule.ruleType,
      metricName: rule.metricName,
      operator: rule.operator,
      threshold: rule.threshold,
      durationSeconds: rule.durationSeconds,
      state: rule.state,
      lastEvaluatedAt: rule.lastEvaluatedAt,
      lastTriggeredAt: rule.lastTriggeredAt,
      evaluationCount: rule.evaluationCount,
      triggerCount: rule.triggerCount,
      enabled: rule.enabled,
      severity: rule.severity,
      notificationChannels: rule.notificationChannels,
      labels: rule.labels,
      annotations: rule.annotations,
      organizationId: rule.organizationId,
      workspaceId: rule.workspaceId,
      tenantId: rule.tenantId,
      updatedAt: rule.updatedAt,
      deletedAt: rule.deletedAt,
    };
  }
}
