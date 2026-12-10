import { KubernetesIngress } from "../entities/KubernetesIngress";

export const KUBERNETES_INGRESS_REPOSITORY = "KUBERNETES_INGRESS_REPOSITORY";

export interface IngressFilter {
  clusterId: string;
  organizationId?: string;
  namespaceId?: string;
  name?: string;
}

export interface IngressPagination {
  page: number;
  limit: number;
}

export interface IngressListResult {
  ingresses: KubernetesIngress[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IKubernetesIngressRepository {
  findById(id: string): Promise<KubernetesIngress | null>;
  findByClusterId(clusterId: string): Promise<KubernetesIngress[]>;
  findAll(filter: IngressFilter, pagination: IngressPagination): Promise<IngressListResult>;
  save(ingress: KubernetesIngress): Promise<void>;
  saveMany(ingresses: KubernetesIngress[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
  deleteByNamespaceId(namespaceId: string): Promise<void>;
  countByClusterId(clusterId: string): Promise<number>;
}
