import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetClusterTopologyQuery } from "../queries/get-cluster-topology.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { TypeormAuroraInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-instance.repository";

@QueryHandler(GetClusterTopologyQuery)
export class GetClusterTopologyHandler implements IQueryHandler<GetClusterTopologyQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly instanceRepo: TypeormAuroraInstanceRepository,
  ) {}

  async execute(query: GetClusterTopologyQuery) {
    const cluster = await this.clusterRepo.findById(query.clusterId);
    if (!cluster || cluster.organizationId !== query.organizationId) {
      return null;
    }

    const instances = await this.instanceRepo.findByClusterTopologyId(cluster.id);

    const writer = instances.find((i) => i.role === "writer");
    const readers = instances.filter((i) => i.role === "reader");

    return {
      clusterId: cluster.id,
      clusterIdentifier: cluster.clusterIdentifier,
      engineType: cluster.engineType,
      engineVersion: cluster.engineVersion,
      clusterStatus: cluster.clusterStatus,
      endpoints: {
        cluster: cluster.clusterEndpoint,
        reader: cluster.readerEndpoint,
        custom: cluster.customEndpoints,
      },
      writer: writer
        ? {
            instanceId: writer.id,
            instanceIdentifier: writer.instanceIdentifier,
            instanceClass: writer.instanceClass,
            availabilityZone: writer.availabilityZone,
            status: writer.status,
          }
        : null,
      readers: readers.map((r) => ({
        instanceId: r.id,
        instanceIdentifier: r.instanceIdentifier,
        instanceClass: r.instanceClass,
        availabilityZone: r.availabilityZone,
        status: r.status,
        promotionTier: r.promotionTier,
      })),
      availabilityZones: cluster.availabilityZones,
      topology: {
        type: cluster.isServerlessV2 ? "serverless" : "provisioned",
        minAcu: cluster.minAcu,
        maxAcu: cluster.maxAcu,
        isGlobal: cluster.isGlobalDatabase,
        globalClusterArn: cluster.globalClusterArn,
      },
      lastTopologySyncAt: cluster.lastTopologySyncAt,
    };
  }
}
