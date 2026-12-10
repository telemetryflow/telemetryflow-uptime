import { AtlasConnectionEntity } from "../entities/atlas-connection.entity";

export const ATLAS_CONNECTION_REPOSITORY = "ATLAS_CONNECTION_REPOSITORY";

export interface IAtlasConnectionRepository {
  findByWorkspace(orgId: string, workspaceId: string): Promise<AtlasConnectionEntity[]>;
  findById(id: string, orgId: string): Promise<AtlasConnectionEntity | null>;
  findActive(): Promise<AtlasConnectionEntity[]>;
  findByOrgId(orgId: string): Promise<{ items: AtlasConnectionEntity[]; total: number }>;
  findPaginated(orgId: string, page: number, limit: number): Promise<{ items: AtlasConnectionEntity[]; total: number }>;
  save(entity: AtlasConnectionEntity): Promise<AtlasConnectionEntity>;
  update(id: string, orgId: string, data: Partial<AtlasConnectionEntity>): Promise<AtlasConnectionEntity>;
  softDelete(id: string, orgId: string): Promise<void>;
}
