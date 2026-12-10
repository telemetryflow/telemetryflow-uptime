/**
 * Kubernetes Ingress Entity
 * Represents a K8s Ingress resource with rules, TLS config, and load balancer addresses.
 */

export interface IngressRuleProps {
  host: string;
  paths: { path: string; pathType: string; serviceName: string; servicePort: string }[];
}

export interface IngressTLSProps {
  hosts: string[];
  secretName: string;
}

export interface KubernetesIngressProps {
  id: string;
  clusterId: string;
  namespaceId?: string;
  organizationId?: string;
  name: string;
  namespace: string;
  ingressClass: string;
  rules: IngressRuleProps[];
  tls: IngressTLSProps[];
  loadBalancers: string[];
  labels: Record<string, string>;
  annotations: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesIngress {
  private constructor(private readonly props: KubernetesIngressProps) {}

  static create(
    props: Omit<KubernetesIngressProps, "createdAt" | "updatedAt">,
  ): KubernetesIngress {
    const now = new Date();
    return new KubernetesIngress({ ...props, createdAt: now, updatedAt: now });
  }

  static reconstitute(props: KubernetesIngressProps): KubernetesIngress {
    return new KubernetesIngress(props);
  }

  getId(): string { return this.props.id; }
  getClusterId(): string { return this.props.clusterId; }
  getNamespaceId(): string | undefined { return this.props.namespaceId; }
  getOrganizationId(): string | undefined { return this.props.organizationId; }
  getName(): string { return this.props.name; }
  getNamespace(): string { return this.props.namespace; }
  getIngressClass(): string { return this.props.ingressClass; }
  getRules(): IngressRuleProps[] { return [...this.props.rules]; }
  getTLS(): IngressTLSProps[] { return [...this.props.tls]; }
  getLoadBalancers(): string[] { return [...this.props.loadBalancers]; }
  getLabels(): Record<string, string> { return { ...this.props.labels }; }
  getAnnotations(): Record<string, string> { return { ...this.props.annotations }; }
  getCreatedAt(): Date { return this.props.createdAt; }
  getUpdatedAt(): Date { return this.props.updatedAt; }

  hasTLS(): boolean { return this.props.tls.length > 0; }
  getRuleCount(): number { return this.props.rules.length; }

  getHosts(): string[] {
    return this.props.rules.map((r) => r.host).filter(Boolean);
  }

  toProps(): KubernetesIngressProps { return { ...this.props }; }
}
