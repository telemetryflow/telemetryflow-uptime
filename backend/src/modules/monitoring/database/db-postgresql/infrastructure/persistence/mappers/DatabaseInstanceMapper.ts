import { DatabaseInstance } from '../../../domain/aggregates/DatabaseInstance';
import { DatabaseInstanceEntity } from '../entities/DatabaseInstance.entity';

/**
 * DatabaseInstanceMapper
 *
 * Translates between the domain aggregate and the TypeORM persistence entity.
 * Handles JSONB serialization for connectionConfig and collectionConfig.
 */
export class DatabaseInstanceMapper {
  /**
   * Convert a TypeORM entity to a domain aggregate.
   */
  static toDomain(entity: DatabaseInstanceEntity): DatabaseInstance {
    return DatabaseInstance.reconstitute({
      id: entity.id,
      name: entity.name,
      displayName: entity.displayName ?? undefined,
      type: entity.type,
      version: entity.version ?? undefined,
      provider: entity.provider ?? undefined,
      region: entity.region ?? undefined,
      connectionConfig: entity.connectionConfig ?? {},
      collectionConfig: entity.collectionConfig ?? {},
      status: entity.status,
      lastSeenAt: entity.lastSeenAt ?? undefined,
      metadata: entity.metadata ?? undefined,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId ?? undefined,
      tenantId: entity.tenantId ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt ?? undefined,
    });
  }

  /**
   * Convert a domain aggregate to a TypeORM entity (partial for persistence).
   */
  static toEntity(domain: DatabaseInstance): Partial<DatabaseInstanceEntity> {
    return {
      id: domain.id.toString(),
      name: domain.name,
      displayName: domain.displayName ?? null,
      type: domain.type,
      version: domain.version ?? null,
      provider: domain.provider ?? null,
      region: domain.region ?? null,
      status: domain.status.toString(),
      connectionConfig: domain.connectionConfig.toObject() as unknown as Record<string, unknown>,
      collectionConfig: domain.collectionConfig.toObject() as unknown as Record<string, unknown>,
      lastSeenAt: domain.lastSeenAt ?? null,
      metadata: domain.metadata ?? null,
      organizationId: domain.organizationId,
      workspaceId: domain.workspaceId ?? null,
      tenantId: domain.tenantId ?? null,
      updatedAt: domain.updatedAt,
      deletedAt: domain.deletedAt ?? null,
    };
  }
}
