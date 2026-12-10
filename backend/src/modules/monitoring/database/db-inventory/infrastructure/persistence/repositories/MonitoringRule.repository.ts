import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatabaseMonitoringRuleEntity } from '../entities/DatabaseMonitoringRule.entity';
import { MonitoringRule } from '../../../domain/entities/MonitoringRule';
import {
  IMonitoringRuleRepository,
  RuleListResult,
  RulePagination,
} from '../../../domain/repositories/IMonitoringRuleRepository';
import { RuleOperator } from '../../../domain/value-objects/RuleOperator';
import { RuleSeverity } from '../../../domain/value-objects/RuleSeverity';

function toRule(r: DatabaseMonitoringRuleEntity): MonitoringRule {
  return MonitoringRule.create({
    id: r.id,
    instanceId: r.instanceId,
    metricName: r.metricName,
    operator: r.operator as RuleOperator,
    threshold: r.threshold,
    durationSeconds: r.durationSeconds,
    severity: r.severity as RuleSeverity,
    enabled: r.enabled,
    notificationChannelIds: r.notificationChannelIds ?? [],
    cooldownSeconds: r.cooldownSeconds,
    description: r.description,
    lastTriggeredAt: r.lastTriggeredAt,
    organizationId: r.organizationId,
    workspaceId: r.workspaceId,
    tenantId: r.tenantId,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    deletedAt: r.deletedAt,
  });
}

@Injectable()
export class MonitoringRuleRepository implements IMonitoringRuleRepository {
  constructor(
    @InjectRepository(DatabaseMonitoringRuleEntity)
    private readonly repo: Repository<DatabaseMonitoringRuleEntity>,
  ) {}

  async findById(id: string): Promise<MonitoringRule | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? toRule(entity) : null;
  }

  async findByInstance(instanceId: string): Promise<MonitoringRule[]> {
    const entities = await this.repo.find({ where: { instanceId } });
    return entities.map(toRule);
  }

  async findEnabledByOrganization(organizationId: string): Promise<MonitoringRule[]> {
    const entities = await this.repo.find({ where: { organizationId, enabled: true } });
    return entities.map(toRule);
  }

  async findAll(
    organizationId: string,
    pagination: RulePagination,
    instanceId?: string,
  ): Promise<RuleListResult> {
    const qb = this.repo
      .createQueryBuilder('r')
      .where('r.organization_id = :organizationId', { organizationId })
      .andWhere('r.deleted_at IS NULL');

    if (instanceId) {
      qb.andWhere('r.instance_id = :instanceId', { instanceId });
    }

    const page = pagination.page ?? 1;
    const limit = pagination.limit ?? 20;
    qb.orderBy('r.created_at', 'DESC').skip((page - 1) * limit).take(limit);

    const [entities, total] = await qb.getManyAndCount();
    return {
      rules: entities.map(toRule),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async save(rule: MonitoringRule): Promise<void> {
    const props = rule.getProps();
    const entity = new DatabaseMonitoringRuleEntity();
    Object.assign(entity, {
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
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      tenantId: props.tenantId,
    });
    await this.repo.save(entity);
  }

  async softDelete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
