import { KubernetesNamespace } from "../entities";

export interface NamespaceFilter {
  clusterId: string;
  status?: string;
  name?: string;
}

export interface INamespaceRepository {
  findById(id: string): Promise<KubernetesNamespace | null>;
  findByClusterId(clusterId: string): Promise<KubernetesNamespace[]>;
  findAll(filter: NamespaceFilter): Promise<KubernetesNamespace[]>;
  save(namespace: KubernetesNamespace): Promise<void>;
  saveMany(namespaces: KubernetesNamespace[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
}

export const NAMESPACE_REPOSITORY = "INamespaceRepository";
