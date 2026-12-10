export interface KubernetesNodeProps {
  id: string;
  clusterId: string;
  name: string;
  uid?: string;
  status: string;
  roles: string[];
  kubernetesVersion?: string;
  osImage?: string;
  containerRuntime?: string;
  cpuCapacity?: string;
  memoryCapacity?: string;
  podCapacity?: number;
  internalIp?: string;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  conditions: Record<string, unknown>[];
  // Describe-level fields
  taints?: Record<string, unknown>[];
  cpuAllocatable?: string;
  memoryAllocatable?: string;
  externalIp?: string;
  architecture?: string;
  images?: Record<string, unknown>[];
  addresses?: Record<string, unknown>[];
  systemInfo?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesNode {
  private constructor(private readonly props: KubernetesNodeProps) {}

  static create(
    props: Omit<KubernetesNodeProps, "createdAt" | "updatedAt">,
  ): KubernetesNode {
    const now = new Date();
    return new KubernetesNode({
      ...props,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: KubernetesNodeProps): KubernetesNode {
    return new KubernetesNode(props);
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
  getRoles(): string[] {
    return [...this.props.roles];
  }
  getKubernetesVersion(): string | undefined {
    return this.props.kubernetesVersion;
  }
  getOsImage(): string | undefined {
    return this.props.osImage;
  }
  getContainerRuntime(): string | undefined {
    return this.props.containerRuntime;
  }
  getCpuCapacity(): string | undefined {
    return this.props.cpuCapacity;
  }
  getMemoryCapacity(): string | undefined {
    return this.props.memoryCapacity;
  }
  getPodCapacity(): number | undefined {
    return this.props.podCapacity;
  }
  getInternalIp(): string | undefined {
    return this.props.internalIp;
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
  getTaints(): Record<string, unknown>[] { return this.props.taints ?? []; }
  getCpuAllocatable(): string | undefined { return this.props.cpuAllocatable; }
  getMemoryAllocatable(): string | undefined { return this.props.memoryAllocatable; }
  getExternalIp(): string | undefined { return this.props.externalIp; }
  getArchitecture(): string | undefined { return this.props.architecture; }
  getImages(): Record<string, unknown>[] { return this.props.images ?? []; }
  getAddresses(): Record<string, unknown>[] { return this.props.addresses ?? []; }
  getSystemInfo(): Record<string, unknown> | undefined { return this.props.systemInfo; }
  getCreatedAt(): Date {
    return this.props.createdAt;
  }
  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  isReady(): boolean {
    return this.props.status === "Ready";
  }

  isControlPlane(): boolean {
    return this.props.roles.some((r) =>
      ["master", "control-plane"].includes(r.toLowerCase()),
    );
  }
}
