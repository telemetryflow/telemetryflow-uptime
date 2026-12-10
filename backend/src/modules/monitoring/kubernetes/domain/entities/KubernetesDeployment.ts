/**
 * Kubernetes Deployment Entity
 * Represents a K8s Deployment resource with its state and configuration
 */

export interface DeploymentContainerSpec {
  name: string;
  image: string;
  ports: { containerPort: number; protocol: string }[];
  resources?: {
    requests?: { cpu?: string; memory?: string };
    limits?: { cpu?: string; memory?: string };
  };
  env?: { name: string; value?: string; valueFrom?: Record<string, unknown> }[];
}

export interface DeploymentStrategy {
  type: "RollingUpdate" | "Recreate";
  rollingUpdate?: {
    maxUnavailable?: string | number;
    maxSurge?: string | number;
  };
}

export interface DeploymentCondition {
  type: string;
  status: "True" | "False" | "Unknown";
  reason?: string;
  message?: string;
  lastTransitionTime?: Date;
  lastUpdateTime?: Date;
}

export interface KubernetesDeploymentProps {
  id: string;
  clusterId: string;
  namespaceId: string;
  organizationId: string;
  name: string;
  uid?: string;
  replicas: number;
  readyReplicas: number;
  availableReplicas: number;
  unavailableReplicas: number;
  updatedReplicas: number;
  strategy: DeploymentStrategy;
  containers: DeploymentContainerSpec[];
  labels: Record<string, string>;
  annotations: Record<string, string>;
  selector: Record<string, string>;
  conditions: DeploymentCondition[];
  generation: number;
  observedGeneration?: number;
  // Describe-level fields
  minReadySeconds?: number;
  revisionHistoryLimit?: number;
  progressDeadlineSeconds?: number;
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesDeployment {
  private constructor(private readonly props: KubernetesDeploymentProps) {}

  static create(
    props: Omit<KubernetesDeploymentProps, "createdAt" | "updatedAt">,
  ): KubernetesDeployment {
    const now = new Date();
    return new KubernetesDeployment({
      ...props,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: KubernetesDeploymentProps): KubernetesDeployment {
    return new KubernetesDeployment(props);
  }

  // Getters
  getId(): string {
    return this.props.id;
  }
  getClusterId(): string {
    return this.props.clusterId;
  }
  getNamespaceId(): string {
    return this.props.namespaceId;
  }
  getOrganizationId(): string {
    return this.props.organizationId;
  }
  getName(): string {
    return this.props.name;
  }
  getUid(): string | undefined {
    return this.props.uid;
  }
  getReplicas(): number {
    return this.props.replicas;
  }
  getReadyReplicas(): number {
    return this.props.readyReplicas;
  }
  getAvailableReplicas(): number {
    return this.props.availableReplicas;
  }
  getUnavailableReplicas(): number {
    return this.props.unavailableReplicas;
  }
  getUpdatedReplicas(): number {
    return this.props.updatedReplicas;
  }
  getStrategy(): DeploymentStrategy {
    return { ...this.props.strategy };
  }
  getContainers(): DeploymentContainerSpec[] {
    return [...this.props.containers];
  }
  getLabels(): Record<string, string> {
    return { ...this.props.labels };
  }
  getAnnotations(): Record<string, string> {
    return { ...this.props.annotations };
  }
  getSelector(): Record<string, string> {
    return { ...this.props.selector };
  }
  getConditions(): DeploymentCondition[] {
    return [...this.props.conditions];
  }
  getGeneration(): number {
    return this.props.generation;
  }
  getObservedGeneration(): number | undefined {
    return this.props.observedGeneration;
  }
  getMinReadySeconds(): number { return this.props.minReadySeconds ?? 0; }
  getRevisionHistoryLimit(): number | undefined { return this.props.revisionHistoryLimit; }
  getProgressDeadlineSeconds(): number | undefined { return this.props.progressDeadlineSeconds; }
  getCreatedAt(): Date {
    return this.props.createdAt;
  }
  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  // Business Logic Methods
  isReady(): boolean {
    return (
      this.props.readyReplicas === this.props.replicas &&
      this.props.availableReplicas === this.props.replicas
    );
  }

  isProgressing(): boolean {
    const progressingCondition = this.props.conditions.find(
      (c) => c.type === "Progressing",
    );
    return progressingCondition?.status === "True";
  }

  isAvailable(): boolean {
    const availableCondition = this.props.conditions.find(
      (c) => c.type === "Available",
    );
    return availableCondition?.status === "True";
  }

  hasReplicaFailure(): boolean {
    const failureCondition = this.props.conditions.find(
      (c) => c.type === "ReplicaFailure",
    );
    return failureCondition?.status === "True";
  }

  getHealthStatus(): "healthy" | "progressing" | "degraded" | "failed" {
    if (this.hasReplicaFailure()) {
      return "failed";
    }
    if (this.isReady() && this.isAvailable()) {
      return "healthy";
    }
    if (this.isProgressing()) {
      return "progressing";
    }
    if (this.props.readyReplicas < this.props.replicas) {
      return "degraded";
    }
    return "progressing";
  }

  getReadinessPercentage(): number {
    if (this.props.replicas === 0) return 100;
    return Math.round((this.props.readyReplicas / this.props.replicas) * 100);
  }

  getContainerImages(): string[] {
    return this.props.containers.map((c) => c.image);
  }

  hasLabel(key: string): boolean {
    return key in this.props.labels;
  }

  getLabelValue(key: string): string | undefined {
    return this.props.labels[key];
  }

  matchesSelector(labels: Record<string, string>): boolean {
    return Object.entries(this.props.selector).every(
      ([key, value]) => labels[key] === value,
    );
  }

  toProps(): KubernetesDeploymentProps {
    return { ...this.props };
  }
}
