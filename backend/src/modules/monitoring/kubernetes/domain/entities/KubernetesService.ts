/**
 * Kubernetes Service Entity
 * Represents a K8s Service resource (ClusterIP, NodePort, LoadBalancer, ExternalName).
 */

export interface ServicePortProps {
  name: string;
  protocol: string;
  port: number;
  targetPort: string;
  nodePort?: number;
}

export interface KubernetesServiceProps {
  id: string;
  clusterId: string;
  namespaceId?: string;
  organizationId?: string;
  name: string;
  namespace: string;
  type: string; // ClusterIP | NodePort | LoadBalancer | ExternalName
  clusterIP?: string;
  externalIPs: string[];
  ports: ServicePortProps[];
  selector: Record<string, string>;
  endpointCount: number;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  // Describe-level fields
  sessionAffinity?: string;
  externalTrafficPolicy?: string;
  healthCheckNodePort?: number;
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesService {
  private constructor(private readonly props: KubernetesServiceProps) {}

  static create(
    props: Omit<KubernetesServiceProps, "createdAt" | "updatedAt">,
  ): KubernetesService {
    const now = new Date();
    return new KubernetesService({ ...props, createdAt: now, updatedAt: now });
  }

  static reconstitute(props: KubernetesServiceProps): KubernetesService {
    return new KubernetesService(props);
  }

  getId(): string { return this.props.id; }
  getClusterId(): string { return this.props.clusterId; }
  getNamespaceId(): string | undefined { return this.props.namespaceId; }
  getOrganizationId(): string | undefined { return this.props.organizationId; }
  getName(): string { return this.props.name; }
  getNamespace(): string { return this.props.namespace; }
  getType(): string { return this.props.type; }
  getClusterIP(): string | undefined { return this.props.clusterIP; }
  getExternalIPs(): string[] { return [...this.props.externalIPs]; }
  getPorts(): ServicePortProps[] { return [...this.props.ports]; }
  getSelector(): Record<string, string> { return { ...this.props.selector }; }
  getEndpointCount(): number { return this.props.endpointCount; }
  getLabels(): Record<string, string> { return { ...this.props.labels }; }
  getAnnotations(): Record<string, string> { return { ...this.props.annotations }; }
  getSessionAffinity(): string | undefined { return this.props.sessionAffinity; }
  getExternalTrafficPolicy(): string | undefined { return this.props.externalTrafficPolicy; }
  getHealthCheckNodePort(): number | undefined { return this.props.healthCheckNodePort; }
  getCreatedAt(): Date { return this.props.createdAt; }
  getUpdatedAt(): Date { return this.props.updatedAt; }

  isExternallyAccessible(): boolean {
    return ["NodePort", "LoadBalancer"].includes(this.props.type);
  }

  hasEndpoints(): boolean {
    return this.props.endpointCount > 0;
  }

  getFormattedPorts(): string {
    if (this.props.ports.length === 0) return "-";
    return this.props.ports
      .map((p) => {
        const name = p.name ? `:${p.name}` : "";
        return `${p.port}${name}/${p.protocol}`;
      })
      .join(", ");
  }

  getFormattedExternalIP(): string {
    if (this.props.externalIPs.length === 0) return "-";
    return this.props.externalIPs.join(", ");
  }

  getHealthStatus(): "healthy" | "warning" | "error" {
    if (this.props.type === "ExternalName") return "healthy";
    if (this.props.endpointCount === 0) return "warning";
    return "healthy";
  }

  toProps(): KubernetesServiceProps {
    return { ...this.props };
  }
}
