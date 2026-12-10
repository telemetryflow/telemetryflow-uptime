import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { GetInstanceByIdQuery } from '../get-instance-by-id.query';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlMetricsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-metrics.clickhouse-repository';

@QueryHandler(GetInstanceByIdQuery)
export class GetInstanceByIdHandler implements IQueryHandler<GetInstanceByIdQuery> {
  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly metricsRepo: RdsPostgresqlMetricsClickHouseRepository,
  ) {}

  async execute(query: GetInstanceByIdQuery) {
    const instance = await this.instanceRepo.findById(query.instanceId);

    if (!instance || instance.organizationId !== query.organizationId) {
      throw new NotFoundException(
        `Instance '${query.instanceId}' not found for this organization`,
      );
    }

    const latestMetrics = await this.metricsRepo.getLatestMetrics(
      query.instanceId,
      query.organizationId,
      ['CPUUtilization', 'DatabaseConnections', 'FreeStorageSpace', 'MaximumUsedTransactionIDs'],
    );

    const cpuUtilization = latestMetrics.find((m) => m.metricName === 'CPUUtilization')?.value ?? null;
    const connectionCount = latestMetrics.find((m) => m.metricName === 'DatabaseConnections')?.value ?? null;
    const freeStorageGB = latestMetrics.find((m) => m.metricName === 'FreeStorageSpace')?.value
      ? (latestMetrics.find((m) => m.metricName === 'FreeStorageSpace')!.value / 1073741824)
      : null;
    const storageUtilizationPct = freeStorageGB !== null && instance.allocatedStorage
      ? Math.round(((instance.allocatedStorage - freeStorageGB) / instance.allocatedStorage) * 100)
      : null;
    const connectionUtilizationPct = connectionCount !== null
      ? Math.round((connectionCount / 100) * 100)
      : null;

    return {
      id: instance.id,
      dbInstanceIdentifier: instance.dbInstanceIdentifier,
      displayName: instance.displayName,
      engine: instance.engine,
      engineVersion: instance.engineVersion,
      dbInstanceClass: instance.dbInstanceClass,
      dbInstanceStatus: instance.dbInstanceStatus,
      storageType: instance.storageType,
      allocatedStorage: instance.allocatedStorage,
      maxAllocatedStorage: instance.maxAllocatedStorage,
      multiAz: instance.multiAz,
      availabilityZone: instance.availabilityZone,
      endpointAddress: instance.endpointAddress,
      endpointPort: instance.endpointPort,
      dbParameterGroup: instance.dbParameterGroup,
      performanceInsightsEnabled: instance.performanceInsightsEnabled,
      enhancedMonitoringEnabled: instance.enhancedMonitoringEnabled,
      deletionProtection: instance.deletionProtection,
      autoMinorVersionUpgrade: instance.autoMinorVersionUpgrade,
      storageEncrypted: instance.storageEncrypted,
      backupRetentionPeriod: instance.backupRetentionPeriod,
      preferredBackupWindow: instance.preferredBackupWindow,
      preferredMaintenanceWindow: instance.preferredMaintenanceWindow,
      readReplicaIdentifiers: instance.readReplicaIdentifiers,
      readReplicaSourceIdentifier: instance.readReplicaSourceIdentifier,
      pendingModifiedValues: instance.pendingModifiedValues,
      credentialId: instance.credentialId,
      organizationId: instance.organizationId,
      workspaceId: instance.workspaceId,
      createdAt: instance.createdAt,
      updatedAt: instance.updatedAt,
      computed: {
        cpuUtilizationPct: cpuUtilization,
        storageUtilizationPct,
        connectionUtilizationPct,
      },
    };
  }
}
