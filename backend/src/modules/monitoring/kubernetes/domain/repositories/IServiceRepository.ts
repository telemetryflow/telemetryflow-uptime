import { KubernetesService } from "../entities/KubernetesService";

export const KUBERNETES_SERVICE_REPOSITORY = "KUBERNETES_SERVICE_REPOSITORY";

export interface ServiceFilter {
  clusterId: string;
  organizationId?: string;
  namespaceId?: string;
  type?: string;
  name?: string;
}

export interface ServicePagination {
  page: number;
  limit: number;
}

export interface ServiceListResult {
  services: KubernetesService[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IKubernetesServiceRepository {
  findById(id: string): Promise<KubernetesService | null>;
  findByClusterId(clusterId: string): Promise<KubernetesService[]>;
  findAll(
    filter: ServiceFilter,
    pagination: ServicePagination,
  ): Promise<ServiceListResult>;
  save(service: KubernetesService): Promise<void>;
  saveMany(services: KubernetesService[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
  deleteByNamespaceId(namespaceId: string): Promise<void>;
  countByClusterId(clusterId: string): Promise<number>;
}
