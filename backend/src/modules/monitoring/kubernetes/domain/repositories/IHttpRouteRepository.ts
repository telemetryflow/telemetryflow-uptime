import { KubernetesHttpRoute } from "../entities/KubernetesHttpRoute";

export const KUBERNETES_HTTP_ROUTE_REPOSITORY = "KUBERNETES_HTTP_ROUTE_REPOSITORY";

export interface HttpRouteFilter {
  clusterId: string;
  organizationId?: string;
  namespaceId?: string;
  name?: string;
}

export interface HttpRoutePagination {
  page: number;
  limit: number;
}

export interface HttpRouteListResult {
  httpRoutes: KubernetesHttpRoute[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IKubernetesHttpRouteRepository {
  findById(id: string): Promise<KubernetesHttpRoute | null>;
  findByClusterId(clusterId: string): Promise<KubernetesHttpRoute[]>;
  findAll(filter: HttpRouteFilter, pagination: HttpRoutePagination): Promise<HttpRouteListResult>;
  save(httpRoute: KubernetesHttpRoute): Promise<void>;
  saveMany(httpRoutes: KubernetesHttpRoute[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
  deleteByNamespaceId(namespaceId: string): Promise<void>;
  countByClusterId(clusterId: string): Promise<number>;
}
