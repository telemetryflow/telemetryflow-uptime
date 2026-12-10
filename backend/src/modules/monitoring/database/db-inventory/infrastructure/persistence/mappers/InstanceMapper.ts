import { DatabaseInstance } from '../../../domain/aggregates/DatabaseInstance';
import { DatabaseInstanceEntity } from '../entities/DatabaseInstance.entity';
import { DatabaseInstanceTagEntity } from '../entities/DatabaseInstanceTag.entity';
import { DatabaseInstanceId } from '../../../domain/value-objects/DatabaseInstanceId';
import { InstanceTag } from '../../../domain/entities/InstanceTag';
import { MonitoringRule } from '../../../domain/entities/MonitoringRule';
import { RuleOperator } from '../../../domain/value-objects/RuleOperator';
import { RuleSeverity } from '../../../domain/value-objects/RuleSeverity';

export class InstanceMapper {
  static toDomain(entity: DatabaseInstanceEntity): DatabaseInstance {
    const tags = (entity.tags ?? []).map((t) =>
      InstanceTag.create({ id: t.id, instanceId: t.instanceId, key: t.key, value: t.value }),
    );

    const rules = (entity.rules ?? []).map((r) =>
      MonitoringRule.create({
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
      }),
    );

    return DatabaseInstance.reconstitute({
      id: DatabaseInstanceId.create(entity.id),
      name: entity.name,
      displayName: entity.displayName,
      type: entity.type as any,
      host: entity.host,
      port: entity.port,
      databaseName: entity.databaseName,
      version: entity.version,
      provider: entity.provider as any,
      region: entity.region,
      environment: entity.environment as any,
      status: entity.status as any,
      connectionConfig: entity.connectionConfig as any,
      collectionConfig: {
        collectionIntervalSeconds: (entity.collectionConfig as any)?.collectionIntervalSeconds ?? 30,
        queryAnalyticsEnabled: (entity.collectionConfig as any)?.queryAnalyticsEnabled ?? false,
        schemaMonitoringEnabled: (entity.collectionConfig as any)?.schemaMonitoringEnabled ?? false,
        includeDatabases: (entity.collectionConfig as any)?.includeDatabases ?? [],
        excludeDatabases: (entity.collectionConfig as any)?.excludeDatabases ?? [],
        typeSpecificToggles: (entity.collectionConfig as any)?.typeSpecificToggles ?? {},
      },
      metadata: entity.metadata ?? {},
      lastSeenAt: entity.lastSeenAt,
      lastError: entity.lastError,
      errorCount: entity.errorCount,
      maintenanceUntil: entity.maintenanceUntil,
      agentId: entity.agentId,
      tags,
      rules,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId,
      tenantId: entity.tenantId,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  static toEntity(instance: DatabaseInstance): DatabaseInstanceEntity {
    const entity = new DatabaseInstanceEntity();
    entity.id = instance.id.value;
    entity.name = instance.name;
    entity.displayName = instance.displayName;
    entity.type = instance.type;
    entity.host = instance.host;
    entity.port = instance.port;
    entity.databaseName = instance.databaseName;
    entity.version = instance.version;
    entity.provider = instance.provider;
    entity.region = instance.region;
    entity.environment = instance.environment;
    entity.status = instance.status;
    entity.connectionConfig = instance.connectionConfig as any;
    entity.collectionConfig = instance.collectionConfig as any;
    entity.metadata = instance.metadata;
    entity.lastSeenAt = instance.lastSeenAt;
    entity.lastError = instance.lastError;
    entity.errorCount = instance.errorCount;
    entity.maintenanceUntil = instance.maintenanceUntil;
    entity.agentId = instance.agentId;
    entity.organizationId = instance.organizationId;
    entity.workspaceId = instance.workspaceId;
    entity.tenantId = instance.tenantId;
    entity.createdAt = instance.createdAt;
    entity.updatedAt = instance.updatedAt;
    entity.deletedAt = instance.deletedAt;

    // Map domain tags to entity tags (required for TypeORM cascade: true to persist them)
    entity.tags = (instance.tags ?? []).map((t) => {
      const tagEntity = new DatabaseInstanceTagEntity();
      tagEntity.id = t.id;
      tagEntity.instanceId = instance.id.value;
      tagEntity.key = t.key;
      tagEntity.value = t.value;
      return tagEntity;
    });

    return entity;
  }
}
