import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetAcuCapacityQuery } from "../queries/get-acu-capacity.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { TypeormAuroraInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-instance.repository";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@QueryHandler(GetAcuCapacityQuery)
export class GetAcuCapacityHandler implements IQueryHandler<GetAcuCapacityQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly instanceRepo: TypeormAuroraInstanceRepository,
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(query: GetAcuCapacityQuery) {
    const cluster = await this.clusterRepo.findById(query.clusterId);
    if (!cluster || cluster.organizationId !== query.organizationId) {
      return null;
    }

    const instances = await this.instanceRepo.findByClusterTopologyId(cluster.id);
    const serverlessInstances = instances.filter((i) => i.isServerlessV2);

    if (serverlessInstances.length === 0) {
      return {
        clusterId: cluster.id,
        clusterIdentifier: cluster.clusterIdentifier,
        isServerless: false,
        message: "No serverless v2 instances found in this cluster",
        instances: [],
        scalingHistory: [],
      };
    }

    const from = new Date(Date.now() - 3600_000);
    const to = new Date();

    let scalingHistory: Array<{ timestamp: string; instanceIdentifier: string; avgAcu: number }> = [];
    try {
      const metrics = await this.chService.queryMetrics({
        organizationId: query.organizationId,
        clusterIdentifier: cluster.clusterIdentifier,
        metricNames: ["aurora.acu.used", "aurora.acu.allocated"],
        from,
        to,
        interval: "1m",
      });

      scalingHistory = metrics
        .filter((m) => m.metricName === "aurora.acu.used")
        .map((m) => ({
          timestamp: m.timestamp,
          instanceIdentifier: m.instanceIdentifier,
          avgAcu: m.avgValue,
        }));
    } catch {
      scalingHistory = [];
    }

    return {
      clusterId: cluster.id,
      clusterIdentifier: cluster.clusterIdentifier,
      isServerless: true,
      minAcu: cluster.minAcu,
      maxAcu: cluster.maxAcu,
      instances: serverlessInstances.map((i) => ({
        instanceId: i.id,
        instanceIdentifier: i.instanceIdentifier,
        role: i.role,
        currentAcu: i.currentAcu,
        availabilityZone: i.availabilityZone,
        status: i.status,
      })),
      scalingHistory,
    };
  }
}
