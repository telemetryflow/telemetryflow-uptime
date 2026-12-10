import { AtlasClusterEntity } from "../entities/atlas-cluster.entity";

export const ATLAS_CLUSTER_REPOSITORY = "ATLAS_CLUSTER_REPOSITORY";

export interface IAtlasClusterRepository {
  findByConnection(connectionId: string, orgId: string): Promise<AtlasClusterEntity[]>;
  findById(id: string, orgId: string): Promise<AtlasClusterEntity | null>;
  findByName(connectionId: string, clusterName: string): Promise<AtlasClusterEntity | null>;
  save(entity: AtlasClusterEntity): Promise<AtlasClusterEntity>;
  saveBatch(entities: AtlasClusterEntity[]): Promise<void>;
  update(id: string, orgId: string, data: Partial<AtlasClusterEntity>): Promise<AtlasClusterEntity>;
  softDelete(id: string): Promise<void>;
  softDeleteByConnection(connectionId: string, orgId: string): Promise<void>;
}
