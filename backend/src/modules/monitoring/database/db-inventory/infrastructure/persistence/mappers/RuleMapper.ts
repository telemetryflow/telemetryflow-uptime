import { MonitoringRule } from '../../../domain/entities/MonitoringRule';
import { DatabaseMonitoringRuleEntity } from '../entities/DatabaseMonitoringRule.entity';
import { RuleOperator } from '../../../domain/value-objects/RuleOperator';
import { RuleSeverity } from '../../../domain/value-objects/RuleSeverity';

export class RuleMapper {
  static toDomain(entity: DatabaseMonitoringRuleEntity): MonitoringRule {
    return MonitoringRule.create({
      id: entity.id,
      instanceId: entity.instanceId,
      metricName: entity.metricName,
      operator: entity.operator as RuleOperator,
      threshold: entity.threshold,
      durationSeconds: entity.durationSeconds,
      severity: entity.severity as RuleSeverity,
      enabled: entity.enabled,
      notificationChannelIds: entity.notificationChannelIds ?? [],
      cooldownSeconds: entity.cooldownSeconds,
      description: entity.description,
      lastTriggeredAt: entity.lastTriggeredAt,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId,
      tenantId: entity.tenantId,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  static toEntity(rule: MonitoringRule): DatabaseMonitoringRuleEntity {
    const props = rule.getProps();
    const entity = new DatabaseMonitoringRuleEntity();
    entity.id = props.id;
    entity.instanceId = props.instanceId;
    entity.metricName = props.metricName;
    entity.operator = props.operator;
    entity.threshold = props.threshold;
    entity.durationSeconds = props.durationSeconds;
    entity.severity = props.severity;
    entity.enabled = props.enabled;
    entity.notificationChannelIds = props.notificationChannelIds;
    entity.cooldownSeconds = props.cooldownSeconds;
    entity.description = props.description;
    entity.lastTriggeredAt = props.lastTriggeredAt;
    entity.organizationId = props.organizationId;
    entity.workspaceId = props.workspaceId;
    entity.tenantId = props.tenantId;
    entity.createdAt = props.createdAt;
    entity.updatedAt = props.updatedAt;
    entity.deletedAt = props.deletedAt;
    return entity;
  }

  static toDto(rule: MonitoringRule): Record<string, unknown> {
    const props = rule.getProps();
    return {
      id: props.id,
      instanceId: props.instanceId,
      metricName: props.metricName,
      operator: props.operator,
      threshold: props.threshold,
      durationSeconds: props.durationSeconds,
      severity: props.severity,
      enabled: props.enabled,
      notificationChannelIds: props.notificationChannelIds,
      cooldownSeconds: props.cooldownSeconds,
      description: props.description,
      lastTriggeredAt: props.lastTriggeredAt,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
    };
  }
}
