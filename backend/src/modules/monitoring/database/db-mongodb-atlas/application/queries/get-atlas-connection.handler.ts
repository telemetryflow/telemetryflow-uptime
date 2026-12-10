import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetAtlasConnectionQuery } from "./get-atlas-connection.query";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import {
  ATLAS_CLUSTER_REPOSITORY,
  IAtlasClusterRepository,
} from "../../domain/repositories/atlas-cluster.repository.interface";

export interface GetAtlasConnectionResult {
  id: string;
  name: string;
  publicKey: string;
  groupId: string;
  orgIdAtlas?: string;
  status: string;
  collectionInterval: number;
  lastSyncAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  clusters: Array<{
    id: string;
    clusterName: string;
    clusterType: string;
    providerName: string;
    regionName: string;
    mongoDBVersion: string;
    stateName: string;
    mongoURI: string;
    diskSizeGB: number | null;
  }>;
}

@QueryHandler(GetAtlasConnectionQuery)
export class GetAtlasConnectionHandler
  implements IQueryHandler<GetAtlasConnectionQuery, GetAtlasConnectionResult>
{
  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
    @Inject(ATLAS_CLUSTER_REPOSITORY)
    private readonly clusterRepo: IAtlasClusterRepository,
  ) {}

  async execute(query: GetAtlasConnectionQuery): Promise<GetAtlasConnectionResult> {
    const connection = await this.connectionRepo.findById(query.id, query.orgId);
    if (!connection) {
      throw new NotFoundException(`Atlas connection '${query.id}' not found`);
    }

    const clusters = await this.clusterRepo.findByConnection(query.id, query.orgId);

    return {
      id: connection.id,
      name: connection.name,
      publicKey: connection.publicKey,
      groupId: connection.atlasGroupId,
      orgIdAtlas: connection.atlasOrgId,
      status: connection.status,
      collectionInterval: connection.collectionInterval,
      lastSyncAt: connection.lastSyncAt,
      createdAt: connection.createdAt,
      updatedAt: connection.updatedAt,
      clusters: clusters.map((c) => ({
        id: c.id,
        clusterName: c.clusterName,
        clusterType: c.clusterType,
        providerName: c.providerName,
        regionName: c.regionName,
        mongoDBVersion: c.mongodbVersion,
        stateName: c.stateName,
        mongoURI: c.connectionStringSrv,
        diskSizeGB: c.diskSizeGb,
      })),
    };
  }
}
