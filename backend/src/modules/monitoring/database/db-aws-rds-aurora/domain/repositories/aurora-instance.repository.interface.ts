import { AuroraInstance } from "../entities/aurora-instance.entity";

export const AURORA_INSTANCE_REPOSITORY = Symbol("AURORA_INSTANCE_REPOSITORY");

export interface IAuroraInstanceRepository {
  findById(id: string): Promise<AuroraInstance | null>;
  findByClusterTopologyId(clusterTopologyId: string): Promise<AuroraInstance[]>;
  findByInstanceIdentifier(
    organizationId: string,
    instanceIdentifier: string,
  ): Promise<AuroraInstance | null>;
  findWritersByOrganization(orgId: string): Promise<AuroraInstance[]>;
  findReadersByOrganization(orgId: string): Promise<AuroraInstance[]>;
  save(instance: AuroraInstance): Promise<AuroraInstance>;
  saveBatch(instances: AuroraInstance[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByClusterTopologyId(clusterTopologyId: string): Promise<void>;
  countByCluster(clusterTopologyId: string): Promise<number>;
}
