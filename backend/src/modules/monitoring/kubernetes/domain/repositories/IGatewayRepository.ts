import { KubernetesGateway } from "../entities/KubernetesGateway";

export const KUBERNETES_GATEWAY_REPOSITORY = "KUBERNETES_GATEWAY_REPOSITORY";

export interface GatewayFilter {
  clusterId: string;
  organizationId?: string;
  namespaceId?: string;
  name?: string;
}

export interface GatewayPagination {
  page: number;
  limit: number;
}

export interface GatewayListResult {
  gateways: KubernetesGateway[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IKubernetesGatewayRepository {
  findById(id: string): Promise<KubernetesGateway | null>;
  findByClusterId(clusterId: string): Promise<KubernetesGateway[]>;
  findAll(filter: GatewayFilter, pagination: GatewayPagination): Promise<GatewayListResult>;
  save(gateway: KubernetesGateway): Promise<void>;
  saveMany(gateways: KubernetesGateway[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
  deleteByNamespaceId(namespaceId: string): Promise<void>;
  countByClusterId(clusterId: string): Promise<number>;
}
