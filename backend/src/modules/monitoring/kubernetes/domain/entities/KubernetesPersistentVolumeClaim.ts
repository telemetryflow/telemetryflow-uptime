/**
 * Kubernetes PersistentVolumeClaim Entity
 * Represents a K8s PVC resource for requesting storage
 */

import { PVAccessMode } from "./KubernetesPersistentVolume";

export type PVCPhase = "Pending" | "Bound" | "Lost";

export interface PVCResources {
  requests: {
    storage: string; // e.g., "5Gi"
  };
  limits?: {
    storage: string;
  };
}

export interface PVCCondition {
  type: string;
  status: "True" | "False" | "Unknown";
  reason?: string;
  message?: string;
  lastTransitionTime?: Date;
}

export interface KubernetesPersistentVolumeClaimProps {
  id: string;
  clusterId: string;
  namespaceId: string;
  organizationId: string;
  name: string;
  uid?: string;
  accessModes: PVAccessMode[];
  storageClassName: string;
  volumeName?: string; // Bound PV name
  volumeMode: "Filesystem" | "Block";
  phase: PVCPhase;
  resources: PVCResources;
  labels: Record<string, string>;
  annotations: Record<string, string>;
  selector?: Record<string, unknown>;
  conditions: PVCCondition[];
  createdAt: Date;
  updatedAt: Date;
}

export class KubernetesPersistentVolumeClaim {
  private constructor(
    private readonly props: KubernetesPersistentVolumeClaimProps,
  ) {}

  static create(
    props: Omit<
      KubernetesPersistentVolumeClaimProps,
      "createdAt" | "updatedAt"
    >,
  ): KubernetesPersistentVolumeClaim {
    const now = new Date();
    return new KubernetesPersistentVolumeClaim({
      ...props,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(
    props: KubernetesPersistentVolumeClaimProps,
  ): KubernetesPersistentVolumeClaim {
    return new KubernetesPersistentVolumeClaim(props);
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
  getAccessModes(): PVAccessMode[] {
    return [...this.props.accessModes];
  }
  getStorageClassName(): string {
    return this.props.storageClassName;
  }
  getVolumeName(): string | undefined {
    return this.props.volumeName;
  }
  getVolumeMode(): "Filesystem" | "Block" {
    return this.props.volumeMode;
  }
  getPhase(): PVCPhase {
    return this.props.phase;
  }
  getResources(): PVCResources {
    return { ...this.props.resources };
  }
  getLabels(): Record<string, string> {
    return { ...this.props.labels };
  }
  getAnnotations(): Record<string, string> {
    return { ...this.props.annotations };
  }
  getSelector(): Record<string, unknown> | undefined {
    return this.props.selector ? { ...this.props.selector } : undefined;
  }
  getConditions(): PVCCondition[] {
    return [...this.props.conditions];
  }
  getCreatedAt(): Date {
    return this.props.createdAt;
  }
  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  // Business Logic Methods
  isBound(): boolean {
    return this.props.phase === "Bound";
  }

  isPending(): boolean {
    return this.props.phase === "Pending";
  }

  isLost(): boolean {
    return this.props.phase === "Lost";
  }

  getRequestedStorage(): string {
    return this.props.resources.requests.storage;
  }

  getRequestedStorageBytes(): number {
    const storage = this.props.resources.requests.storage;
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

  hasBoundVolume(): boolean {
    return this.props.volumeName !== undefined && this.props.volumeName !== "";
  }

  getHealthStatus(): "healthy" | "warning" | "error" {
    if (this.props.phase === "Lost") return "error";
    if (this.props.phase === "Pending") return "warning";
    return "healthy";
  }

  supportsAccessMode(mode: PVAccessMode): boolean {
    return this.props.accessModes.includes(mode);
  }

  toProps(): KubernetesPersistentVolumeClaimProps {
    return { ...this.props };
  }
}
