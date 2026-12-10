import { KubernetesWorkload } from "../entities/KubernetesWorkload";

export const WORKLOAD_REPOSITORY = "WORKLOAD_REPOSITORY";

export interface WorkloadFilter {
  clusterId: string;
  organizationId?: string;
  namespaceId?: string;
  kind?: string;
  name?: string;
}

export interface WorkloadPagination {
  page: number;
  limit: number;
}

export interface WorkloadListResult {
  workloads: KubernetesWorkload[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IWorkloadRepository {
  findById(id: string): Promise<KubernetesWorkload | null>;
  findByClusterId(clusterId: string): Promise<KubernetesWorkload[]>;
  findAll(
    filter: WorkloadFilter,
    pagination: WorkloadPagination,
  ): Promise<WorkloadListResult>;
  save(workload: KubernetesWorkload): Promise<void>;
  saveMany(workloads: KubernetesWorkload[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
  deleteByNamespaceId(namespaceId: string): Promise<void>;
  countByClusterId(clusterId: string): Promise<number>;
}
