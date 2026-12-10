import { AuroraCluster } from "../aggregates/aurora-cluster.aggregate";

export const AURORA_CLUSTER_REPOSITORY = Symbol("AURORA_CLUSTER_REPOSITORY");

export interface IAuroraClusterRepository {
  findById(id: string): Promise<AuroraCluster | null>;
  findByOrgAndIdentifier(
    orgId: string,
    identifier: string,
  ): Promise<AuroraCluster | null>;
  findByOrganization(orgId: string): Promise<AuroraCluster[]>;
  findByDbConnectionId(dbConnectionId: string): Promise<AuroraCluster | null>;
  save(cluster: AuroraCluster): Promise<AuroraCluster>;
  delete(id: string): Promise<void>;
  countByOrganization(orgId: string): Promise<number>;
  countByStatus(orgId: string, status: string): Promise<number>;
}
