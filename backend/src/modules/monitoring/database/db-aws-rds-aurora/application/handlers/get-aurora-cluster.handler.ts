import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetAuroraClusterQuery } from "../queries/get-aurora-cluster.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { TypeormAuroraInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-instance.repository";

@QueryHandler(GetAuroraClusterQuery)
export class GetAuroraClusterHandler implements IQueryHandler<GetAuroraClusterQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly instanceRepo: TypeormAuroraInstanceRepository,
  ) {}

  async execute(query: GetAuroraClusterQuery) {
    const cluster = await this.clusterRepo.findById(query.clusterId);
    if (!cluster || cluster.organizationId !== query.organizationId) {
      return null;
    }

    const instances = await this.instanceRepo.findByClusterTopologyId(cluster.id);

    return {
      id: cluster.id,
      clusterIdentifier: cluster.clusterIdentifier,
      clusterArn: cluster.clusterArn,
      dbConnectionId: cluster.dbConnectionId,
      engineType: cluster.engineType,
      engineVersion: cluster.engineVersion,
      clusterStatus: cluster.clusterStatus,
      writerInstanceId: cluster.writerInstanceId,
      readerInstanceIds: cluster.readerInstanceIds,
      clusterEndpoint: cluster.clusterEndpoint,
      readerEndpoint: cluster.readerEndpoint,
      customEndpoints: cluster.customEndpoints,
      availabilityZones: cluster.availabilityZones,
      isServerlessV2: cluster.isServerlessV2,
      minAcu: cluster.minAcu,
      maxAcu: cluster.maxAcu,
      isGlobalDatabase: cluster.isGlobalDatabase,
      globalClusterArn: cluster.globalClusterArn,
      backtrackWindow: cluster.backtrackWindow,
      parallelQueryEnabled: cluster.parallelQueryEnabled,
      deletionProtection: cluster.deletionProtection,
      lastTopologySyncAt: cluster.lastTopologySyncAt,
      instances: instances.map((inst) => ({
        id: inst.id,
        instanceIdentifier: inst.instanceIdentifier,
        instanceClass: inst.instanceClass,
        role: inst.role,
        availabilityZone: inst.availabilityZone,
        status: inst.status,
        isServerlessV2: inst.isServerlessV2,
        currentAcu: inst.currentAcu,
        promotionTier: inst.promotionTier,
        engineVersion: inst.engineVersion,
        autoMinorVersionUpgrade: inst.autoMinorVersionUpgrade,
        lastStatusSyncAt: inst.lastStatusSyncAt,
      })),
      organizationId: cluster.organizationId,
      createdAt: cluster.createdAt,
      updatedAt: cluster.updatedAt,
    };
  }
}
