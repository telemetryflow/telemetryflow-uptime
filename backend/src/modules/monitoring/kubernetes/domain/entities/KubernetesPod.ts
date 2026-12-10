export interface ContainerInfo {
  name: string;
  image: string;
  ready: boolean;
  restartCount: number;
  state: string;
}

export interface KubernetesPodProps {
  id: string;
  clusterId: string;
  namespaceId?: string;
  nodeId?: string;
  name: string;
  uid?: string;
  phase: string;
  ip?: string;
  qosClass?: string;
  restartCount: number;
  startTime?: Date;
  containers: ContainerInfo[];
  labels: Record<string, string>;
  annotations: Record<string, string>;
  conditions: Record<string, unknown>[];
  // Describe-level fields
  tolerations?: Record<string, unknown>[];
  volumes?: Record<string, unknown>[];
  initContainers?: Record<string, unknown>[];
  ownerKind?: string;
  ownerName?: string;
  serviceAccount?: string;
  priority?: number;
  priorityClass?: string;
  dnsPolicy?: string;
  hostNetwork?: boolean;
  nodeSelector?: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesPod {
  private constructor(private readonly props: KubernetesPodProps) {}

  static create(
    props: Omit<KubernetesPodProps, "createdAt" | "updatedAt">,
  ): KubernetesPod {
    const now = new Date();
    return new KubernetesPod({
      ...props,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: KubernetesPodProps): KubernetesPod {
    return new KubernetesPod(props);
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
  getNodeId(): string | undefined {
    return this.props.nodeId;
  }
  getName(): string {
    return this.props.name;
  }
  getUid(): string | undefined {
    return this.props.uid;
  }
  getPhase(): string {
    return this.props.phase;
  }
  getIp(): string | undefined {
    return this.props.ip;
  }
  getQosClass(): string | undefined {
    return this.props.qosClass;
  }
  getRestartCount(): number {
    return this.props.restartCount;
  }
  getStartTime(): Date | undefined {
    return this.props.startTime;
  }
  getContainers(): ContainerInfo[] {
    return [...this.props.containers];
  }
  getLabels(): Record<string, string> {
    return { ...this.props.labels };
  }
  getAnnotations(): Record<string, string> {
    return { ...this.props.annotations };
  }
  getConditions(): Record<string, unknown>[] {
    return [...this.props.conditions];
  }
  getTolerations(): Record<string, unknown>[] { return this.props.tolerations ?? []; }
  getVolumes(): Record<string, unknown>[] { return this.props.volumes ?? []; }
  getInitContainers(): Record<string, unknown>[] { return this.props.initContainers ?? []; }
  getOwnerKind(): string | undefined { return this.props.ownerKind; }
  getOwnerName(): string | undefined { return this.props.ownerName; }
  getServiceAccount(): string | undefined { return this.props.serviceAccount; }
  getPriority(): number | undefined { return this.props.priority; }
  getPriorityClass(): string | undefined { return this.props.priorityClass; }
  getDnsPolicy(): string | undefined { return this.props.dnsPolicy; }
  getHostNetwork(): boolean { return this.props.hostNetwork ?? false; }
  getNodeSelector(): Record<string, string> { return this.props.nodeSelector ?? {}; }
  getCreatedAt(): Date {
    return this.props.createdAt;
  }
  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  isRunning(): boolean {
    return this.props.phase === "Running";
  }

  isSucceeded(): boolean {
    return this.props.phase === "Succeeded";
  }

  isFailed(): boolean {
    return this.props.phase === "Failed";
  }

  isPending(): boolean {
    return this.props.phase === "Pending";
  }

  hasRestarts(): boolean {
    return this.props.restartCount > 0;
  }
}
