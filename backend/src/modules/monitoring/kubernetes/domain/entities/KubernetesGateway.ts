/**
 * Kubernetes Gateway (Gateway API) Entity
 * Represents a K8s Gateway resource with listeners, addresses, and attached-route count.
 */

export interface GatewayListenerProps {
  name: string;
  protocol: string;
  port: number;
  tlsMode: string;
}

export interface GatewayAddressProps {
  type: string;
  value: string;
}

export interface KubernetesGatewayProps {
  id: string;
  clusterId: string;
  namespaceId?: string;
  organizationId?: string;
  name: string;
  namespace: string;
  gatewayClassName: string;
  listeners: GatewayListenerProps[];
  addresses: GatewayAddressProps[];
  attachedRoutes: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesGateway {
  private constructor(private readonly props: KubernetesGatewayProps) {}

  static create(
    props: Omit<KubernetesGatewayProps, "createdAt" | "updatedAt">,
  ): KubernetesGateway {
    const now = new Date();
    return new KubernetesGateway({ ...props, createdAt: now, updatedAt: now });
  }

  static reconstitute(props: KubernetesGatewayProps): KubernetesGateway {
    return new KubernetesGateway(props);
  }

  getId(): string { return this.props.id; }
  getClusterId(): string { return this.props.clusterId; }
  getNamespaceId(): string | undefined { return this.props.namespaceId; }
  getOrganizationId(): string | undefined { return this.props.organizationId; }
  getName(): string { return this.props.name; }
  getNamespace(): string { return this.props.namespace; }
  getGatewayClassName(): string { return this.props.gatewayClassName; }
  getListeners(): GatewayListenerProps[] { return [...this.props.listeners]; }
  getAddresses(): GatewayAddressProps[] { return [...this.props.addresses]; }
  getAttachedRoutes(): number { return this.props.attachedRoutes; }
  getStatus(): string { return this.props.status; }
  getCreatedAt(): Date { return this.props.createdAt; }
  getUpdatedAt(): Date { return this.props.updatedAt; }

  getListenerCount(): number { return this.props.listeners.length; }

  toProps(): KubernetesGatewayProps { return { ...this.props }; }
}
