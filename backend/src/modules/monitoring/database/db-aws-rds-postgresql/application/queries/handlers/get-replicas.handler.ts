import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { GetReplicasQuery } from '../get-replicas.query';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlMetricsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-metrics.clickhouse-repository';

@QueryHandler(GetReplicasQuery)
export class GetReplicasHandler implements IQueryHandler<GetReplicasQuery> {
  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly metricsRepo: RdsPostgresqlMetricsClickHouseRepository,
  ) {}

  async execute(query: GetReplicasQuery) {
    const instance = await this.instanceRepo.findById(query.instanceId);

    if (!instance || instance.organizationId !== query.organizationId) {
      throw new NotFoundException(
        `Instance '${query.instanceId}' not found for this organization`,
      );
    }

    const allInstances = await this.instanceRepo.findByOrganization(query.organizationId);
    const replicas = allInstances.filter(
      (i) => i.readReplicaSourceIdentifier === instance.dbInstanceIdentifier,
    );

    const replicasWithLag = await Promise.all(
      replicas.map(async (replica) => {
        const latestMetrics = await this.metricsRepo.getLatestMetrics(
          replica.id,
          query.organizationId,
          ['ReplicaLag', 'OldestReplicationSlotLag'],
        );

        const replicaLag = latestMetrics.find((m) => m.metricName === 'ReplicaLag')?.value ?? null;
        const walLag = latestMetrics.find((m) => m.metricName === 'OldestReplicationSlotLag')?.value ?? null;

        return {
          id: replica.id,
          dbInstanceIdentifier: replica.dbInstanceIdentifier,
          displayName: replica.displayName,
          engineVersion: replica.engineVersion,
          dbInstanceClass: replica.dbInstanceClass,
          dbInstanceStatus: replica.dbInstanceStatus,
          availabilityZone: replica.availabilityZone,
          endpointAddress: replica.endpointAddress,
          endpointPort: replica.endpointPort,
          replicaLag,
          walLag,
        };
      }),
    );

    return {
      primaryInstanceId: instance.id,
      primaryIdentifier: instance.dbInstanceIdentifier,
      replicas: replicasWithLag,
      totalReplicas: replicasWithLag.length,
    };
  }
}
