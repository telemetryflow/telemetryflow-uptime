import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetGlobalDatabaseStatusQuery } from "../queries/get-global-database-status.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { TypeormGlobalDatabaseRepository } from "../../infrastructure/persistence/repositories/typeorm-global-database.repository";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@QueryHandler(GetGlobalDatabaseStatusQuery)
export class GetGlobalDatabaseStatusHandler implements IQueryHandler<GetGlobalDatabaseStatusQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly globalDbRepo: TypeormGlobalDatabaseRepository,
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(query: GetGlobalDatabaseStatusQuery) {
    const cluster = await this.clusterRepo.findById(query.clusterId);
    if (!cluster || cluster.organizationId !== query.organizationId) {
      return null;
    }

    if (!cluster.isGlobalDatabase) {
      return {
        clusterId: cluster.id,
        clusterIdentifier: cluster.clusterIdentifier,
        isGlobalDatabase: false,
        message: "This cluster is not part of a global database",
      };
    }

    const globalDb = await this.globalDbRepo.findByPrimaryCluster(cluster.id);

    let replicationLag: Array<{ timestamp: string; region: string; avgLagMs: number }> = [];
    try {
      const from = new Date(Date.now() - 3600_000);
      const to = new Date();

      const metrics = await this.chService.queryMetrics({
        organizationId: query.organizationId,
        clusterIdentifier: cluster.clusterIdentifier,
        metricNames: ["aurora.global.replication_lag"],
        from,
        to,
        interval: "1m",
      });

      const lagByRegion = new Map<string, Array<{ timestamp: string; avgLagMs: number }>>();
      for (const m of metrics) {
        const key = m.instanceIdentifier || "primary";
        if (!lagByRegion.has(key)) lagByRegion.set(key, []);
        lagByRegion.get(key)!.push({
          timestamp: m.timestamp,
          avgLagMs: m.avgValue,
        });
      }

      replicationLag = Array.from(lagByRegion.entries()).flatMap(([region, data]) =>
        data.map((d) => ({
          timestamp: d.timestamp,
          region,
          avgLagMs: d.avgLagMs,
        })),
      );
    } catch {
      replicationLag = [];
    }

    return {
      clusterId: cluster.id,
      clusterIdentifier: cluster.clusterIdentifier,
      isGlobalDatabase: true,
      globalClusterArn: cluster.globalClusterArn,
      globalDatabase: globalDb
        ? {
            id: globalDb.id,
            globalClusterIdentifier: globalDb.globalClusterIdentifier,
            globalClusterArn: globalDb.globalClusterArn,
            primaryRegion: globalDb.primaryRegion,
            replicationStatus: globalDb.replicationStatus,
            storageEncrypted: globalDb.storageEncrypted,
            secondaryClusters: globalDb.secondaryClusters,
            secondaryRegions: globalDb.secondaryRegions,
            lastSyncAt: globalDb.lastSyncAt,
          }
        : null,
      replicationLag,
    };
  }
}
