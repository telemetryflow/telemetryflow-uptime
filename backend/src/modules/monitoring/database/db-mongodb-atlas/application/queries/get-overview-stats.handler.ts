import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { GetOverviewStatsQuery } from "./get-overview-stats.query";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import {
  ATLAS_CLUSTER_REPOSITORY,
  IAtlasClusterRepository,
} from "../../domain/repositories/atlas-cluster.repository.interface";

export interface ConnectionSummary {
  id: string;
  name: string;
  status: string;
  groupId: string;
  clusterCount: number;
  lastSyncAt: Date | null;
}

export interface GetOverviewStatsResult {
  totalConnections: number;
  activeConnections: number;
  inactiveConnections: number;
  totalClusters: number;
  connections: ConnectionSummary[];
}

@QueryHandler(GetOverviewStatsQuery)
export class GetOverviewStatsHandler
  implements IQueryHandler<GetOverviewStatsQuery, GetOverviewStatsResult>
{
  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
    @Inject(ATLAS_CLUSTER_REPOSITORY)
    private readonly clusterRepo: IAtlasClusterRepository,
  ) {}

  async execute(query: GetOverviewStatsQuery): Promise<GetOverviewStatsResult> {
    const { items: connections } = await this.connectionRepo.findByOrgId(query.orgId);

    let activeConnections = 0;
    let inactiveConnections = 0;
    let totalClusters = 0;
    const connectionSummaries: ConnectionSummary[] = [];

    for (const conn of connections) {
      if (conn.status === "active") {
        activeConnections++;
      } else {
        inactiveConnections++;
      }

      const clusters = await this.clusterRepo.findByConnection(conn.id, query.orgId);
      totalClusters += clusters.length;

      connectionSummaries.push({
        id: conn.id,
        name: conn.name,
        status: conn.status,
        groupId: conn.atlasGroupId,
        clusterCount: clusters.length,
        lastSyncAt: conn.lastSyncAt,
      });
    }

    return {
      totalConnections: connections.length,
      activeConnections,
      inactiveConnections,
      totalClusters,
      connections: connectionSummaries,
    };
  }
}
