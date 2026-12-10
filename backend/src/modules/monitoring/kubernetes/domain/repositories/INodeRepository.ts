import { KubernetesNode } from "../entities";

export interface NodeFilter {
  clusterId: string;
  status?: string;
  name?: string;
}

export interface INodeRepository {
  findById(id: string): Promise<KubernetesNode | null>;
  findByClusterId(clusterId: string): Promise<KubernetesNode[]>;
  findAll(filter: NodeFilter): Promise<KubernetesNode[]>;
  save(node: KubernetesNode): Promise<void>;
  saveMany(nodes: KubernetesNode[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  deleteByClusterId(clusterId: string): Promise<void>;
}

export const NODE_REPOSITORY = "INodeRepository";
