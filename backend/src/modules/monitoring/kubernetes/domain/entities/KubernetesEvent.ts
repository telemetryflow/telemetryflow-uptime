/**
 * Kubernetes Event Entity
 * Represents a K8s Event resource (Normal or Warning events).
 */

export type K8sEventType = "Normal" | "Warning";

export interface KubernetesEventProps {
  id: string;
  clusterId: string;
  namespaceId?: string;
  organizationId?: string;
  type: K8sEventType;
  reason: string;
  message: string;
  source: string;
  involvedKind: string;
  involvedName: string;
  namespace?: string;
  count: number;
  firstTimestamp: Date;
  lastTimestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesEvent {
  private constructor(private readonly props: KubernetesEventProps) {}

  static create(
    props: Omit<KubernetesEventProps, "createdAt" | "updatedAt">,
  ): KubernetesEvent {
    const now = new Date();
    return new KubernetesEvent({ ...props, createdAt: now, updatedAt: now });
  }

  static reconstitute(props: KubernetesEventProps): KubernetesEvent {
    return new KubernetesEvent(props);
  }

  getId(): string {
    return this.props.id;
  }
  getClusterId(): string {
    return this.props.clusterId;
  }
  getNamespaceId(): string | undefined {
    return this.props.namespaceId;
  }
  getOrganizationId(): string | undefined {
    return this.props.organizationId;
  }
  getType(): K8sEventType {
    return this.props.type;
  }
  getReason(): string {
    return this.props.reason;
  }
  getMessage(): string {
    return this.props.message;
  }
  getSource(): string {
    return this.props.source;
  }
  getInvolvedKind(): string {
    return this.props.involvedKind;
  }
  getInvolvedName(): string {
    return this.props.involvedName;
  }
  getNamespace(): string | undefined {
    return this.props.namespace;
  }
  getCount(): number {
    return this.props.count;
  }
  getFirstTimestamp(): Date {
    return this.props.firstTimestamp;
  }
  getLastTimestamp(): Date {
    return this.props.lastTimestamp;
  }
  getCreatedAt(): Date {
    return this.props.createdAt;
  }
  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  isWarning(): boolean {
    return this.props.type === "Warning";
  }

  isRecent(thresholdMs = 3600000): boolean {
    return Date.now() - this.props.lastTimestamp.getTime() < thresholdMs;
  }

  toProps(): KubernetesEventProps {
    return { ...this.props };
  }
}
