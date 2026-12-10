/**
 * Kubernetes Workload Entity
 * Single entity covering StatefulSet, DaemonSet, ReplicaSet, Job, CronJob.
 * The `kind` field discriminates the workload type.
 */

export type WorkloadKind =
  | "StatefulSet"
  | "DaemonSet"
  | "ReplicaSet"
  | "Job"
  | "CronJob";

export interface KubernetesWorkloadProps {
  id: string;
  clusterId: string;
  namespaceId?: string;
  organizationId?: string;
  name: string;
  kind: WorkloadKind;
  namespace: string;
  desired: number;
  current: number;
  ready: number;
  succeeded: number;
  failed: number;
  active: number;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesWorkload {
  private constructor(private readonly props: KubernetesWorkloadProps) {}

  static create(
    props: Omit<KubernetesWorkloadProps, "createdAt" | "updatedAt">,
  ): KubernetesWorkload {
    const now = new Date();
    return new KubernetesWorkload({ ...props, createdAt: now, updatedAt: now });
  }

  static reconstitute(props: KubernetesWorkloadProps): KubernetesWorkload {
    return new KubernetesWorkload(props);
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
  getName(): string {
    return this.props.name;
  }
  getKind(): WorkloadKind {
    return this.props.kind;
  }
  getNamespace(): string {
    return this.props.namespace;
  }
  getDesired(): number {
    return this.props.desired;
  }
  getCurrent(): number {
    return this.props.current;
  }
  getReady(): number {
    return this.props.ready;
  }
  getSucceeded(): number {
    return this.props.succeeded;
  }
  getFailed(): number {
    return this.props.failed;
  }
  getActive(): number {
    return this.props.active;
  }
  getLabels(): Record<string, string> {
    return { ...this.props.labels };
  }
  getAnnotations(): Record<string, string> {
    return { ...this.props.annotations };
  }
  getCreatedAt(): Date {
    return this.props.createdAt;
  }
  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  isHealthy(): boolean {
    return this.props.desired > 0 && this.props.ready >= this.props.desired;
  }

  toProps(): KubernetesWorkloadProps {
    return { ...this.props };
  }
}
