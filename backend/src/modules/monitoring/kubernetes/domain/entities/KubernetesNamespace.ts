export interface NamespaceResourceQuotaUsage {
  used: string;
  hard: string;
}

export interface NamespaceResourceQuota {
  cpu?: NamespaceResourceQuotaUsage;
  memory?: NamespaceResourceQuotaUsage;
  pods?: NamespaceResourceQuotaUsage;
}

export interface KubernetesNamespaceProps {
  id: string;
  clusterId: string;
  name: string;
  uid?: string;
  status: string;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  resourceQuota?: NamespaceResourceQuota;
  limitRanges?: Record<string, unknown>[];
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesNamespace {
  private constructor(private readonly props: KubernetesNamespaceProps) {}

  static create(
    props: Omit<KubernetesNamespaceProps, "createdAt" | "updatedAt">,
  ): KubernetesNamespace {
    const now = new Date();
    return new KubernetesNamespace({
      ...props,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: KubernetesNamespaceProps): KubernetesNamespace {
    return new KubernetesNamespace(props);
  }

  getId(): string {
    return this.props.id;
  }
  getClusterId(): string {
    return this.props.clusterId;
  }
  getName(): string {
    return this.props.name;
  }
  getUid(): string | undefined {
    return this.props.uid;
  }
  getStatus(): string {
    return this.props.status;
  }
  getLabels(): Record<string, string> {
    return { ...this.props.labels };
  }
  getAnnotations(): Record<string, string> {
    return { ...this.props.annotations };
  }
  getResourceQuota(): NamespaceResourceQuota | undefined {
    return this.props.resourceQuota;
  }
  getLimitRanges(): Record<string, unknown>[] {
    return this.props.limitRanges ?? [];
  }
  getCreatedAt(): Date {
    return this.props.createdAt;
  }
  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  isActive(): boolean {
    return this.props.status === "Active";
  }

  isSystemNamespace(): boolean {
    return [
      "kube-system",
      "kube-public",
      "kube-node-lease",
      "default",
    ].includes(this.props.name);
  }
}
