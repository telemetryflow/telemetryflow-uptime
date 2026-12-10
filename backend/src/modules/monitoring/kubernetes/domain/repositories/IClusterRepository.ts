import { KubernetesCluster } from "../aggregates";
import { ClusterId } from "../value-objects";

export interface ClusterFilter {
  organizationId?: string;
  workspaceId?: string;
  tenantId?: string;
  provider?: string;
  status?: string;
  name?: string;
  region?: string;
}

export interface ClusterPagination {
  page: number;
  limit: number;
}

export interface ClusterListResult {
  clusters: KubernetesCluster[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IClusterRepository {
  findById(id: ClusterId): Promise<KubernetesCluster | null>;
  findByName(
    name: string,
    organizationId: string,
  ): Promise<KubernetesCluster | null>;
  findAll(
    filter: ClusterFilter,
    pagination: ClusterPagination,
  ): Promise<ClusterListResult>;
  save(cluster: KubernetesCluster): Promise<void>;
  delete(id: ClusterId): Promise<void>;
  softDelete(id: ClusterId): Promise<void>;
}

export const CLUSTER_REPOSITORY = "IClusterRepository";
