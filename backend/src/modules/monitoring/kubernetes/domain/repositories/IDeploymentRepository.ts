import { KubernetesDeployment } from "../entities/KubernetesDeployment";

export interface DeploymentFilter {
  clusterId: string;
  organizationId: string;
  namespaceId?: string;
  name?: string;
  status?: "healthy" | "progressing" | "degraded" | "failed";
  labels?: Record<string, string>;
}

export interface DeploymentPagination {
  page: number;
  limit: number;
}

export interface DeploymentListResult {
  deployments: KubernetesDeployment[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IDeploymentRepository {
  findById(id: string): Promise<KubernetesDeployment | null>;
  findByClusterId(
    clusterId: string,
    pagination: DeploymentPagination,
  ): Promise<DeploymentListResult>;
  findByNamespaceId(
    namespaceId: string,
    pagination: DeploymentPagination,
  ): Promise<DeploymentListResult>;
  findAll(
    filter: DeploymentFilter,
    pagination: DeploymentPagination,
  ): Promise<DeploymentListResult>;
  findByName(
    clusterId: string,
    namespaceId: string,
    name: string,
  ): Promise<KubernetesDeployment | null>;
  save(deployment: KubernetesDeployment): Promise<void>;
  saveMany(deployments: KubernetesDeployment[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
  deleteByNamespaceId(namespaceId: string): Promise<void>;
  countByClusterId(clusterId: string): Promise<number>;
  countByNamespaceId(namespaceId: string): Promise<number>;
}

export const DEPLOYMENT_REPOSITORY = "IDeploymentRepository";
