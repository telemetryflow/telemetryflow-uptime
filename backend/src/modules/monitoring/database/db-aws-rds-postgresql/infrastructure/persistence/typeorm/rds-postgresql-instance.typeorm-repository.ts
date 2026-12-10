import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull, LessThan, In } from "typeorm";
import { RdsPostgresqlInstanceTypeOrmEntity } from "./rds-postgresql-instance.typeorm-entity";
import {
  RdsPostgresqlInstance,
  InstanceStatus,
} from "../../../domain/entities/rds-postgresql-instance.entity";

@Injectable()
export class RdsPostgresqlInstanceTypeOrmRepository {
  constructor(
    @InjectRepository(RdsPostgresqlInstanceTypeOrmEntity)
    private readonly repo: Repository<RdsPostgresqlInstanceTypeOrmEntity>,
  ) {}

  async findById(id: string): Promise<RdsPostgresqlInstance | null> {
    const entity = await this.repo.findOne({ where: { id, deletedAt: IsNull() } });
    if (!entity) return null;
    return this.toDomain(entity);
  }

  async findByOrgAndIdentifier(
    organizationId: string,
    dbInstanceIdentifier: string,
  ): Promise<RdsPostgresqlInstance | null> {
    const entity = await this.repo.findOne({
      where: { organizationId, dbInstanceIdentifier, deletedAt: IsNull() },
    });
    if (!entity) return null;
    return this.toDomain(entity);
  }

  async findByOrganization(
    organizationId: string,
  ): Promise<RdsPostgresqlInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, deletedAt: IsNull() },
      order: { createdAt: "DESC" },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findByCredentialId(credentialId: string): Promise<RdsPostgresqlInstance[]> {
    const entities = await this.repo.find({
      where: { credentialId, deletedAt: IsNull() },
      order: { dbInstanceIdentifier: "ASC" },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findByStatus(
    organizationId: string,
    status: InstanceStatus,
  ): Promise<RdsPostgresqlInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, dbInstanceStatus: status, deletedAt: IsNull() },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findReadReplicas(
    organizationId: string,
  ): Promise<RdsPostgresqlInstance[]> {
    const entities = await this.repo
      .createQueryBuilder("inst")
      .where("inst.organization_id = :organizationId", { organizationId })
      .andWhere("inst.deleted_at IS NULL")
      .andWhere("inst.read_replica_source_identifier IS NOT NULL")
      .andWhere("inst.read_replica_source_identifier != ''")
      .getMany();
    return entities.map((e) => this.toDomain(e));
  }

  async findMultiAzInstances(
    organizationId: string,
  ): Promise<RdsPostgresqlInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, multiAz: true, deletedAt: IsNull() },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findWithPerformanceInsights(
    organizationId: string,
  ): Promise<RdsPostgresqlInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, performanceInsightsEnabled: true, deletedAt: IsNull() },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findWithEnhancedMonitoring(
    organizationId: string,
  ): Promise<RdsPostgresqlInstance[]> {
    const entities = await this.repo.find({
      where: { organizationId, enhancedMonitoringEnabled: true, deletedAt: IsNull() },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findStale(
    organizationId: string,
    staleAfterMs: number = 5 * 60 * 1000, // 5 minutes default
  ): Promise<RdsPostgresqlInstance[]> {
    const staleDate = new Date(Date.now() - staleAfterMs);
    const entities = await this.repo.find({
      where: {
        organizationId,
        deletedAt: IsNull(),
        lastSyncAt: LessThan(staleDate),
      },
    });

    // Also include instances that have never been synced
    const neverSynced = await this.repo.find({
      where: {
        organizationId,
        deletedAt: IsNull(),
        lastSyncAt: IsNull(),
      },
    });

    return [...entities, ...neverSynced]
      .filter(
        (e, i, arr) => arr.findIndex((x) => x.id === e.id) === i,
      )
      .map((e) => this.toDomain(e));
  }

  async findAllActive(): Promise<RdsPostgresqlInstance[]> {
    const entities = await this.repo.find({
      where: { deletedAt: IsNull() },
      order: { createdAt: "DESC" },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async save(instance: RdsPostgresqlInstance): Promise<RdsPostgresqlInstance> {
    const entity = this.toEntity(instance);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async saveBatch(instances: RdsPostgresqlInstance[]): Promise<void> {
    const entities = instances.map((i) => this.toEntity(i));
    await this.repo.save(entities);
  }

  async delete(id: string): Promise<void> {
    // Hard delete to free unique constraint for re-registration
    await this.repo.delete(id);
  }

  async countByOrganization(organizationId: string): Promise<number> {
    return this.repo.count({ where: { organizationId, deletedAt: IsNull() } });
  }

  async countByStatus(
    organizationId: string,
    status: InstanceStatus,
  ): Promise<number> {
    return this.repo.count({
      where: { organizationId, dbInstanceStatus: status, deletedAt: IsNull() },
    });
  }

  private toDomain(entity: RdsPostgresqlInstanceTypeOrmEntity): RdsPostgresqlInstance {
    return RdsPostgresqlInstance.reconstitute({
      id: entity.id,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId ?? undefined,
      credentialId: entity.credentialId,
      dbInstanceIdentifier: entity.dbInstanceIdentifier,
      dbInstanceArn: entity.dbInstanceArn,
      engine: entity.engine,
      engineVersion: entity.engineVersion ?? undefined,
      dbInstanceClass: entity.dbInstanceClass ?? undefined,
      dbInstanceStatus: entity.dbInstanceStatus as InstanceStatus ?? "unknown",
      allocatedStorage: entity.allocatedStorage ?? undefined,
      storageType: entity.storageType ?? undefined,
      storageEncrypted: entity.storageEncrypted,
      multiAz: entity.multiAz,
      availabilityZone: entity.availabilityZone ?? undefined,
      endpointAddress: entity.endpointAddress ?? undefined,
      endpointPort: entity.endpointPort ?? undefined,
      dbParameterGroup: entity.dbParameterGroup ?? undefined,
      backupRetentionPeriod: entity.backupRetentionPeriod,
      preferredBackupWindow: entity.preferredBackupWindow ?? undefined,
      preferredMaintenanceWindow: entity.preferredMaintenanceWindow ?? undefined,
      autoMinorVersionUpgrade: entity.autoMinorVersionUpgrade,
      deletionProtection: entity.deletionProtection,
      maxAllocatedStorage: entity.maxAllocatedStorage ?? undefined,
      storageThroughput: entity.storageThroughput ?? undefined,
      readReplicaSourceIdentifier: entity.readReplicaSourceIdentifier ?? undefined,
      readReplicaIdentifiers: entity.readReplicaIdentifiers,
      performanceInsightsEnabled: entity.performanceInsightsEnabled,
      performanceInsightsRetentionDays: entity.performanceInsightsRetentionDays ?? undefined,
      enhancedMonitoringEnabled: entity.enhancedMonitoringEnabled,
      enabledCloudwatchLogsExports: entity.enabledCloudwatchLogsExports,
      instanceCreateTime: entity.instanceCreateTime ?? undefined,
      pendingModifiedValues: entity.pendingModifiedValues,
      vpcSecurityGroups: entity.vpcSecurityGroups,
      awsTags: entity.awsTags,
      displayName: entity.displayName ?? undefined,
      tags: entity.tags,
      lastSyncAt: entity.lastSyncAt ?? undefined,
      lastSyncError: entity.lastSyncError ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt ?? undefined,
    });
  }

  private toEntity(domain: RdsPostgresqlInstance): RdsPostgresqlInstanceTypeOrmEntity {
    const entity = new RdsPostgresqlInstanceTypeOrmEntity();
    entity.id = domain.id;
    entity.organizationId = domain.organizationId;
    entity.workspaceId = domain.workspaceId ?? null;
    entity.credentialId = domain.credentialId;
    entity.dbInstanceIdentifier = domain.dbInstanceIdentifier;
    entity.dbInstanceArn = domain.dbInstanceArn;
    entity.engine = domain.engine;
    entity.engineVersion = domain.engineVersion ?? null;
    entity.dbInstanceClass = domain.dbInstanceClass ?? null;
    entity.dbInstanceStatus = domain.dbInstanceStatus;
    entity.allocatedStorage = domain.allocatedStorage ?? null;
    entity.storageType = domain.storageType ?? null;
    entity.storageEncrypted = domain.storageEncrypted;
    entity.multiAz = domain.multiAz;
    entity.availabilityZone = domain.availabilityZone ?? null;
    entity.endpointAddress = domain.endpointAddress ?? null;
    entity.endpointPort = domain.endpointPort ?? null;
    entity.dbParameterGroup = domain.dbParameterGroup ?? null;
    entity.backupRetentionPeriod = domain.backupRetentionPeriod;
    entity.preferredBackupWindow = domain.preferredBackupWindow ?? null;
    entity.preferredMaintenanceWindow = domain.preferredMaintenanceWindow ?? null;
    entity.autoMinorVersionUpgrade = domain.autoMinorVersionUpgrade;
    entity.deletionProtection = domain.deletionProtection;
    entity.maxAllocatedStorage = domain.maxAllocatedStorage ?? null;
    entity.storageThroughput = domain.storageThroughput ?? null;
    entity.readReplicaSourceIdentifier = domain.readReplicaSourceIdentifier ?? null;
    entity.readReplicaIdentifiers = domain.readReplicaIdentifiers;
    entity.performanceInsightsEnabled = domain.performanceInsightsEnabled;
    entity.performanceInsightsRetentionDays = domain.performanceInsightsRetentionDays ?? null;
    entity.enhancedMonitoringEnabled = domain.enhancedMonitoringEnabled;
    entity.enabledCloudwatchLogsExports = domain.enabledCloudwatchLogsExports;
    entity.instanceCreateTime = domain.instanceCreateTime ?? null;
    entity.pendingModifiedValues = domain.pendingModifiedValues;
    entity.vpcSecurityGroups = domain.vpcSecurityGroups;
    entity.awsTags = domain.awsTags;
    entity.displayName = domain.displayName ?? null;
    entity.tags = domain.tags;
    entity.lastSyncAt = domain.lastSyncAt ?? null;
    entity.lastSyncError = domain.lastSyncError ?? null;
    entity.createdAt = domain.createdAt;
    entity.updatedAt = domain.updatedAt;
    entity.deletedAt = domain.deletedAt ?? null;
    return entity;
  }
}
