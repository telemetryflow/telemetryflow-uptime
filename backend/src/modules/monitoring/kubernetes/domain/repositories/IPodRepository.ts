import { KubernetesPod } from "../entities";

export interface PodFilter {
  clusterId: string;
  namespaceId?: string;
  nodeId?: string;
  phase?: string;
  name?: string;
}

export interface PodPagination {
  page: number;
  limit: number;
}

export interface PodListResult {
  pods: KubernetesPod[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IPodRepository {
  findById(id: string): Promise<KubernetesPod | null>;
  findByClusterId(
    clusterId: string,
    pagination: PodPagination,
  ): Promise<PodListResult>;
  findByNamespaceId(
    namespaceId: string,
    pagination: PodPagination,
  ): Promise<PodListResult>;
  findAll(filter: PodFilter, pagination: PodPagination): Promise<PodListResult>;
  save(pod: KubernetesPod): Promise<void>;
  saveMany(pods: KubernetesPod[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
}

export const POD_REPOSITORY = "IPodRepository";
