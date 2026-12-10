import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import { MonitoringRule } from "../../../domain/entities/MonitoringRule";
import { RuleOperator } from "../../../domain/value-objects/RuleOperator";
import { RuleSeverity } from "../../../domain/value-objects/RuleSeverity";
import { DatabaseMonitoringRuleEntity } from "../entities/DatabaseMonitoringRule.entity";

export class RuleMapper {
  static toDomain(entity: DatabaseMonitoringRuleEntity): MonitoringRule {
    return new MonitoringRule({
      id: entity.id,
      organizationId: entity.organizationId,
      instanceId: entity.instanceId,
      metricName: entity.metricName,
      operator: entity.operator as RuleOperator,
      threshold: entity.threshold,
      durationSeconds: entity.durationSeconds,
      severity: entity.severity as RuleSeverity,
      enabled: entity.enabled,
      notificationChannelIds: entity.notificationChannelIds,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  static toEntity(
    domain: MonitoringRule,
  ): Partial<DatabaseMonitoringRuleEntity> {
    return {
      id: domain.id,
      instanceId: domain.instanceId,
      metricName: domain.metricName,
      operator: domain.operator,
      threshold: domain.threshold,
      durationSeconds: domain.durationSeconds,
      severity: domain.severity,
      enabled: domain.enabled,
      notificationChannelIds: domain.notificationChannelIds,
      organizationId: domain.organizationId ?? "",
    };
  }
}
