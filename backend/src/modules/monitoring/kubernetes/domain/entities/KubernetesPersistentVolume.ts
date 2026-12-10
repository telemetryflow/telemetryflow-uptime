/**
 * Kubernetes PersistentVolume Entity
 * Represents a K8s PV resource with storage configuration
 */

export type PVAccessMode =
  | "ReadWriteOnce"
  | "ReadOnlyMany"
  | "ReadWriteMany"
  | "ReadWriteOncePod";
export type PVReclaimPolicy = "Retain" | "Delete" | "Recycle";
export type PVPhase = "Available" | "Bound" | "Released" | "Failed" | "Pending";

export interface PVCapacity {
  storage: string; // e.g., "10Gi", "100Mi"
}

export interface PVClaimRef {
  namespace: string;
  name: string;
  uid: string;
}

export interface KubernetesPersistentVolumeProps {
  id: string;
  clusterId: string;
  organizationId: string;
  name: string;
  uid?: string;
  capacity: PVCapacity;
  accessModes: PVAccessMode[];
  reclaimPolicy: PVReclaimPolicy;
  storageClassName: string;
  volumeMode: "Filesystem" | "Block";
  phase: PVPhase;
  claimRef?: PVClaimRef;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  persistentVolumeSource: Record<string, unknown>; // CSI, NFS, HostPath, etc.
  mountOptions?: string[];
  nodeAffinity?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesPersistentVolume {
  private constructor(
    private readonly props: KubernetesPersistentVolumeProps,
  ) {}

  static create(
    props: Omit<KubernetesPersistentVolumeProps, "createdAt" | "updatedAt">,
  ): KubernetesPersistentVolume {
    const now = new Date();
    return new KubernetesPersistentVolume({
      ...props,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(
    props: KubernetesPersistentVolumeProps,
  ): KubernetesPersistentVolume {
    return new KubernetesPersistentVolume(props);
  }

  // Getters
  getId(): string {
    return this.props.id;
  }
  getClusterId(): string {
    return this.props.clusterId;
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
  getCapacity(): PVCapacity {
    return { ...this.props.capacity };
  }
  getAccessModes(): PVAccessMode[] {
    return [...this.props.accessModes];
  }
  getReclaimPolicy(): PVReclaimPolicy {
    return this.props.reclaimPolicy;
  }
  getStorageClassName(): string {
    return this.props.storageClassName;
  }
  getVolumeMode(): "Filesystem" | "Block" {
    return this.props.volumeMode;
  }
  getPhase(): PVPhase {
    return this.props.phase;
  }
  getClaimRef(): PVClaimRef | undefined {
    return this.props.claimRef ? { ...this.props.claimRef } : undefined;
  }
  getLabels(): Record<string, string> {
    return { ...this.props.labels };
  }
  getAnnotations(): Record<string, string> {
    return { ...this.props.annotations };
  }
  getPersistentVolumeSource(): Record<string, unknown> {
    return { ...this.props.persistentVolumeSource };
  }
  getMountOptions(): string[] | undefined {
    return this.props.mountOptions ? [...this.props.mountOptions] : undefined;
  }
  getNodeAffinity(): Record<string, unknown> | undefined {
    return this.props.nodeAffinity ? { ...this.props.nodeAffinity } : undefined;
  }
  getCreatedAt(): Date {
    return this.props.createdAt;
  }
  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  // Business Logic Methods
  isAvailable(): boolean {
    return this.props.phase === "Available";
  }

  isBound(): boolean {
    return this.props.phase === "Bound";
  }

  isReleased(): boolean {
    return this.props.phase === "Released";
  }

  isFailed(): boolean {
    return this.props.phase === "Failed";
  }

  getCapacityBytes(): number {
    const storage = this.props.capacity.storage;
    const match = storage.match(
      /^(\d+(?:\.\d+)?)(Ki|Mi|Gi|Ti|Pi|Ei|K|M|G|T|P|E)?$/,
    );
    if (!match) return 0;

    const value = parseFloat(match[1]);
    const unit = match[2] || "";

    const multipliers: Record<string, number> = {
      "": 1,
      K: 1000,
      Ki: 1024,
      M: 1000 * 1000,
      Mi: 1024 * 1024,
      G: 1000 * 1000 * 1000,
      Gi: 1024 * 1024 * 1024,
      T: 1000 * 1000 * 1000 * 1000,
      Ti: 1024 * 1024 * 1024 * 1024,
      P: 1000 * 1000 * 1000 * 1000 * 1000,
      Pi: 1024 * 1024 * 1024 * 1024 * 1024,
      E: 1000 * 1000 * 1000 * 1000 * 1000 * 1000,
      Ei: 1024 * 1024 * 1024 * 1024 * 1024 * 1024,
    };

    return value * (multipliers[unit] || 1);
  }

  supportsAccessMode(mode: PVAccessMode): boolean {
    return this.props.accessModes.includes(mode);
  }

  getHealthStatus(): "healthy" | "warning" | "error" {
    if (this.props.phase === "Failed") return "error";
    if (this.props.phase === "Released") return "warning";
    return "healthy";
  }

  toProps(): KubernetesPersistentVolumeProps {
    return { ...this.props };
  }
}
