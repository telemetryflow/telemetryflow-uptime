import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ListAuroraClustersQuery } from "../queries/list-aurora-clusters.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { TypeormAuroraInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-instance.repository";

@QueryHandler(ListAuroraClustersQuery)
export class ListAuroraClustersHandler implements IQueryHandler<ListAuroraClustersQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly instanceRepo: TypeormAuroraInstanceRepository,
  ) {}

  async execute(query: ListAuroraClustersQuery) {
    const clusters = await this.clusterRepo.findByOrganization(query.organizationId);

    const filtered = clusters.filter((c) => {
      if (query.engineType && c.engineType !== query.engineType) return false;
      if (query.status && c.clusterStatus !== query.status) return false;
      return true;
    });

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const start = (page - 1) * limit;
    const paged = filtered.slice(start, start + limit);

    const clustersWithCounts = await Promise.all(
      paged.map(async (c) => {
        const instanceCount = await this.instanceRepo.countByCluster(c.id);
        return {
          id: c.id,
          clusterIdentifier: c.clusterIdentifier,
          clusterArn: c.clusterArn,
          engineType: c.engineType,
          engineVersion: c.engineVersion,
          clusterStatus: c.clusterStatus,
          writerInstanceId: c.writerInstanceId,
          clusterEndpoint: c.clusterEndpoint,
          readerEndpoint: c.readerEndpoint,
          isServerlessV2: c.isServerlessV2,
          minAcu: c.minAcu,
          maxAcu: c.maxAcu,
          isGlobalDatabase: c.isGlobalDatabase,
          deletionProtection: c.deletionProtection,
          instanceCount,
          organizationId: c.organizationId,
          lastTopologySyncAt: c.lastTopologySyncAt,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        };
      }),
    );

    return {
      clusters: clustersWithCounts,
      total: filtered.length,
      page,
      limit,
      totalPages: Math.ceil(filtered.length / limit),
    };
  }
}
