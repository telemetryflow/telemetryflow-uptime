import { DatabaseInstance } from "../../../domain/aggregates/DatabaseInstance";
import { DatabaseType } from "../../../domain/value-objects/DatabaseType";
import { InstanceStatus } from "../../../domain/value-objects/InstanceStatus";
import { DatabaseInstanceEntity } from "../entities/DatabaseInstance.entity";

export class InstanceMapper {
  static toDomain(entity: DatabaseInstanceEntity): DatabaseInstance {
    const instance = DatabaseInstance.register({
      id: entity.id,
      name: entity.name,
      displayName: entity.displayName ?? undefined,
      type: entity.type as DatabaseType,
      host: entity.host,
      port: entity.port,
      username: entity.username,
      tlsEnabled: entity.tlsEnabled,
      databaseName: entity.databaseName ?? undefined,
      tags: entity.tags,
      collectionIntervalSeconds: entity.collectionIntervalSeconds,
      queryAnalyticsEnabled: entity.queryAnalyticsEnabled,
      schemaMonitoringEnabled: entity.schemaMonitoringEnabled,
      includeDatabases: entity.includeDatabases,
      excludeDatabases: entity.excludeDatabases,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId ?? undefined,
      tenantId: entity.tenantId ?? undefined,
    });
    instance.version = entity.version;
    instance.flavor = entity.flavor;
    instance.status = entity.status as InstanceStatus;
    instance.lastSeenAt = entity.lastSeenAt;
    instance.createdAt = entity.createdAt;
    instance.updatedAt = entity.updatedAt;
    instance.deletedAt = entity.deletedAt;
    instance.clearDomainEvents();
    return instance;
  }

  static toEntity(domain: DatabaseInstance): Partial<DatabaseInstanceEntity> {
    return {
      id: domain.id.getValue(),
      name: domain.name,
      displayName: domain.displayName,
      type: domain.type,
      host: domain.connectionConfig.host,
      port: domain.connectionConfig.port,
      username: domain.username,
      tlsEnabled: domain.connectionConfig.tlsEnabled,
      databaseName: domain.connectionConfig.databaseName,
      version: domain.version,
      flavor: domain.flavor,
      status: domain.status,
      lastSeenAt: domain.lastSeenAt,
      tags: domain.tags,
      collectionIntervalSeconds: domain.collectionIntervalSeconds,
      queryAnalyticsEnabled: domain.queryAnalyticsEnabled,
      schemaMonitoringEnabled: domain.schemaMonitoringEnabled,
      includeDatabases: domain.includeDatabases,
      excludeDatabases: domain.excludeDatabases,
      organizationId: domain.organizationId,
      workspaceId: domain.workspaceId,
      tenantId: domain.tenantId,
    };
  }
}
