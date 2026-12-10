/**
 * Kubernetes HTTPRoute (Gateway API) Entity
 * Represents a K8s HTTPRoute resource with parent refs, hostnames, and routing rules.
 */

export interface HttpRouteParentRefProps {
  name: string;
  namespace: string;
  sectionName: string;
}

export interface HttpRouteMatchProps {
  pathType: string;
  pathValue: string;
  method: string;
}

export interface HttpRouteBackendRefProps {
  name: string;
  namespace: string;
  port: number;
  weight: number;
}

export interface HttpRouteRuleProps {
  matches: HttpRouteMatchProps[];
  backendRefs: HttpRouteBackendRefProps[];
}

export interface KubernetesHttpRouteProps {
  id: string;
  clusterId: string;
  namespaceId?: string;
  organizationId?: string;
  name: string;
  namespace: string;
  parentRefs: HttpRouteParentRefProps[];
  hostnames: string[];
  rules: HttpRouteRuleProps[];
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesHttpRoute {
  private constructor(private readonly props: KubernetesHttpRouteProps) {}

  static create(
    props: Omit<KubernetesHttpRouteProps, "createdAt" | "updatedAt">,
  ): KubernetesHttpRoute {
    const now = new Date();
    return new KubernetesHttpRoute({ ...props, createdAt: now, updatedAt: now });
  }

  static reconstitute(props: KubernetesHttpRouteProps): KubernetesHttpRoute {
    return new KubernetesHttpRoute(props);
  }

  getId(): string { return this.props.id; }
  getClusterId(): string { return this.props.clusterId; }
  getNamespaceId(): string | undefined { return this.props.namespaceId; }
  getOrganizationId(): string | undefined { return this.props.organizationId; }
  getName(): string { return this.props.name; }
  getNamespace(): string { return this.props.namespace; }
  getParentRefs(): HttpRouteParentRefProps[] { return [...this.props.parentRefs]; }
  getHostnames(): string[] { return [...this.props.hostnames]; }
  getRules(): HttpRouteRuleProps[] { return [...this.props.rules]; }
  getCreatedAt(): Date { return this.props.createdAt; }
  getUpdatedAt(): Date { return this.props.updatedAt; }

  getRuleCount(): number { return this.props.rules.length; }

  toProps(): KubernetesHttpRouteProps { return { ...this.props }; }
}
