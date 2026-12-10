export enum NodeType {
  SERVER = "server",
  CONTAINER = "container",
  POD = "pod",
  VM = "vm",
  LOAD_BALANCER = "load_balancer",
  GATEWAY = "gateway",
  FIREWALL = "firewall",
  ROUTER = "router",
  SWITCH = "switch",
  DATABASE = "database",
  CACHE = "cache",
  QUEUE = "queue",
  CDN = "cdn",
  DNS_SERVER = "dns",
  EXTERNAL = "external",
  // K8S resource types
  SERVICE = "service",
  INGRESS = "ingress",
  NAMESPACE_NODE = "namespace",
  DEPLOYMENT = "deployment",
}

export enum NetworkNodeStatus {
  HEALTHY = "healthy",
  DEGRADED = "degraded",
  DOWN = "down",
  MAINTENANCE = "maintenance",
  UNKNOWN = "unknown",
}

/** K8S resource type for nodes that represent Kubernetes resources */
export type KubernetesResourceType =
  | "node"
  | "pod"
  | "service"
  | "ingress"
  | "deployment"
  | "statefulset"
  | "daemonset"
  | "namespace"
  | null;

export interface NetworkNode {
  id: string;
  name: string;
  type: NodeType;
  status: NetworkNodeStatus;
  ipAddress?: string;
  hostname?: string;
  port?: number;
  namespace?: string;
  cluster?: string;
  region?: string;
  zone?: string;
  provider?: string;
  isExternal?: boolean;
  countryCode?: string;
  cloudProvider?: string;
  asn?: string;
  tags: string[];
  metadata?: Record<string, unknown>;
  organizationId: string;
  workspaceId?: string;
  // K8S-specific fields
  kubernetesResourceType?: KubernetesResourceType;
  kubernetesId?: string;
  kubernetesClusterName?: string;
  kubernetesNamespace?: string;
  podIP?: string;
  serviceClusterIP?: string;
  parentNodeId?: string;
  kubernetesLabels?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}
