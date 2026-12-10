import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetInstancesQuery } from '../get-instances.query';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';

@QueryHandler(GetInstancesQuery)
export class GetInstancesHandler implements IQueryHandler<GetInstancesQuery> {
  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
  ) {}

  async execute(query: GetInstancesQuery) {
    const instances = await this.instanceRepo.findByOrganization(query.organizationId);

    const filtered = instances.filter((i) => {
      if (query.status && i.dbInstanceStatus !== query.status) return false;
      if (query.engineVersion && i.engineVersion !== query.engineVersion) return false;
      if (query.region && i.availabilityZone?.slice(0, -1) !== query.region) return false;
      return true;
    });

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const start = (page - 1) * limit;
    const paged = filtered.slice(start, start + limit);

    const response = paged.map((i) => ({
      id: i.id,
      dbInstanceIdentifier: i.dbInstanceIdentifier,
      displayName: i.displayName,
      engine: i.engine,
      engineVersion: i.engineVersion,
      dbInstanceClass: i.dbInstanceClass,
      dbInstanceStatus: i.dbInstanceStatus,
      allocatedStorage: i.allocatedStorage,
      maxAllocatedStorage: i.maxAllocatedStorage,
      multiAz: i.multiAz,
      endpointAddress: i.endpointAddress,
      endpointPort: i.endpointPort,
      availabilityZone: i.availabilityZone,
      performanceInsightsEnabled: i.performanceInsightsEnabled,
      enhancedMonitoringEnabled: i.enhancedMonitoringEnabled,
      readReplicaSourceIdentifier: i.readReplicaSourceIdentifier,
      readReplicaIdentifiers: i.readReplicaIdentifiers,
      deletionProtection: i.deletionProtection,
      credentialId: i.credentialId,
      organizationId: i.organizationId,
      createdAt: i.createdAt,
      updatedAt: i.updatedAt,
    }));

    return {
      instances: response,
      total: filtered.length,
      page,
      limit,
      totalPages: Math.ceil(filtered.length / limit),
    };
  }
}
